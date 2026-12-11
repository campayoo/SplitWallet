/**
 * amigos.ts — amigos y solicitudes (tabla «amistades» + funciones SQL).
 * Se añaden por @usuario, código, correo, enlace o QR.
 */
import { useSyncExternalStore } from 'react'
import { obtenerUsuario } from './cuenta'
import { rest, rpc } from './nube'
import { cargarPerfiles, obtenerPerfil, recordarPerfiles, type PerfilPublico } from './perfil'

interface FilaAmistad {
  id: string
  de: string
  para: string
  estado: 'pendiente' | 'aceptada'
  creado: string
}

export interface Relacion {
  idSolicitud: string
  persona: string // id de usuario de la otra persona
  tipo: 'amigo' | 'recibida' | 'enviada'
}

interface Estado {
  cargado: boolean
  lista: Relacion[]
}
let estado: Estado = { cargado: false, lista: [] }
const oyentes = new Set<() => void>()
const fijar = (e: Estado) => {
  estado = e
  oyentes.forEach((f) => f())
}

export function useAmigos(): Estado {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => estado,
  )
}

export async function cargarAmigos(): Promise<void> {
  const yo = obtenerUsuario()
  if (!yo) return fijar({ cargado: false, lista: [] })
  const filas = await rest<FilaAmistad[]>('amistades?select=id,de,para,estado,creado&order=creado.desc')
  const lista: Relacion[] = filas.map((f) => {
    const persona = f.de === yo.id ? f.para : f.de
    return { idSolicitud: f.id, persona, tipo: f.estado === 'aceptada' ? 'amigo' : f.de === yo.id ? 'enviada' : 'recibida' }
  })
  await cargarPerfiles(lista.map((r) => r.persona))
  fijar({ cargado: true, lista })
}

export function olvidarAmigos() {
  fijar({ cargado: false, lista: [] })
}

/** Busca por @usuario, código o correo */
export async function buscarPersona(texto: string): Promise<PerfilPublico[]> {
  const t = texto.trim()
  if (t.length < 3) return []
  const r = await rpc<PerfilPublico[]>('buscar_perfil', { q: t })
  return r ?? []
}

export async function enviarSolicitud(persona: PerfilPublico): Promise<'enviada' | 'aceptada' | 'pendiente' | 'ya_amigos' | 'no'> {
  recordarPerfiles([persona])
  const r = await rpc<string>('solicitar_amistad', { destino: persona.id })
  await cargarAmigos()
  return r as 'enviada'
}

export async function responderSolicitud(idSolicitud: string, aceptar: boolean): Promise<void> {
  await rpc('responder_amistad', { solicitud: idSolicitud, aceptar })
  await cargarAmigos()
}

export async function quitarAmigo(idSolicitud: string): Promise<void> {
  await rest(`amistades?id=eq.${idSolicitud}`, { metodo: 'DELETE' })
  await cargarAmigos()
}

export async function verInvitacion(codigo: string): Promise<PerfilPublico | null> {
  const r = await rpc<PerfilPublico[]>('perfil_por_codigo', { c: codigo })
  return r?.[0] ?? null
}

export async function aceptarInvitacion(codigo: string): Promise<string | null> {
  const id = await rpc<string | null>('aceptar_invitacion', { c: codigo })
  await cargarAmigos()
  return id
}

/** Enlace para que te agreguen (lo que codifica el QR) */
export function enlaceAmigo(): string {
  const c = obtenerPerfil().codigo
  return c ? `${location.origin}/amigo/${c}` : ''
}

/** Código bonito: K7Q42M → K7Q-42M */
export const codigoBonito = (c?: string) => (c ? `${c.slice(0, 3)}-${c.slice(3)}` : '')
