/**
 * Cuenta de usuario con Supabase Auth (API REST, sin librerías extra).
 * - Crear cuenta, entrar con correo y contraseña o con Google, recuperar contraseña, salir
 * - La sesión se guarda en localStorage y se renueva sola antes de caducar
 * Los datos se guardan en el dispositivo (IndexedDB) y, con sesión, se copian a la nube (lib/sync.ts).
 *
 * Configuración: rellena SUPABASE_URL y SUPABASE_CLAVE (la clave «anon public», que es pública)
 * o define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en Vercel.
 */
import { useSyncExternalStore } from 'react'

const SUPABASE_URL = 'https://kgxwbhxqwkshempdthuu.supabase.co'
// Clave «anon» (pública a propósito: la seguridad está en las reglas RLS de supabase/esquema.sql)
const SUPABASE_CLAVE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtneHdiaHhxd2tzaGVtcGR0aHV1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NjYyMDMsImV4cCI6MjExMjU0MjIwM30.uy4TMArtomCJoTiR_P-9ZtUCt37ceJGhmScFvFEqRbE'

// Vite sustituye estas dos expresiones al compilar (variables de entorno de Vercel)
const ENV_URL: string | undefined = import.meta.env.VITE_SUPABASE_URL
const ENV_CLAVE: string | undefined = import.meta.env.VITE_SUPABASE_ANON_KEY
export const URL_SERVIDOR = (ENV_URL || SUPABASE_URL).replace(/\/$/, '')
export const CLAVE = ENV_CLAVE || SUPABASE_CLAVE
export const cuentaDisponible = Boolean(URL_SERVIDOR && CLAVE)

export interface Usuario {
  id: string
  email: string
  nombre: string
  creado: string
  proveedor: string
  foto?: string
}
interface Sesion {
  access_token: string
  refresh_token: string
  expires_at: number // segundos
  usuario: Usuario
}

const CLAVE_LS = 'splitwallet-sesion'
let sesion: Sesion | null = leer()
const oyentes = new Set<() => void>()
const avisarCambio = () => oyentes.forEach((f) => f())

function leer(): Sesion | null {
  try {
    const s = localStorage.getItem(CLAVE_LS)
    return s ? (JSON.parse(s) as Sesion) : null
  } catch {
    return null
  }
}
function guardar(s: Sesion | null) {
  sesion = s
  try {
    if (s) localStorage.setItem(CLAVE_LS, JSON.stringify(s))
    else localStorage.removeItem(CLAVE_LS)
  } catch {
    /* sin almacenamiento */
  }
  avisarCambio()
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function aUsuario(u: any): Usuario {
  return {
    id: u.id,
    email: u.email ?? '',
    nombre: u.user_metadata?.nombre || u.user_metadata?.full_name || u.user_metadata?.name || (u.email ?? '').split('@')[0],
    creado: u.created_at ?? new Date().toISOString(),
    proveedor: u.app_metadata?.provider ?? 'email',
    foto: u.user_metadata?.avatar_url || u.user_metadata?.picture || undefined,
  }
}
function aSesion(d: any): Sesion {
  return {
    access_token: d.access_token,
    refresh_token: d.refresh_token,
    expires_at: d.expires_at ?? Math.floor(Date.now() / 1000) + (d.expires_in ?? 3600),
    usuario: aUsuario(d.user),
  }
}

/** Traduce los errores de Supabase a frases claras */
function mensaje(d: any, estado: number): string {
  const m = String(d?.msg || d?.error_description || d?.message || d?.error || '').toLowerCase()
  if (m.includes('invalid login')) return 'El correo o la contraseña no son correctos.'
  if (m.includes('already registered') || m.includes('already been registered')) return 'Ya hay una cuenta con ese correo. Prueba a entrar.'
  if (m.includes('email not confirmed')) return 'Confirma tu correo: te hemos enviado un enlace.'
  if (m.includes('password should be at least') || m.includes('weak')) return 'La contraseña debe tener al menos 6 caracteres.'
  if (m.includes('rate limit') || estado === 429) return 'Demasiados intentos. Espera un minuto y vuelve a probar.'
  if (m.includes('invalid email') || m.includes('unable to validate email')) return 'Ese correo no parece válido.'
  return 'No se ha podido completar. Revisa tu conexión y vuelve a intentarlo.'
}

async function pedir(ruta: string, opciones: { metodo?: string; cuerpo?: unknown; token?: string } = {}) {
  if (!cuentaDisponible) throw new Error('El inicio de sesión todavía no está activado en esta app.')
  let r: Response
  try {
    r = await fetch(`${URL_SERVIDOR}/auth/v1/${ruta}`, {
      method: opciones.metodo ?? (opciones.cuerpo ? 'POST' : 'GET'),
      headers: { apikey: CLAVE, 'Content-Type': 'application/json', Authorization: `Bearer ${opciones.token ?? CLAVE}` },
      body: opciones.cuerpo ? JSON.stringify(opciones.cuerpo) : undefined,
    })
  } catch {
    throw new Error('Sin conexión con el servidor. Comprueba internet.')
  }
  const d = r.status === 204 ? {} : await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(mensaje(d, r.status))
  return d
}

/** Crea la cuenta. Devuelve true si ya ha entrado y false si falta confirmar el correo. */
export async function registrar(nombre: string, email: string, contrasena: string): Promise<boolean> {
  const d = await pedir('signup', { cuerpo: { email, password: contrasena, data: { nombre } } })
  if (d.access_token) {
    guardar(aSesion(d))
    return true
  }
  return false
}

export async function entrar(email: string, contrasena: string): Promise<void> {
  const d = await pedir('token?grant_type=password', { cuerpo: { email, password: contrasena } })
  guardar(aSesion(d))
}

/** Lleva a la pantalla de Google; al volver, «recogerRedireccion» guarda la sesión */
export function entrarConGoogle(volverA = '/perfil'): void {
  if (!cuentaDisponible) return
  const vuelta = `${location.origin}${volverA}`
  location.href = `${URL_SERVIDOR}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(vuelta)}`
}

export async function recuperar(email: string): Promise<void> {
  await pedir('recover', { cuerpo: { email } })
}

export async function cambiarContrasena(nueva: string): Promise<void> {
  const s = await sesionValida()
  if (!s) throw new Error('Vuelve a entrar para cambiar la contraseña.')
  await pedir('user', { metodo: 'PUT', cuerpo: { password: nueva }, token: s.access_token })
}

export async function cambiarNombre(nombre: string): Promise<void> {
  const s = await sesionValida()
  if (!s) return
  const d = await pedir('user', { metodo: 'PUT', cuerpo: { data: { nombre } }, token: s.access_token })
  guardar({ ...s, usuario: aUsuario(d) })
}

/** Quita la sesión de este dispositivo sin avisar al servidor (para borrar la cuenta) */
export function olvidarSesionLocal(): void {
  guardar(null)
}

export async function salir(): Promise<void> {
  const s = sesion
  guardar(null)
  if (s) await pedir('logout', { cuerpo: {}, token: s.access_token }).catch(() => undefined)
}

/** Devuelve una sesión vigente, renovándola si está a punto de caducar */
export async function sesionValida(): Promise<Sesion | null> {
  if (!sesion) return null
  if (sesion.expires_at - 60 > Date.now() / 1000) return sesion
  try {
    const d = await pedir('token?grant_type=refresh_token', { cuerpo: { refresh_token: sesion.refresh_token } })
    guardar(aSesion(d))
    return sesion
  } catch {
    guardar(null)
    return null
  }
}

/** Al volver de Google (o de un enlace de confirmación) la sesión viene en el #hash de la URL */
let errorAcceso = ''
/** Error que devolvió Google/Supabase al volver a la app (se lee una vez) */
export function tomarErrorAcceso(): string {
  const e = errorAcceso || sessionStorage.getItem('sw-error-acceso') || ''
  errorAcceso = ''
  sessionStorage.removeItem('sw-error-acceso')
  return e
}

function traducirError(desc: string): string {
  const d = desc.toLowerCase()
  if (d.includes('exchange external code') || d.includes('client secret') || d.includes('invalid_client')) return 'No se ha podido entrar con Google: la configuración de Google en el servidor no es correcta. Avisa a Pablo.'
  if (d.includes('access_denied') || d.includes('denied')) return 'Has cancelado el inicio de sesión con Google.'
  if (d.includes('email') && d.includes('confirm')) return 'Confirma tu correo antes de entrar.'
  return `No se ha podido iniciar sesión (${desc}).`
}

export async function recogerRedireccion(): Promise<void> {
  if (!cuentaDisponible) return
  // Si Google o Supabase devuelven un error, viene en el # o en la ?
  const ps = [new URLSearchParams(location.hash.slice(1)), new URLSearchParams(location.search)]
  const conError = ps.find((x) => x.get('error') || x.get('error_description'))
  if (conError) {
    errorAcceso = traducirError(conError.get('error_description') || conError.get('error') || 'error')
    history.replaceState(null, '', location.pathname)
    sessionStorage.setItem('sw-error-acceso', errorAcceso)
    window.dispatchEvent(new Event('sw-error-acceso'))
    return
  }
  if (!location.hash.includes('access_token=')) return
  const p = new URLSearchParams(location.hash.slice(1))
  const token = p.get('access_token')
  if (!token) return
  history.replaceState(null, '', location.pathname + location.search)
  try {
    const u = await pedir('user', { token })
    guardar({
      access_token: token,
      refresh_token: p.get('refresh_token') ?? '',
      expires_at: Number(p.get('expires_at')) || Math.floor(Date.now() / 1000) + Number(p.get('expires_in') ?? 3600),
      usuario: aUsuario(u),
    })
  } catch {
    errorAcceso = 'El enlace para entrar ha caducado. Vuelve a intentarlo.'
  }
}

export function useUsuario(): Usuario | null {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => sesion?.usuario ?? null,
  )
}

export function obtenerUsuario(): Usuario | null {
  return sesion?.usuario ?? null
}

/** Avisa cuando se entra o se sale de la cuenta */
export function alCambiarSesion(f: () => void): () => void {
  oyentes.add(f)
  return () => oyentes.delete(f)
}
