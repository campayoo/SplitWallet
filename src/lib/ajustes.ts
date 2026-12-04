/**
 * Preferencias del usuario (nombre, tema, moneda) guardadas en localStorage.
 * useAjustes() devuelve siempre el valor actual y re-renderiza al cambiar.
 */
import { useSyncExternalStore } from 'react'

export type Tema = 'sistema' | 'claro' | 'oscuro'

export interface Ajustes {
  nombre: string
  tema: Tema
  moneda: string // Código ISO: EUR, USD, GBP...
  ocultarImportes: boolean
}

const CLAVE = 'splitwallet:ajustes'
const POR_DEFECTO: Ajustes = { nombre: '', tema: 'sistema', moneda: 'EUR', ocultarImportes: false }

let actual: Ajustes = leer()
const oyentes = new Set<() => void>()

function leer(): Ajustes {
  try {
    const crudo = localStorage.getItem(CLAVE)
    return crudo ? { ...POR_DEFECTO, ...JSON.parse(crudo) } : POR_DEFECTO
  } catch {
    return POR_DEFECTO
  }
}

export function obtenerAjustes(): Ajustes {
  return actual
}

export function guardarAjustes(cambios: Partial<Ajustes>): void {
  actual = { ...actual, ...cambios }
  try {
    localStorage.setItem(CLAVE, JSON.stringify(actual))
  } catch {
    // Modo privado o almacenamiento lleno: se mantiene en memoria
  }
  aplicarTema()
  oyentes.forEach((f) => f())
}

export function useAjustes(): Ajustes {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => actual,
  )
}

/** Pone data-theme en <html> y ajusta el color de la barra del sistema */
export function aplicarTema(): void {
  if (typeof window === 'undefined') return
  const oscuroSistema = window.matchMedia('(prefers-color-scheme: dark)').matches
  const oscuro = actual.tema === 'oscuro' || (actual.tema === 'sistema' && oscuroSistema)
  document.documentElement.dataset.theme = oscuro ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', oscuro ? '#0E1024' : '#F2F4F8')
}

if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarTema)
}
