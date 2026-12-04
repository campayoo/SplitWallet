/**
 * Acciones globales de la interfaz: abrir el formulario de "Añadir" desde
 * cualquier pantalla (botón + central, accesos de Inicio, atajos del manifiesto).
 */
import { useSyncExternalStore } from 'react'
import type { GroupExpense, Transaction, TransactionType } from '../types'

export type Hoja =
  | { tipo: 'menu' }
  | { tipo: 'movimiento'; movimiento: TransactionType; editar?: Transaction; fecha?: string }
  | { tipo: 'gastoGrupo'; grupoId?: string; editar?: GroupExpense }
  | null

let hoja: Hoja = null
const oyentes = new Set<() => void>()

export function abrirHoja(h: Hoja): void {
  hoja = h
  oyentes.forEach((f) => f())
}

export function cerrarHoja(): void {
  abrirHoja(null)
}

export function useHoja(): Hoja {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => hoja,
  )
}
