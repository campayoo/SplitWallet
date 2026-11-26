/**
 * budgetService.ts
 * Servicio para calcular y gestionar presupuestos mensuales y estadísticas de gastos.
 */
import { db } from '../../../db'
import type { MonthlyBudget, Category, Transaction, CategoryExpenseStat } from '../../../types'

function generarUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'bgt-' + Math.random().toString(36).substring(2, 9) + '-' + Date.now().toString(36)
}

/**
 * Guarda o actualiza un presupuesto para un mes dado
 */
export async function guardarPresupuesto(
  monthYear: string,
  limitAmount: number,
  categoryId?: string
): Promise<void> {
  const existentes = await db.budgets
    .where('monthYear')
    .equals(monthYear)
    .toArray()

  const existente = existentes.find((b) => (categoryId ? b.categoryId === categoryId : !b.categoryId))

  if (existente && existente.id) {
    await db.budgets.update(existente.id, { limitAmount })
  } else {
    await db.budgets.add({
      id: generarUUID(),
      monthYear,
      categoryId,
      limitAmount,
    })
  }
}

/**
 * Obtiene el presupuesto global para un mes dado
 */
export async function obtenerPresupuestoGlobal(monthYear: string): Promise<MonthlyBudget | undefined> {
  const presupuestos = await db.budgets.where('monthYear').equals(monthYear).toArray()
  return presupuestos.find((b) => !b.categoryId)
}

/**
 * Calcula estadísticas de gasto desglosadas por categoría para un conjunto de transacciones
 */
export function calcularEstadisticasCategorias(
  transacciones: Transaction[],
  categorias: Category[]
): { stats: CategoryExpenseStat[]; totalGastos: number } {
  const gastos = transacciones.filter((t) => t.type === 'gasto')
  const totalGastos = gastos.reduce((sum, t) => sum + t.amount, 0)

  const mapaCategorias = new Map<string, Category>()
  categorias.forEach((c) => mapaCategorias.set(c.id, c))

  const sumasPorCategoria = new Map<string, number>()
  gastos.forEach((t) => {
    const actual = sumasPorCategoria.get(t.categoryId) || 0
    sumasPorCategoria.set(t.categoryId, actual + t.amount)
  })

  const stats: CategoryExpenseStat[] = []
  sumasPorCategoria.forEach((total, catId) => {
    const cat = mapaCategorias.get(catId)
    stats.push({
      categoryId: catId,
      categoryName: cat?.name || 'Otros',
      color: cat?.color || '#6366f1',
      icon: cat?.icon || 'CircleDot',
      total,
      percentage: totalGastos > 0 ? (total / totalGastos) * 100 : 0,
    })
  })

  // Ordenar de mayor a menor gasto
  stats.sort((a, b) => b.total - a.total)

  return { stats, totalGastos }
}

/**
 * Calcula la comparación de gastos con el mes anterior
 */
export function compararConMesAnterior(
  gastosMesActual: number,
  gastosMesAnterior: number
): { diferencia: number; porcentajeVariacion: number; haAumentado: boolean } {
  const diferencia = gastosMesActual - gastosMesAnterior
  let porcentajeVariacion = 0

  if (gastosMesAnterior > 0) {
    porcentajeVariacion = ((gastosMesActual - gastosMesAnterior) / gastosMesAnterior) * 100
  } else if (gastosMesActual > 0) {
    porcentajeVariacion = 100
  }

  return {
    diferencia,
    porcentajeVariacion: Math.abs(Math.round(porcentajeVariacion * 10) / 10),
    haAumentado: diferencia > 0,
  }
}
