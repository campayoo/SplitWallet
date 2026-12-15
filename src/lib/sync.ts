/**
 * sync.ts — copia en la nube y grupos compartidos.
 *
 * La app sigue funcionando sin conexión con IndexedDB (Dexie). Con sesión:
 *  1. Sube lo que ha cambiado en este dispositivo desde la última vez.
 *  2. Baja lo que han cambiado tus otros dispositivos y tus amigos.
 *
 * Cada registro lleva dos marcas que no se ven en la app:
 *  _u  momento del último cambio HECHO EN ESTE DISPOSITIVO (0 = vino del servidor)
 *  _r  versión del registro (gana la más reciente si dos móviles lo tocan a la vez)
 * Se sincroniza al abrir la app, al volver a ella, tras cada cambio y cada 30 s.
 */
import { useSyncExternalStore } from 'react'
import type { Table } from 'dexie'
import { db } from '../db'
import { alCambiarSesion, cuentaDisponible, obtenerUsuario } from './cuenta'
import { rest, rpc, q } from './nube'
import { cargarMiPerfil, cargarPerfiles, olvidarCuentaEnPerfil } from './perfil'
import { cargarAmigos, olvidarAmigos } from './amigos'
import { generarFijos, recordarBorradoGenerado } from '../features/groups/services/fijosService'
import type { Group, GroupExpense, GroupFixed } from '../types'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Fila = Record<string, any>

const PERSONALES = ['categories', 'transactions', 'budgets', 'recurring', 'goals'] as const
const DE_GRUPO = ['groups', 'groupExpenses', 'groupFixed'] as const
type NombreTabla = (typeof PERSONALES)[number] | (typeof DE_GRUPO)[number]

// ---------- Estado visible (para el perfil) ----------
export type EstadoSync = { fase: 'apagado' | 'sincronizando' | 'ok' | 'error'; ultima: number; error?: string }
let estado: EstadoSync = { fase: 'apagado', ultima: 0 }
const oyentes = new Set<() => void>()
function fijarEstado(e: Partial<EstadoSync>) {
  estado = { ...estado, ...e }
  oyentes.forEach((f) => f())
}
export function useSync(): EstadoSync {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => estado,
  )
}

// ---------- Marcas de cambios locales ----------
let aplicandoRemoto = false
async function comoRemoto<T>(fn: () => Promise<T>): Promise<T> {
  aplicandoRemoto = true
  try {
    return await fn()
  } finally {
    aplicandoRemoto = false
  }
}

interface Borrado {
  t: NombreTabla
  id: string
  g?: string // grupo (para gastos)
  mio?: boolean // grupo creado por mí (borrar) o no (salir)
}
const CLAVE_BORRADOS = 'splitwallet-sync-borrados'
function leerBorrados(): Borrado[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_BORRADOS) || '[]')
  } catch {
    return []
  }
}
function guardarBorrados(b: Borrado[]) {
  try {
    localStorage.setItem(CLAVE_BORRADOS, JSON.stringify(b.slice(-2000)))
  } catch {
    /* lleno */
  }
}

let hooksPuestos = false
function ponerHooks() {
  if (hooksPuestos) return
  hooksPuestos = true
  for (const nombre of [...PERSONALES, ...DE_GRUPO]) {
    const tabla = db.table(nombre)
    tabla.hook('creating', (_pk, obj: Fila) => {
      if (aplicandoRemoto) {
        if (obj._u === undefined) obj._u = 0
        return
      }
      obj._u = obj._r = Date.now()
      programar()
    })
    tabla.hook('updating', (mods: Fila) => {
      if (aplicandoRemoto || '_u' in mods) return undefined
      programar()
      const t = Date.now()
      return { _u: t, _r: t }
    })
    tabla.hook('deleting', (pk, obj: Fila) => {
      if (aplicandoRemoto || !obtenerUsuario()) return
      const b: Borrado = { t: nombre, id: String(pk) }
      if (nombre === 'groupExpenses' || nombre === 'groupFixed') b.g = obj?.groupId
      if (nombre === 'groupExpenses' && obj?.fijoId) recordarBorradoGenerado(String(pk))
      if (nombre === 'groups') b.mio = !obj?.creador || obj.creador === obtenerUsuario()?.id
      guardarBorrados([...leerBorrados(), b])
      programar()
    })
  }
}

// ---------- Estado de sincronización por usuario ----------
interface Cursores {
  push: number
  personal: string
  gastos: string
  fijos: string
  grupos: string[]
}
const claveCursores = (uid: string) => `splitwallet-sync-${uid}`
function leerCursores(uid: string): Cursores {
  const base: Cursores = { push: 0, personal: '', gastos: '', fijos: '', grupos: [] }
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(claveCursores(uid)) || '{}') }
  } catch {
    return base
  }
}
function guardarCursores(uid: string, c: Cursores) {
  try {
    localStorage.setItem(claveCursores(uid), JSON.stringify(c))
  } catch {
    /* lleno */
  }
}

// ---------- Utilidades ----------
const sinMarcas = (r: Fila) => {
  const { _u, ...resto } = r
  void _u
  return resto
}
const cambiado = (r: Fila, desde: number) => (r._u ?? 1) > desde
const trozos = <T,>(xs: T[], n = 400) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n))

/** Sube filas en bloque; si un bloque falla, prueba una a una y salta las que no puede */
async function subir(ruta: string, filas: Fila[], prefer: string) {
  for (const bloque of trozos(filas)) {
    try {
      await rest(ruta, { metodo: 'POST', cuerpo: bloque, prefer: [prefer] })
    } catch {
      for (const f of bloque) await rest(ruta, { metodo: 'POST', cuerpo: [f], prefer: [prefer] }).catch(() => undefined)
    }
  }
}

async function bajarTodo<T>(ruta: string, cursor: string): Promise<T[]> {
  const out: T[] = []
  let desde = cursor
  for (let vuelta = 0; vuelta < 50; vuelta++) {
    const filtro = desde ? `&actualizado=gt.${q(desde)}` : ''
    const lote = await rest<(T & { actualizado: string })[]>(`${ruta}${filtro}&order=actualizado.asc&limit=1000`)
    out.push(...lote)
    if (lote.length < 1000) break
    desde = lote[lote.length - 1].actualizado
  }
  return out
}

/** ¿Gana la versión que llega del servidor? */
async function ganaRemoto(tabla: Table<any, any>, id: string, r: number): Promise<boolean> {
  const local = await tabla.get(id)
  return !local || (local._r ?? 0) <= r
}

// ---------- Paso de sincronización ----------
async function sincronizarAhora(): Promise<void> {
  const yo = obtenerUsuario()
  if (!yo) return
  const uid = yo.id
  const c = leerCursores(uid)
  const inicio = Date.now()

  // ===== 1. SUBIR =====
  // 1a. Datos personales
  const personales: Fila[] = []
  for (const t of PERSONALES) {
    for (const r of await db.table(t).toArray()) if (cambiado(r, c.push)) personales.push({ usuario: uid, tabla: t, id: String(r.id), datos: sinMarcas(r), borrado: false })
  }
  const borrados = leerBorrados()
  for (const b of borrados) if ((PERSONALES as readonly string[]).includes(b.t)) personales.push({ usuario: uid, tabla: b.t, id: b.id, datos: {}, borrado: true })
  if (personales.length) await subir('datos_personales?on_conflict=usuario,tabla,id', personales, 'resolution=merge-duplicates')

  // 1b. Grupos que he creado (o que eran solo míos antes de tener cuenta)
  const grupos = (await db.groups.toArray()) as (Group & Fila)[]
  const misGrupos = grupos.filter((g) => !g.creador || g.creador === uid)
  const gruposASubir = misGrupos.filter((g) => !g.remoto || cambiado(g, c.push))
  if (gruposASubir.length) {
    const filas = gruposASubir.map((g) => {
      const members = g.members.map((m) => (m.id === g.meId && !m.userId ? { ...m, userId: uid } : m))
      return { id: g.id, creador: uid, codigo: g.codigo ?? null, borrado: false, datos: { name: g.name, emoji: g.emoji, color: g.color, members, archived: !!g.archived, createdAt: g.createdAt, _r: g._r ?? 0 } }
    })
    await subir('grupos?on_conflict=id', filas, 'resolution=merge-duplicates')
    await comoRemoto(async () => {
      for (const f of filas) await db.table('groups').update(f.id, { creador: uid, remoto: true, members: f.datos.members, _u: 0 })
    })
  }
  // Acceso de los amigos a mis grupos
  const conAmigos = misGrupos.filter((g) => g.members.some((m) => m.userId && m.userId !== uid))
  if (conAmigos.length) {
    const actuales = await rest<{ grupo: string; usuario: string }[]>(`grupo_usuarios?select=grupo,usuario&grupo=in.(${conAmigos.map((g) => q(g.id)).join(',')})`)
    const tiene = new Set(actuales.map((a) => `${a.grupo}|${a.usuario}`))
    const faltan = conAmigos.flatMap((g) => g.members.filter((m) => m.userId && m.userId !== uid && !tiene.has(`${g.id}|${m.userId}`)).map((m) => ({ grupo: g.id, usuario: m.userId })))
    for (const f of faltan) await rest('grupo_usuarios', { metodo: 'POST', cuerpo: f }).catch(() => undefined)
  }

  // 1c. Gastos y gastos fijos de grupos que están en la nube
  const enNube = new Set((await db.groups.toArray()).filter((g) => g.remoto).map((g) => g.id))
  const creadorDe = new Map(grupos.map((g) => [g.id, g.creador ?? uid]))
  for (const [tabla, ruta] of [
    ['groupExpenses', 'gastos_grupo'],
    ['groupFixed', 'gastos_fijos'],
  ] as const) {
    const lista = ((await db.table(tabla).toArray()) as Fila[]).filter((r) => enNube.has(r.groupId) && cambiado(r, c.push))
    const fila = (r: Fila) => ({ id: r.id, grupo: r.groupId, autor: uid, datos: sinMarcas(r), borrado: false })
    const generados = lista.filter((r) => r.generado)
    const propios = lista.filter((r) => !r.generado && (!r.autor || r.autor === uid))
    const ajenos = lista.filter((r) => !r.generado && r.autor && r.autor !== uid)
    if (generados.length) await subir(`${ruta}?on_conflict=id`, generados.map(fila), 'resolution=ignore-duplicates')
    if (propios.length) await subir(`${ruta}?on_conflict=id`, propios.map(fila), 'resolution=merge-duplicates')
    // Gastos de otros (solo si soy el creador del grupo): se actualizan sin cambiar el autor
    for (const r of ajenos) if (creadorDe.get(r.groupId) === uid) await rest(`${ruta}?id=eq.${q(r.id)}`, { metodo: 'PATCH', cuerpo: { datos: sinMarcas(r) } }).catch(() => undefined)
    // Marca de autor en local para los nuevos
    const sinAutor = lista.filter((r) => !r.autor)
    if (sinAutor.length) await comoRemoto(async () => {
      for (const r of sinAutor) await db.table(tabla).update(r.id, { autor: uid, _u: 0 })
    })
  }

  // 1d. Borrados de grupo (si se borra o se sale de un grupo, sus gastos no se tocan en la nube)
  const gruposFuera = new Set(borrados.filter((b) => b.t === 'groups').map((b) => b.id))
  for (const b of borrados) {
    if (b.t === 'groups') {
      if (b.mio) await rest(`grupos?id=eq.${q(b.id)}`, { metodo: 'PATCH', cuerpo: { borrado: true } }).catch(() => undefined)
      else await rpc('salir_grupo', { g: b.id }).catch(() => undefined)
    } else if ((b.t === 'groupExpenses' || b.t === 'groupFixed') && !(b.g && gruposFuera.has(b.g))) {
      const ruta = b.t === 'groupExpenses' ? 'gastos_grupo' : 'gastos_fijos'
      await rest(`${ruta}?id=eq.${q(b.id)}`, { metodo: 'PATCH', cuerpo: { borrado: true } }).catch(() => undefined)
    }
  }
  // Quita de la lista solo los borrados que ya estaban al empezar
  const restantes = leerBorrados().slice(borrados.length)
  guardarBorrados(restantes)
  c.push = inicio

  // ===== 2. BAJAR =====
  // 2a. Datos personales
  const filasP = await bajarTodo<Fila>('datos_personales?select=tabla,id,datos,borrado,actualizado', c.personal)
  if (filasP.length) {
    await comoRemoto(async () => {
      for (const f of filasP) {
        if (!(PERSONALES as readonly string[]).includes(f.tabla)) continue
        const tabla = db.table(f.tabla)
        if (f.borrado) await tabla.delete(f.id)
        else if (await ganaRemoto(tabla, f.id, f.datos?._r ?? 0)) await tabla.put({ ...f.datos, _u: 0 })
      }
    })
    c.personal = filasP[filasP.length - 1].actualizado
  }

  // 2b. Grupos
  const filasG = await rest<Fila[]>('grupos?select=id,creador,datos,codigo,borrado,actualizado')
  const vivos = filasG.filter((g) => !g.borrado)
  const idsVivos = new Set(vivos.map((g) => g.id))
  const nuevos = vivos.filter((g) => !c.grupos.includes(g.id)).map((g) => g.id)
  await comoRemoto(async () => {
    for (const g of vivos) {
      const local = await db.groups.get(g.id)
      if (local && ((local as Fila)._r ?? 0) > (g.datos?._r ?? 0) && local.creador === uid) continue
      const yoMiembro = (g.datos.members as Group['members']).find((m) => m.userId === uid)
      const grupo: Group & Fila = {
        ...g.datos,
        id: g.id,
        creador: g.creador,
        codigo: g.codigo,
        remoto: true,
        meId: yoMiembro?.id ?? local?.meId ?? '',
        _u: 0,
      }
      await db.groups.put(grupo)
    }
    // Grupos borrados o de los que me han sacado
    for (const g of await db.groups.toArray()) {
      if (g.remoto && !idsVivos.has(g.id)) await borrarGrupoLocal(g.id)
    }
  })
  await cargarPerfiles(vivos.flatMap((g) => (g.datos.members as Group['members']).map((m) => m.userId ?? ''))).catch(() => undefined)

  // 2c. Gastos y fijos (lo nuevo + todo lo de los grupos recién descubiertos)
  for (const [tabla, ruta, clave] of [
    ['groupExpenses', 'gastos_grupo', 'gastos'],
    ['groupFixed', 'gastos_fijos', 'fijos'],
  ] as const) {
    const filas = await bajarTodo<Fila>(`${ruta}?select=id,grupo,autor,datos,borrado,actualizado`, c[clave])
    const completos = nuevos.length ? await rest<Fila[]>(`${ruta}?select=id,grupo,autor,datos,borrado,actualizado&grupo=in.(${nuevos.map(q).join(',')})`) : []
    const todas = [...filas, ...completos]
    if (filas.length) c[clave] = filas[filas.length - 1].actualizado
    await comoRemoto(async () => {
      const t = db.table(tabla)
      for (const f of todas) {
        if (!idsVivos.has(f.grupo)) continue
        if (f.borrado) {
          if (tabla === 'groupExpenses' && String(f.id).includes(':')) recordarBorradoGenerado(f.id)
          await t.delete(f.id)
        } else if (await ganaRemoto(t, f.id, f.datos?._r ?? 0)) {
          // autor null = la cuenta que lo apuntó se ha borrado: solo el creador del grupo puede tocarlo
          await t.put({ ...f.datos, id: f.id, groupId: f.grupo, autor: f.autor ?? 'cuenta-borrada', _u: 0 })
        }
      }
    })
  }
  c.grupos = [...idsVivos]
  guardarCursores(uid, c)

  // 3. Gastos fijos que tocan hoy (si se crean, se suben en la siguiente vuelta)
  await generarFijos()
}

async function borrarGrupoLocal(id: string) {
  await db.groupExpenses.where('groupId').equals(id).delete()
  await db.groupFixed.where('groupId').equals(id).delete()
  await db.groups.delete(id)
}

// ---------- Programación ----------
let enCurso: Promise<void> | null = null
let otraVez = false
let temporizador: ReturnType<typeof setTimeout> | undefined

export function sincronizar(): Promise<void> {
  if (!cuentaDisponible || !obtenerUsuario()) return Promise.resolve()
  if (enCurso) {
    otraVez = true
    return enCurso
  }
  fijarEstado({ fase: 'sincronizando' })
  enCurso = sincronizarAhora()
    .then(() => fijarEstado({ fase: 'ok', ultima: Date.now(), error: undefined }))
    .catch((e: Error) => fijarEstado({ fase: 'error', error: e.message }))
    .finally(() => {
      enCurso = null
      if (otraVez) {
        otraVez = false
        programar()
      }
    })
  return enCurso
}

function programar(ms = 2500) {
  if (!obtenerUsuario()) return
  clearTimeout(temporizador)
  temporizador = setTimeout(() => void sincronizar(), ms)
}

/** Arranque: hooks, primera sincronización y avisos de cambios */
let iniciado = false
export function iniciarSync() {
  if (iniciado) return
  iniciado = true
  ponerHooks()
  let ultimoUid = obtenerUsuario()?.id
  const alEntrar = async () => {
    await cargarMiPerfil().catch(() => undefined)
    await cargarAmigos().catch(() => undefined)
    await sincronizar()
  }
  if (ultimoUid) void alEntrar()
  alCambiarSesion(() => {
    const uid = obtenerUsuario()?.id
    if (uid === ultimoUid) return
    const antes = ultimoUid
    ultimoUid = uid
    if (uid) void alEntrar()
    else {
      fijarEstado({ fase: 'apagado' })
      olvidarAmigos()
      olvidarCuentaEnPerfil()
      if (antes) void quitarGruposAjenos(antes)
    }
  })
  window.addEventListener('focus', () => programar(300))
  window.addEventListener('online', () => programar(300))
  setInterval(() => {
    if (document.visibilityState === 'visible') void sincronizar()
  }, 30_000)
}

/** Al cerrar sesión, los grupos de amigos dejan de verse en este dispositivo */
async function quitarGruposAjenos(uid: string) {
  await comoRemoto(async () => {
    for (const g of await db.groups.toArray()) if (g.creador && g.creador !== uid) await borrarGrupoLocal(g.id)
  })
}

/** Para enseñar «hace 1 min» */
export function haceCuanto(ms: number): string {
  const s = Math.round((Date.now() - ms) / 1000)
  if (s < 50) return 'ahora mismo'
  const m = Math.round(s / 60)
  if (m < 60) return `hace ${m} min`
  const h = Math.round(m / 60)
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`
}

export type { GroupExpense, GroupFixed }
