/**
 * budgetService.test.ts
 * Tests unitarios para cálculo de estadísticas de categorías,
 * presupuestos y comparativas con meses anteriores.
 */
import { describe, it, expect } from 'vitest'
import {
  calcularEstadisticasCategorias,
  compararConMesAnterior,
} from '../src/features/personal/services/budgetService'
import type { Transaction, Category } from '../src/types'

describe('calcularEstadisticasCategorias()', () => {
  const categoriasPrueba: Category[] = [
    { id: 'cat-1', name: 'Comida', icon: 'Utensils', color: '#f97316', type: 'gasto' },
    { id: 'cat-2', name: 'Transporte', icon: 'Car', color: '#3b82f6', type: 'gasto' },
    { id: 'cat-3', name: 'Nómina', icon: 'Briefcase', color: '#10b981', type: 'ingreso' },
  ]

  it('debe calcular estadísticas vacías si no hay gastos', () => {
    const { stats, totalGastos } = calcularEstadisticasCategorias([], categoriasPrueba)
    expect(totalGastos).toBe(0)
    expect(stats).toHaveLength(0)
  })

  it('debe ignorar ingresos y calcular porcentajes correctos por categoría', () => {
    const transacciones: Transaction[] = [
      { id: 't1', amount: 80, type: 'gasto', categoryId: 'cat-1', paymentMethod: 'tarjeta', date: '2026-11-01', createdAt: 1 },
      { id: 't2', amount: 20, type: 'gasto', categoryId: 'cat-2', paymentMethod: 'tarjeta', date: '2026-11-02', createdAt: 2 },
      { id: 't3', amount: 1000, type: 'ingreso', categoryId: 'cat-3', paymentMethod: 'transferencia', date: '2026-11-03', createdAt: 3 },
    ]

    const { stats, totalGastos } = calcularEstadisticasCategorias(transacciones, categoriasPrueba)

    expect(totalGastos).toBe(100)
    expect(stats).toHaveLength(2)
    // Ordenado por mayor gasto
    expect(stats[0].categoryName).toBe('Comida')
    expect(stats[0].total).toBe(80)
    expect(stats[0].percentage).toBe(80)

    expect(stats[1].categoryName).toBe('Transporte')
    expect(stats[1].total).toBe(20)
    expect(stats[1].percentage).toBe(20)
  })
})

describe('compararConMesAnterior()', () => {
  it('debe calcular incremento porcentual cuando el gasto aumenta', () => {
    const comp = compararConMesAnterior(150, 100)
    expect(comp.diferencia).toBe(50)
    expect(comp.porcentajeVariacion).toBe(50)
    expect(comp.haAumentado).toBe(true)
  })

  it('debe calcular reducción porcentual cuando el gasto disminuye', () => {
    const comp = compararConMesAnterior(75, 100)
    expect(comp.diferencia).toBe(-25)
    expect(comp.porcentajeVariacion).toBe(25)
    expect(comp.haAumentado).toBe(false)
  })

  it('debe manejar mes anterior con cero gasto', () => {
    const comp = compararConMesAnterior(50, 0)
    expect(comp.porcentajeVariacion).toBe(100)
    expect(comp.haAumentado).toBe(true)
  })
})
