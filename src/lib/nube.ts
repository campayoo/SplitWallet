/**
 * nube.ts — llamadas a la base de datos de Supabase (PostgREST) y a Storage.
 * Usa la sesión de lib/cuenta.ts. Sin librerías extra: solo fetch.
 */
import { CLAVE, URL_SERVIDOR, cuentaDisponible, sesionValida } from './cuenta'

export class ErrorNube extends Error {
  estado: number
  codigo?: string
  constructor(mensaje: string, estado: number, codigo?: string) {
    super(mensaje)
    this.estado = estado
    this.codigo = codigo
  }
}

interface Opciones {
  metodo?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  cuerpo?: unknown
  /** Cabecera Prefer: p. ej. 'resolution=merge-duplicates' */
  prefer?: string[]
}

async function cabeceras(extra: Record<string, string> = {}) {
  const s = await sesionValida()
  if (!s) throw new ErrorNube('Inicia sesión para usar esta función.', 401)
  return { apikey: CLAVE, Authorization: `Bearer ${s.access_token}`, ...extra }
}

/** Petición a /rest/v1/{ruta}. Devuelve el JSON (o null si no hay cuerpo). */
export async function rest<T = unknown>(ruta: string, o: Opciones = {}): Promise<T> {
  if (!cuentaDisponible) throw new ErrorNube('La cuenta no está activada en esta app.', 0)
  const prefer = [...(o.prefer ?? [])]
  if (o.metodo && o.metodo !== 'GET' && !prefer.some((p) => p.startsWith('return='))) prefer.push('return=minimal')
  let r: Response
  try {
    r = await fetch(`${URL_SERVIDOR}/rest/v1/${ruta}`, {
      method: o.metodo ?? 'GET',
      headers: await cabeceras({ 'Content-Type': 'application/json', ...(prefer.length ? { Prefer: prefer.join(',') } : {}) }),
      body: o.cuerpo === undefined ? undefined : JSON.stringify(o.cuerpo),
    })
  } catch {
    throw new ErrorNube('Sin conexión.', 0)
  }
  const texto = await r.text()
  const datos = texto ? JSON.parse(texto) : null
  if (!r.ok) throw new ErrorNube(datos?.message || `Error ${r.status}`, r.status, datos?.code)
  return datos as T
}

/** Llama a una función SQL: /rest/v1/rpc/{nombre} */
export function rpc<T = unknown>(nombre: string, args: Record<string, unknown> = {}): Promise<T> {
  return rest<T>(`rpc/${nombre}`, { metodo: 'POST', cuerpo: args, prefer: ['return=representation'] })
}

/** Sube una foto al bucket «fotos» y devuelve su URL pública */
export async function subirFoto(ruta: string, archivo: Blob): Promise<string> {
  const r = await fetch(`${URL_SERVIDOR}/storage/v1/object/fotos/${ruta}`, {
    method: 'POST',
    headers: await cabeceras({ 'Content-Type': archivo.type || 'image/jpeg', 'x-upsert': 'true', 'Cache-Control': '31536000' }),
    body: archivo,
  }).catch(() => null)
  if (!r || !r.ok) throw new ErrorNube('No se ha podido subir la foto.', r?.status ?? 0)
  return `${URL_SERVIDOR}/storage/v1/object/public/fotos/${ruta}`
}

/** Borra todas las fotos de la carpeta del usuario en el bucket «fotos» */
export async function borrarMisFotos(uid: string): Promise<void> {
  const h = await cabeceras({ 'Content-Type': 'application/json' })
  const r = await fetch(`${URL_SERVIDOR}/storage/v1/object/list/fotos`, { method: 'POST', headers: h, body: JSON.stringify({ prefix: `${uid}/`, limit: 1000 }) }).catch(() => null)
  if (!r || !r.ok) return
  const lista = ((await r.json()) as { name: string }[]).map((f) => `${uid}/${f.name}`)
  if (lista.length) await fetch(`${URL_SERVIDOR}/storage/v1/object/fotos`, { method: 'DELETE', headers: h, body: JSON.stringify({ prefixes: lista }) }).catch(() => undefined)
}

/** Codifica un valor para un filtro de PostgREST (?col=eq.valor) */
export const q = (v: string) => encodeURIComponent(v)
