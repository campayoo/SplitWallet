/**
 * Tests de las estadísticas por periodo.
 */
import { describe, it, expect } from 'vitest'
import { porDia, porSemana, porMes, porAnio, mediaPorDiaSemana, lunesDe, resumenSerie } from '../src/features/personal/services/statsService'
import type { Transaction } from '../src/types'

const t = (date: string, amount: number, type: Transaction['type'] = 'gasto'): Transaction => ({ id: date + amount, date, amount, type, categoryId: 'x', paymentMethod: 'tarjeta', createdAt: 0 })

const movs = [t('2026-12-01', 10), t('2026-12-01', 5), t('2026-12-03', 20), t('2026-12-07', 7), t('2026-11-30', 40), t('2026-12-02', 100, 'ingreso'), t('2025-06-10', 3)]

describe('lunesDe', () => {
  it('devuelve el lunes de la semana (el domingo pertenece a la semana anterior)', () => {
    expect(lunesDe(new Date(2026, 11, 6)).getDate()).toBe(30) // domingo 6 dic -> lunes 30 nov
    expect(lunesDe(new Date(2026, 11, 7)).getDate()).toBe(7)
  })
})

describe('porDia', () => {
  it('da un valor por cada día del mes', () => {
    const d = porDia(movs, 2026, 11)
    expect(d).toHaveLength(31)
    expect(d[0].gastos).toBe(15)
    expect(d[1].ingresos).toBe(100)
    expect(d[2].gastos).toBe(20)
  })
})

describe('porSemana', () => {
  it('agrupa de lunes a domingo', () => {
    const s = porSemana(movs, new Date(2026, 11, 7), 2)
    expect(s[0].clave).toBe('2026-11-30')
    expect(s[0].gastos).toBe(75) // 40 + 10 + 5 + 20
    expect(s[1].gastos).toBe(7)
  })
})

describe('porMes y porAnio', () => {
  it('suma por mes', () => {
    const m = porMes(movs, new Date(2026, 11, 15), 2)
    expect(m.map((x) => x.gastos)).toEqual([40, 42])
  })
  it('incluye todos los años entre el primero y el actual', () => {
    const a = porAnio(movs, 2026)
    expect(a.map((x) => x.clave)).toEqual(['2025', '2026'])
    expect(a[0].gastos).toBe(3)
  })
})

describe('mediaPorDiaSemana', () => {
  it('divide entre el número de días de ese tipo en el periodo', () => {
    // del lunes 30 nov al domingo 13 dic hay dos lunes: 40 (30 nov) + 7 (7 dic) = 47 / 2
    const m = mediaPorDiaSemana(movs, '2026-11-30', '2026-12-13')
    expect(m[0]).toBe(23.5)
    expect(m[1]).toBe(7.5) // martes 1 dic: 15 / 2
  })
})

describe('resumenSerie', () => {
  it('calcula media, máximo y variación', () => {
    const r = resumenSerie(porMes(movs, new Date(2026, 11, 15), 2))
    expect(r.total).toBe(82)
    expect(r.media).toBe(41)
    expect(r.max?.clave).toBe('2026-12')
    expect(r.variacion).toBe(5)
  })
})
