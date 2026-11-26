/**
 * transactionService.test.ts
 * Tests unitarios para las funciones financieras de transacciones personales.
 */
import { describe, it, expect } from 'vitest'
import {
  calcularResumen,
  formatearMoneda,
  formatearFechaRelativa,
} from '../src/features/personal/services/transactionService'
import type { Transaction } from '../src/types'

describe('calcularResumen()', () => {
  it('debe devolver ceros cuando no hay transacciones', () => {
    const resumen = calcularResumen([])
    expect(resumen).toEqual({
      totalIncome: 0,
      totalExpense: 0,
      balance: 0,
    })
  })

  it('debe calcular correctamente los totales de ingresos, gastos y balance neto', () => {
    const movimientos: Transaction[] = [
      {
        id: '1',
        amount: 1500,
        type: 'ingreso',
        categoryId: 'cat-nomina',
        paymentMethod: 'transferencia',
        date: '2026-11-01',
        createdAt: 1,
      },
      {
        id: '2',
        amount: 50.25,
        type: 'gasto',
        categoryId: 'cat-supermercado',
        paymentMethod: 'tarjeta',
        date: '2026-11-02',
        createdAt: 2,
      },
      {
        id: '3',
        amount: 20,
        type: 'gasto',
        categoryId: 'cat-ocio',
        paymentMethod: 'bizum',
        date: '2026-11-03',
        createdAt: 3,
      },
    ]

    const resumen = calcularResumen(movimientos)

    expect(resumen.totalIncome).toBe(1500)
    expect(resumen.totalExpense).toBe(70.25)
    expect(resumen.balance).toBe(1429.75)
  })

  it('debe reflejar un balance negativo cuando los gastos superan los ingresos', () => {
    const movimientos: Transaction[] = [
      {
        id: '1',
        amount: 100,
        type: 'ingreso',
        categoryId: 'cat-regalo',
        paymentMethod: 'bizum',
        date: '2026-11-10',
        createdAt: 1,
      },
      {
        id: '2',
        amount: 250,
        type: 'gasto',
        categoryId: 'cat-compras',
        paymentMethod: 'tarjeta',
        date: '2026-11-11',
        createdAt: 2,
      },
    ]

    const resumen = calcularResumen(movimientos)
    expect(resumen.balance).toBe(-150)
  })
})

describe('formatearMoneda()', () => {
  it('debe formatear números a euros (€) con dos decimales', () => {
    const formateado = formatearMoneda(1250.5)
    // El formato en español incluye coma decimal y símbolo de euro
    expect(formateado).toContain('50')
    expect(formateado).toContain('€')
  })

  it('debe formatear el cero correctamente', () => {
    const formateado = formatearMoneda(0)
    expect(formateado).toContain('0,00')
    expect(formateado).toContain('€')
  })
})

describe('formatearFechaRelativa()', () => {
  it('debe devolver "Hoy" para la fecha actual', () => {
    const hoyIso = new Date().toISOString().split('T')[0]
    expect(formatearFechaRelativa(hoyIso)).toBe('Hoy')
  })

  it('debe devolver "Ayer" para la fecha de ayer', () => {
    const ayer = new Date()
    ayer.setDate(ayer.getDate() - 1)
    const ayerIso = ayer.toISOString().split('T')[0]
    expect(formatearFechaRelativa(ayerIso)).toBe('Ayer')
  })
})
