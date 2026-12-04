/**
 * transactionService.ts
 * Capa de servicio para operaciones CRUD de transacciones personales
 * utilizando IndexedDB (Dexie.js).
 */
import { db, inicializarDatosDefecto } from '../../../db'
import { dinero } from '../../../lib/dinero'
import { avisar } from '../../../components/ui/feedback'
import { fechaRelativa } from '../../../lib/fechas'
import type { Transaction, TransactionType, FinancialSummary, Category } from '../../../types'

// Generador de IDs únicos tipo UUID v4 ligero
function generarUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'tx-' + Math.random().toString(36).substring(2, 9) + '-' + Date.now().toString(36)
}

/**
 * Añade una nueva transacción en la base de datos local
 */
export async function crearTransaccion(
  datos: Omit<Transaction, 'id' | 'createdAt'>
): Promise<Transaction> {
  await inicializarDatosDefecto()

  const nuevaTransaccion: Transaction = {
    ...datos,
    id: generarUUID(),
    createdAt: Date.now(),
  }

  await db.transactions.add(nuevaTransaccion)
  return nuevaTransaccion
}

/**
 * Actualiza una transacción existente por su ID
 */
export async function actualizarTransaccion(
  id: string,
  datos: Partial<Omit<Transaction, 'id' | 'createdAt'>>
): Promise<void> {
  await db.transactions.update(id, datos)
}

/**
 * Elimina una transacción por su ID
 */
export async function eliminarTransaccion(id: string): Promise<void> {
  await db.transactions.delete(id)
}

/**
 * Obtiene todas las categorías disponibles para un tipo determinado (o todas)
 */
export async function obtenerCategorias(tipo?: TransactionType): Promise<Category[]> {
  await inicializarDatosDefecto()
  if (tipo) {
    return await db.categories.where('type').equals(tipo).toArray()
  }
  return await db.categories.toArray()
}

/**
 * Calcula el resumen financiero (total ingresos, total gastos y balance)
 * para una lista dada de transacciones.
 */
export function calcularResumen(transacciones: Transaction[]): FinancialSummary {
  let totalIncome = 0
  let totalExpense = 0

  for (const t of transacciones) {
    if (t.type === 'ingreso') {
      totalIncome += t.amount
    } else {
      totalExpense += t.amount
    }
  }

  return {
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
  }
}

/** Formatea un importe con la moneda elegida en Ajustes. Ej: 1250.5 -> "1250,50 €" */
export function formatearMoneda(cantidad: number): string {
  return dinero(cantidad)
}

/** "Hoy", "Ayer" o fecha corta en español (en hora local) */
export function formatearFechaRelativa(fechaIso: string): string {
  return fechaRelativa(fechaIso)
}

/** Borra un movimiento mostrando un aviso con "Deshacer" */
export async function borrarConDeshacer(t: Transaction): Promise<void> {
  if (!t.id) return
  const copia = { ...t }
  await db.transactions.delete(t.id)
  avisar('Movimiento eliminado', () => {
    db.transactions.add(copia)
  })
}
