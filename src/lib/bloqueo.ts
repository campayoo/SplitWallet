/**
 * Bloqueo de la app con PIN y, si el móvil lo permite, huella o Face ID (WebAuthn).
 *
 * Es una pantalla de privacidad para que nadie curiosee tus cuentas si coge el móvil;
 * los datos siguen guardados en el navegador sin cifrar.
 * El PIN no se guarda: solo su huella SHA-256 con una sal aleatoria.
 */
import { useSyncExternalStore } from 'react'

const CLAVE = 'splitwallet:bloqueo'

export interface ConfigBloqueo {
  pinHash: string
  sal: string
  credencial?: string // id de la credencial de huella/Face ID (base64url)
  minutos: number // bloquear al volver tras X minutos fuera (0 = siempre)
}

function leer(): ConfigBloqueo | null {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? 'null')
  } catch {
    return null
  }
}

function escribir(c: ConfigBloqueo | null) {
  if (c) localStorage.setItem(CLAVE, JSON.stringify(c))
  else localStorage.removeItem(CLAVE)
  config = c
  emitir()
}

let config = typeof window !== 'undefined' ? leer() : null
let bloqueada = !!config
let salidaEn = 0
const oyentes = new Set<() => void>()
const emitir = () => oyentes.forEach((f) => f())
const suscribir = (f: () => void) => {
  oyentes.add(f)
  return () => oyentes.delete(f)
}

export const useConfigBloqueo = () => useSyncExternalStore(suscribir, () => config)
export const useBloqueada = () => useSyncExternalStore(suscribir, () => bloqueada)

// Volver a bloquear al regresar a la app tras un rato fuera
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!config) return
    if (document.visibilityState === 'hidden') salidaEn = Date.now()
    else if (salidaEn && Date.now() - salidaEn >= config.minutos * 60_000) {
      bloqueada = true
      emitir()
    }
  })
}

// ---------- PIN ----------
const aBase64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const deBase64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const aleatorio = (n: number) => crypto.getRandomValues(new Uint8Array(n))

async function huellaPin(pin: string, sal: string): Promise<string> {
  const datos = new TextEncoder().encode(`${sal}:${pin}`)
  return aBase64(await crypto.subtle.digest('SHA-256', datos))
}

export async function activarPin(pin: string): Promise<void> {
  const sal = aBase64(aleatorio(16))
  escribir({ pinHash: await huellaPin(pin, sal), sal, minutos: config?.minutos ?? 1, credencial: config?.credencial })
}

export async function comprobarPin(pin: string): Promise<boolean> {
  if (!config) return true
  const ok = (await huellaPin(pin, config.sal)) === config.pinHash
  if (ok) desbloquear()
  return ok
}

export function desbloquear() {
  bloqueada = false
  salidaEn = 0
  emitir()
}

export function bloquearAhora() {
  if (!config) return
  bloqueada = true
  emitir()
}

export function desactivarBloqueo() {
  escribir(null)
  bloqueada = false
  emitir()
}

export function cambiarMinutos(minutos: number) {
  if (config) escribir({ ...config, minutos })
}

// ---------- Huella / Face ID (WebAuthn) ----------
export async function huellaDisponible(): Promise<boolean> {
  try {
    return !!window.PublicKeyCredential && window.isSecureContext && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
  } catch {
    return false
  }
}

/** Registra la huella del dispositivo. Devuelve false si el usuario cancela. */
export async function activarHuella(nombre: string): Promise<boolean> {
  if (!config) return false
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge: aleatorio(32),
        rp: { name: 'SplitWallet' },
        user: { id: aleatorio(16), name: 'splitwallet', displayName: nombre || 'SplitWallet' },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null
    if (!cred) return false
    escribir({ ...config, credencial: aBase64(cred.rawId) })
    return true
  } catch {
    return false
  }
}

export function desactivarHuella() {
  if (config) escribir({ ...config, credencial: undefined })
}

/** Pide la huella o Face ID; si es correcto, desbloquea */
export async function desbloquearConHuella(): Promise<boolean> {
  if (!config?.credencial) return false
  try {
    const ok = await navigator.credentials.get({
      publicKey: {
        challenge: aleatorio(32),
        allowCredentials: [{ type: 'public-key', id: deBase64(config.credencial) }],
        userVerification: 'required',
        timeout: 60_000,
      },
    })
    if (ok) desbloquear()
    return !!ok
  } catch {
    return false
  }
}
