/**
 * Tests de recurrentes, metas de ahorro y lectura de importes.
 */
import { describe, it, expect } from 'vitest'
import { siguienteFecha, costeMensual, ahorroMensualNecesario } from '../src/features/personal/services/planService'
import { leerImporte } from '../src/lib/dinero'

describe('siguienteFecha', () => {
  it('suma un mes', () => {
    expect(siguienteFecha('2026-01-15', 'mensual')).toBe('2026-02-15')
  })
  it('usa el último día si el mes siguiente es más corto', () => {
    expect(siguienteFecha('2026-01-31', 'mensual')).toBe('2026-02-28')
  })
  it('suma una semana cambiando de mes', () => {
    expect(siguienteFecha('2026-12-28', 'semanal')).toBe('2027-01-04')
  })
  it('suma un año', () => {
    expect(siguienteFecha('2026-03-01', 'anual')).toBe('2027-03-01')
  })
})

describe('costeMensual', () => {
  it('convierte anual y semanal a mensual', () => {
    expect(costeMensual({ amount: 120, frequency: 'anual' })).toBe(10)
    expect(costeMensual({ amount: 12, frequency: 'semanal' })).toBe(52)
  })
})

describe('ahorroMensualNecesario', () => {
  it('reparte lo que falta entre los meses que quedan', () => {
    const meta = { id: 'x', name: 'Viaje', emoji: '✈️', target: 1000, saved: 400, deadline: '2027-06-01', color: '#000', createdAt: 0 }
    expect(ahorroMensualNecesario(meta, new Date(2026, 11, 4))).toBe(100)
  })
  it('sin fecha límite devuelve null', () => {
    expect(ahorroMensualNecesario({ id: 'x', name: 'x', emoji: 'x', target: 10, saved: 0, color: '#000', createdAt: 0 })).toBeNull()
  })
})

describe('leerImporte', () => {
  it('acepta coma o punto decimal', () => {
    expect(leerImporte('12,5')).toBe(12.5)
    expect(leerImporte('12.50')).toBe(12.5)
    expect(leerImporte('1.250,75')).toBe(1250.75)
  })
  it('rechaza texto no numérico', () => {
    expect(leerImporte('abc')).toBeNaN()
    expect(leerImporte('')).toBeNaN()
  })
})
