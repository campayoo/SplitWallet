/**
 * Tests de la lógica de grupos: reparto, saldos y simplificación de deudas.
 */
import { describe, it, expect } from 'vitest'
import { repartir, calcularSaldos, simplificarDeudas, totalGastado, miGastoReal } from '../src/features/groups/services/groupService'
import type { GroupExpense, GroupMember } from '../src/types'

const miembros: GroupMember[] = [
  { id: 'a', name: 'Ana' },
  { id: 'b', name: 'Bea' },
  { id: 'c', name: 'Carlos' },
]

function gasto(amount: number, paidBy: string, shares: { memberId: string; amount: number }[], extra: Partial<GroupExpense> = {}): GroupExpense {
  return { id: Math.random().toString(), groupId: 'g', description: 'x', amount, paidBy, splitMode: 'igual', shares, emoji: '🧾', date: '2026-12-01', createdAt: 0, ...extra }
}

describe('repartir', () => {
  it('reparte a partes iguales sin perder céntimos', () => {
    const r = repartir(10, 'igual', [{ memberId: 'a' }, { memberId: 'b' }, { memberId: 'c' }])
    expect(r.map((x) => x.amount).reduce((s, x) => s + x, 0)).toBeCloseTo(10, 5)
    expect(r.map((x) => x.amount).sort()).toEqual([3.33, 3.33, 3.34])
  })

  it('reparte por partes de forma proporcional', () => {
    const r = repartir(90, 'partes', [
      { memberId: 'a', weight: 2 },
      { memberId: 'b', weight: 1 },
    ])
    expect(r.find((x) => x.memberId === 'a')?.amount).toBe(60)
    expect(r.find((x) => x.memberId === 'b')?.amount).toBe(30)
  })

  it('respeta los importes exactos', () => {
    const r = repartir(50, 'importes', [
      { memberId: 'a', amount: 20 },
      { memberId: 'b', amount: 30 },
    ])
    expect(r).toEqual([
      { memberId: 'a', amount: 20 },
      { memberId: 'b', amount: 30 },
    ])
  })
})

describe('saldos y deudas', () => {
  const gastos = [
    gasto(90, 'a', repartir(90, 'igual', miembros.map((m) => ({ memberId: m.id })))),
    gasto(30, 'b', repartir(30, 'igual', miembros.map((m) => ({ memberId: m.id })))),
  ]

  it('calcula el saldo de cada miembro', () => {
    const s = calcularSaldos(miembros, gastos)
    expect(s.get('a')).toBe(50) // pagó 90, le tocan 40
    expect(s.get('b')).toBe(-10) // pagó 30, le tocan 40
    expect(s.get('c')).toBe(-40)
  })

  it('los saldos siempre suman cero', () => {
    const s = calcularSaldos(miembros, gastos)
    expect([...s.values()].reduce((x, y) => x + y, 0)).toBeCloseTo(0, 5)
  })

  it('simplifica las deudas con el mínimo de pagos', () => {
    const pagos = simplificarDeudas(calcularSaldos(miembros, gastos))
    expect(pagos).toHaveLength(2)
    expect(pagos).toContainEqual({ from: 'c', to: 'a', amount: 40 })
    expect(pagos).toContainEqual({ from: 'b', to: 'a', amount: 10 })
  })

  it('un pago de liquidación deja a todos en paz', () => {
    const conPagos = [
      ...gastos,
      gasto(40, 'c', [{ memberId: 'a', amount: 40 }], { isSettlement: true }),
      gasto(10, 'b', [{ memberId: 'a', amount: 10 }], { isSettlement: true }),
    ]
    expect(simplificarDeudas(calcularSaldos(miembros, conPagos))).toHaveLength(0)
    expect(totalGastado(conPagos)).toBe(120) // los pagos no cuentan como gasto
    expect(miGastoReal(conPagos, 'c')).toBe(40)
  })
})
