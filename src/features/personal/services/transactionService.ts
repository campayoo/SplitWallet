/**
 * transactionService.ts
 * Capa de servicio para operaciones CRUD de transacciones personales
 * utilizando IndexedDB (Dexie.js).
 */
import { db, inicializarDatosDefecto } from '../../../db'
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

/**
 * Formatea un importe a moneda en euros (€) con formato español
 * Ej: 1250.5 -> "1.250,50 €"
 */
export function formatearMoneda(cantidad: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cantidad)
}

/**
 * Formatea una fecha ISO (YYYY-MM-DD) a texto amigable en español
 * Ej: Hoy -> "Hoy", Ayer -> "Ayer", 2026-11-20 -> "20 nov"
 */
export function formatearFechaRelativa(fechaIso: string): string {
  const hoyIso = new Date().toISOString().split('T')[0]
  if (fechaIso === hoyIso) return 'Hoy'

  const ayer = new Date()
  ayer.setDate(ayer.getDate() - 1)
  const ayerIso = ayer.toISOString().split('T')[0]
  if (fechaIso === ayerIso) return 'Ayer'

  const [ano, mes, dia] = fechaIso.split('-').map(Number)
  const fecha = new Date(ano, mes - 1, dia)
  return fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}
