/**
 * Instalación de la PWA
 * - Android / Chrome / Edge: capturamos 'beforeinstallprompt' y mostramos nuestro botón
 * - iPhone (Safari): no hay evento; se explica "Compartir > Añadir a pantalla de inicio"
 */
import { useSyncExternalStore } from 'react'

interface EventoInstalar extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let evento: EventoInstalar | null = null
const oyentes = new Set<() => void>()
const emitir = () => oyentes.forEach((f) => f())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    evento = e as EventoInstalar
    emitir()
  })
  window.addEventListener('appinstalled', () => {
    evento = null
    emitir()
  })
}

export function estaInstalada(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function esIOS(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/** null si el navegador no ofrece instalación directa */
export function usePuedeInstalar(): boolean {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => evento !== null,
  )
}

export async function instalar(): Promise<boolean> {
  if (!evento) return false
  await evento.prompt()
  const { outcome } = await evento.userChoice
  evento = null
  emitir()
  return outcome === 'accepted'
}
