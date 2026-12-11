/**
 * perfil.ts — tu perfil (foto, bio, portada, Bizum/IBAN…) y los perfiles de tus amigos.
 * - Sin cuenta: se guarda solo en este dispositivo (la foto como imagen pequeña).
 * - Con cuenta: se guarda en Supabase (tabla «perfiles») y la foto en Storage.
 */
import { useSyncExternalStore } from 'react'
import { obtenerUsuario } from './cuenta'
import { ErrorNube, rest, subirFoto, q } from './nube'
import { guardarAjustes, obtenerAjustes } from './ajustes'

export interface Perfil {
  nombre: string
  usuario?: string
  bio: string
  foto?: string | null
  portada: string
  bizum?: string | null
  iban?: string | null
  codigo?: string
  buscableCorreo: boolean
}

/** Perfil de otra persona (amigo o compañero de grupo) */
export interface PerfilPublico {
  id: string
  usuario: string
  nombre: string
  foto_url?: string | null
  bizum?: string | null
  iban?: string | null
  bio?: string
}

export const PORTADAS: Record<string, string> = {
  violeta: 'linear-gradient(120deg,#7c3aed,#ec4899 55%,#f5b82e)',
  menta: 'linear-gradient(120deg,#0b9670,#2ee6a6 60%,#c7f9e5)',
  oceano: 'linear-gradient(120deg,#1d4ed8,#0ea5e9 55%,#67e8f9)',
  atardecer: 'linear-gradient(120deg,#f2545b,#f97316 50%,#f5b82e)',
  noche: 'linear-gradient(120deg,#0b1026,#3b3f8f 60%,#7c3aed)',
  grafito: 'linear-gradient(120deg,#334155,#64748b 60%,#cbd5e1)',
}

const CLAVE = 'splitwallet-perfil'
const CLAVE_OTROS = 'splitwallet-perfiles'

let perfil: Perfil = leer()
let otros: Record<string, PerfilPublico> = leerOtros()
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((f) => f())
const suscribir = (f: () => void) => {
  oyentes.add(f)
  return () => oyentes.delete(f)
}

function leer(): Perfil {
  const base: Perfil = { nombre: obtenerAjustes().nombre, bio: '', portada: 'violeta', buscableCorreo: true }
  try {
    const s = localStorage.getItem(CLAVE)
    return s ? { ...base, ...JSON.parse(s) } : base
  } catch {
    return base
  }
}
function leerOtros(): Record<string, PerfilPublico> {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_OTROS) || '{}')
  } catch {
    return {}
  }
}
function persistir() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(perfil))
    localStorage.setItem(CLAVE_OTROS, JSON.stringify(otros))
  } catch {
    /* almacenamiento lleno */
  }
  avisar()
}

export function obtenerPerfil(): Perfil {
  return perfil
}
export function usePerfil(): Perfil {
  return useSyncExternalStore(suscribir, () => perfil)
}
export function usePerfilesConocidos(): Record<string, PerfilPublico> {
  return useSyncExternalStore(suscribir, () => otros)
}
/** Foto de alguien por su id de usuario (o la tuya) */
export function fotoDe(userId?: string): string | null | undefined {
  if (!userId) return undefined
  const yo = obtenerUsuario()
  if (yo && yo.id === userId) return perfil.foto
  return otros[userId]?.foto_url
}

/** Guarda perfiles de otras personas que llegan del servidor */
export function recordarPerfiles(lista: PerfilPublico[]) {
  if (!lista.length) return
  otros = { ...otros }
  for (const p of lista) otros[p.id] = { ...otros[p.id], ...p }
  persistir()
}

/** Pide al servidor los perfiles de estas personas (los que tengo permiso de ver) */
export async function cargarPerfiles(ids: string[]): Promise<void> {
  const unicos = [...new Set(ids)].filter(Boolean)
  if (!unicos.length || !obtenerUsuario()) return
  const lista = await rest<PerfilPublico[]>(`perfiles?select=id,usuario,nombre,foto_url,bizum,iban,bio&id=in.(${unicos.map(q).join(',')})`)
  recordarPerfiles(lista)
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function desdeServidor(d: any): Partial<Perfil> {
  return {
    nombre: d.nombre || perfil.nombre,
    usuario: d.usuario,
    bio: d.bio ?? '',
    foto: d.foto_url ?? perfil.foto ?? null,
    portada: d.portada || 'violeta',
    bizum: d.bizum,
    iban: d.iban,
    codigo: d.codigo,
    buscableCorreo: d.buscable_correo ?? true,
  }
}

/** Al entrar: trae tu perfil del servidor (y sube la foto que tenías sin cuenta) */
export async function cargarMiPerfil(): Promise<void> {
  const u = obtenerUsuario()
  if (!u) return
  const filas = await rest<any[]>(`perfiles?id=eq.${u.id}&select=*`)
  const d = filas[0]
  if (!d) return
  const local = perfil
  perfil = { ...perfil, ...desdeServidor(d) }
  // Lo que tenías puesto sin cuenta pasa a tu cuenta si allí estaba vacío
  const pendiente: Partial<Perfil> = {}
  if (!d.nombre && local.nombre) pendiente.nombre = local.nombre
  if (!d.bio && local.bio) pendiente.bio = local.bio
  if (!d.bizum && local.bizum) pendiente.bizum = local.bizum
  if (!d.iban && local.iban) pendiente.iban = local.iban
  if (local.foto?.startsWith('data:') && !d.foto_url) pendiente.foto = local.foto
  if (!perfil.foto && u.foto) pendiente.foto = u.foto
  if (perfil.nombre) guardarAjustes({ nombre: perfil.nombre })
  persistir()
  if (Object.keys(pendiente).length) await guardarPerfil(pendiente).catch(() => undefined)
}

/** Cambia datos del perfil. Con cuenta, también en el servidor. */
export async function guardarPerfil(cambios: Partial<Perfil>): Promise<void> {
  const u = obtenerUsuario()
  let foto = cambios.foto
  // Con cuenta, una foto nueva (data:) se sube a Storage
  if (u && foto?.startsWith('data:')) {
    const blob = await (await fetch(foto)).blob()
    foto = await subirFoto(`${u.id}/avatar-${Date.now()}.jpg`, blob)
  }
  if (u) {
    const fila: Record<string, unknown> = {}
    if (cambios.nombre !== undefined) fila.nombre = cambios.nombre.trim().slice(0, 60)
    if (cambios.usuario !== undefined) fila.usuario = cambios.usuario.trim().toLowerCase().replace(/^@/, '')
    if (cambios.bio !== undefined) fila.bio = cambios.bio.slice(0, 80)
    if (foto !== undefined) fila.foto_url = foto
    if (cambios.portada !== undefined) fila.portada = cambios.portada
    if (cambios.bizum !== undefined) fila.bizum = cambios.bizum?.trim() || null
    if (cambios.iban !== undefined) fila.iban = cambios.iban?.replace(/\s+/g, ' ').trim() || null
    if (cambios.buscableCorreo !== undefined) fila.buscable_correo = cambios.buscableCorreo
    try {
      await rest(`perfiles?id=eq.${u.id}`, { metodo: 'PATCH', cuerpo: fila })
    } catch (e) {
      if (e instanceof ErrorNube && e.codigo === '23505') throw new Error('Ese nombre de usuario ya lo tiene otra persona.')
      if (e instanceof ErrorNube && e.codigo === '23514') throw new Error('El usuario solo puede tener letras minúsculas, números, punto o _ (de 3 a 20).')
      throw e
    }
  }
  perfil = { ...perfil, ...cambios, ...(foto !== undefined ? { foto } : {}) }
  if (cambios.usuario !== undefined) perfil.usuario = cambios.usuario.trim().toLowerCase().replace(/^@/, '')
  if (cambios.nombre !== undefined) guardarAjustes({ nombre: cambios.nombre.trim() })
  persistir()
}

/** Al cerrar sesión: se quitan los datos que solo tienen sentido con cuenta */
export function olvidarCuentaEnPerfil() {
  perfil = { ...perfil, usuario: undefined, codigo: undefined, foto: perfil.foto?.startsWith('data:') ? perfil.foto : null }
  otros = {}
  persistir()
}

/** Devuelve una función para sacar la foto de un miembro de grupo (se actualiza sola) */
export function useFotos(): (m: { id: string; userId?: string } | undefined, meId?: string) => string | null | undefined {
  const yo = usePerfil()
  const conocidos = usePerfilesConocidos()
  const uid = obtenerUsuario()?.id
  return (m, meId) => {
    if (!m) return undefined
    if (m.id === meId || (uid && m.userId === uid)) return yo.foto
    return m.userId ? conocidos[m.userId]?.foto_url : undefined
  }
}
