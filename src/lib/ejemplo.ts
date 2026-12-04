/**
 * Datos de ejemplo para probar la app (o enseñarla en el portfolio)
 * sin tener que apuntar nada a mano.
 */
import { db, generarId, inicializarDatosDefecto } from '../db'
import { aIsoLocal, claveMes } from './fechas'
import { repartir } from '../features/groups/services/groupService'
import type { Transaction } from '../types'

function hace(dias: number): string {
  const d = new Date()
  d.setDate(d.getDate() - dias)
  return aIsoLocal(d)
}

function diaDelMes(mesesAtras: number, dia: number): string {
  const d = new Date()
  return aIsoLocal(new Date(d.getFullYear(), d.getMonth() - mesesAtras, Math.min(dia, 28)))
}

export async function cargarEjemplo(miNombre: string): Promise<void> {
  await inicializarDatosDefecto()
  const t = (amount: number, type: Transaction['type'], categoryId: string, date: string, note: string, paymentMethod: Transaction['paymentMethod'] = 'tarjeta'): Transaction => ({
    id: generarId('tx'),
    amount,
    type,
    categoryId,
    date,
    note,
    paymentMethod,
    createdAt: Date.now() - Math.random() * 1e6,
  })

  const movimientos: Transaction[] = []
  for (let m = 0; m < 6; m++) {
    movimientos.push(
      t(800 + (m % 2) * 20, 'ingreso', 'cat-nomina', diaDelMes(m, 1), 'Nómina prácticas', 'transferencia'),
      t(310, 'gasto', 'cat-hogar', diaDelMes(m, 3), 'Alquiler habitación', 'transferencia'),
      t(9.99, 'gasto', 'cat-suscripciones', diaDelMes(m, 5), 'Netflix'),
      t(19, 'gasto', 'cat-deporte', diaDelMes(m, 2), 'Gimnasio'),
      t(60 + m * 7, 'gasto', 'cat-supermercado', diaDelMes(m, 9), 'Mercadona'),
      t(35 + ((m * 13) % 40), 'gasto', 'cat-comida', diaDelMes(m, 14), 'Cena con amigos'),
      t(30, 'gasto', 'cat-transporte', diaDelMes(m, 18), 'Gasolina'),
    )
  }
  movimientos.push(
    t(12.5, 'gasto', 'cat-comida', hace(1), 'Menú del día'),
    t(25, 'ingreso', 'cat-bizum-recibido', hace(2), 'Bizum de Marc', 'bizum'),
    t(59.9, 'gasto', 'cat-compras', hace(3), 'Zapatillas running'),
  )
  await db.transactions.bulkAdd(movimientos.filter((x) => x.date <= aIsoLocal(new Date())))

  await db.budgets.bulkPut([
    { id: generarId('b'), monthYear: claveMes(new Date()), limitAmount: 650 },
    { id: generarId('b'), monthYear: claveMes(new Date()), categoryId: 'cat-comida', limitAmount: 90 },
  ])

  const proximo = new Date()
  await db.recurring.bulkAdd([
    { id: generarId('r'), type: 'gasto', amount: 9.99, categoryId: 'cat-suscripciones', note: 'Netflix', paymentMethod: 'tarjeta', frequency: 'mensual', nextDate: aIsoLocal(new Date(proximo.getFullYear(), proximo.getMonth() + 1, 5)), active: true, createdAt: Date.now() },
    { id: generarId('r'), type: 'ingreso', amount: 820, categoryId: 'cat-nomina', note: 'Nómina prácticas', paymentMethod: 'transferencia', frequency: 'mensual', nextDate: aIsoLocal(new Date(proximo.getFullYear(), proximo.getMonth() + 1, 1)), active: true, createdAt: Date.now() },
  ])

  await db.goals.bulkAdd([
    { id: generarId('goal'), name: 'Erasmus', emoji: '✈️', target: 1200, saved: 540, color: '#14B88A', createdAt: Date.now(), deadline: aIsoLocal(new Date(proximo.getFullYear(), proximo.getMonth() + 6, 1)) },
    { id: generarId('goal'), name: 'Portátil nuevo', emoji: '💻', target: 900, saved: 210, color: '#6366F1', createdAt: Date.now() + 1 },
  ])

  const yo = { id: generarId('m'), name: miNombre || 'Yo' }
  const amigos = ['Marc', 'Lucía', 'Sergio'].map((name) => ({ id: generarId('m'), name }))
  const viaje = { id: generarId('g'), name: 'Viaje a Malta', emoji: '🏝️', color: '#0EA5E9', members: [yo, ...amigos], meId: yo.id, createdAt: Date.now() }
  await db.groups.add(viaje)
  const todos = viaje.members.map((m) => ({ memberId: m.id }))
  const gasto = (description: string, amount: number, paidBy: string, emoji: string, dias: number) => ({
    id: generarId('ge'),
    groupId: viaje.id,
    description,
    amount,
    paidBy,
    splitMode: 'igual' as const,
    shares: repartir(amount, 'igual', todos),
    emoji,
    date: hace(dias),
    createdAt: Date.now() - dias * 1000,
  })
  await db.groupExpenses.bulkAdd([
    gasto('Airbnb La Valeta', 480, yo.id, '🏨', 6),
    gasto('Cena en Sliema', 96, amigos[0].id, '🍕', 5),
    gasto('Ferry a Gozo', 60, amigos[1].id, '🚕', 4),
    gasto('Supermercado', 43.8, amigos[2].id, '🛒', 4),
  ])
}
