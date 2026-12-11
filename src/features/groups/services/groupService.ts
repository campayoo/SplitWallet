/**
 * groupService.ts — lógica de grupos compartidos (estilo Splitwise / Tricount)
 *
 * Conceptos:
 * - Saldo de un miembro = lo que ha pagado − lo que le corresponde.
 *   Positivo: le deben dinero. Negativo: debe dinero.
 * - Simplificar deudas: calcula el mínimo de transferencias para dejar
 *   a todos a cero (algoritmo voraz deudor mayor ↔ acreedor mayor).
 */
import { db, generarId } from '../../../db'
import { redondear } from '../../../lib/dinero'
import { hoyIso } from '../../../lib/fechas'
import { obtenerUsuario } from '../../../lib/cuenta'
import type { ExpenseShare, Group, GroupExpense, GroupMember, Settlement, SplitMode } from '../../../types'

// ---------- Cálculos puros (testeables) ----------

/**
 * Reparte un importe entre miembros según el modo.
 * - igual: a partes iguales; los céntimos sobrantes se asignan a los primeros.
 * - partes: proporcional al peso de cada uno (ej. 2 partes = el doble).
 * - importes: se respetan los importes indicados.
 */
export function repartir(
  total: number,
  modo: SplitMode,
  participantes: { memberId: string; weight?: number; amount?: number }[],
): ExpenseShare[] {
  if (participantes.length === 0) return []
  const centimos = Math.round(total * 100)

  if (modo === 'importes') {
    return participantes.map((p) => ({ memberId: p.memberId, amount: redondear(p.amount ?? 0) }))
  }

  const pesos = participantes.map((p) => (modo === 'partes' ? Math.max(0, p.weight ?? 1) : 1))
  const sumaPesos = pesos.reduce((a, b) => a + b, 0)
  if (sumaPesos === 0) return participantes.map((p) => ({ memberId: p.memberId, amount: 0, weight: 0 }))

  const base = pesos.map((w) => Math.floor((centimos * w) / sumaPesos))
  let resto = centimos - base.reduce((a, b) => a + b, 0)
  // Reparte los céntimos que faltan a quienes tienen mayor parte decimal
  const orden = pesos
    .map((w, i) => ({ i, frac: (centimos * w) / sumaPesos - base[i] }))
    .sort((a, b) => b.frac - a.frac)
  for (const { i } of orden) {
    if (resto <= 0) break
    base[i] += 1
    resto -= 1
  }
  return participantes.map((p, i) => ({
    memberId: p.memberId,
    amount: base[i] / 100,
    ...(modo === 'partes' ? { weight: pesos[i] } : {}),
  }))
}

/** Saldo neto de cada miembro (positivo = le deben) */
export function calcularSaldos(miembros: GroupMember[], gastos: GroupExpense[]): Map<string, number> {
  const saldos = new Map<string, number>(miembros.map((m) => [m.id, 0]))
  for (const g of gastos) {
    saldos.set(g.paidBy, (saldos.get(g.paidBy) ?? 0) + g.amount)
    for (const s of g.shares) saldos.set(s.memberId, (saldos.get(s.memberId) ?? 0) - s.amount)
  }
  for (const [id, v] of saldos) saldos.set(id, redondear(v))
  return saldos
}

/** Mínimo número de pagos para saldar todas las deudas */
export function simplificarDeudas(saldos: Map<string, number>): Settlement[] {
  const deudores = [...saldos].filter(([, v]) => v < -0.004).map(([id, v]) => ({ id, v: -v }))
  const acreedores = [...saldos].filter(([, v]) => v > 0.004).map(([id, v]) => ({ id, v }))
  deudores.sort((a, b) => b.v - a.v)
  acreedores.sort((a, b) => b.v - a.v)

  const pagos: Settlement[] = []
  let i = 0
  let j = 0
  while (i < deudores.length && j < acreedores.length) {
    const cantidad = redondear(Math.min(deudores[i].v, acreedores[j].v))
    if (cantidad > 0.004) pagos.push({ from: deudores[i].id, to: acreedores[j].id, amount: cantidad })
    deudores[i].v = redondear(deudores[i].v - cantidad)
    acreedores[j].v = redondear(acreedores[j].v - cantidad)
    if (deudores[i].v <= 0.004) i++
    if (acreedores[j].v <= 0.004) j++
  }
  return pagos
}

/** Total gastado en el grupo (sin contar los pagos de liquidación) */
export function totalGastado(gastos: GroupExpense[]): number {
  return redondear(gastos.filter((g) => !g.isSettlement).reduce((s, g) => s + g.amount, 0))
}

/** Lo que me ha costado a mí el grupo (suma de mis partes) */
export function miGastoReal(gastos: GroupExpense[], meId: string): number {
  return redondear(
    gastos
      .filter((g) => !g.isSettlement)
      .reduce((s, g) => s + (g.shares.find((x) => x.memberId === meId)?.amount ?? 0), 0),
  )
}

// ---------- Persistencia ----------

export async function crearGrupo(datos: { name: string; emoji: string; color: string; miNombre: string; otros: string[]; amigos?: { userId: string; name: string }[] }): Promise<Group> {
  const uid = obtenerUsuario()?.id
  const yo: GroupMember = { id: generarId('m'), name: datos.miNombre.trim() || 'Yo', ...(uid ? { userId: uid } : {}) }
  const grupo: Group = {
    id: generarId('g'),
    name: datos.name.trim(),
    emoji: datos.emoji,
    color: datos.color,
    members: [
      yo,
      ...(datos.amigos ?? []).map((a) => ({ id: generarId('m'), name: a.name, userId: a.userId })),
      ...datos.otros.filter((n) => n.trim()).map((n) => ({ id: generarId('m'), name: n.trim() })),
    ],
    meId: yo.id,
    createdAt: Date.now(),
    ...(uid ? { creador: uid } : {}),
  }
  await db.groups.add(grupo)
  return grupo
}

export async function actualizarGrupo(id: string, cambios: Partial<Omit<Group, 'id'>>): Promise<void> {
  await db.groups.update(id, cambios)
}

export async function eliminarGrupo(id: string): Promise<void> {
  await db.transaction('rw', db.groups, db.groupExpenses, db.groupFixed, async () => {
    await db.groupExpenses.where('groupId').equals(id).delete()
    await db.groupFixed.where('groupId').equals(id).delete()
    await db.groups.delete(id)
  })
}

/** ¿Puedo editar este grupo (nombre, personas, borrar)? Solo quien lo creó. */
export function puedoEditarGrupo(g: Group): boolean {
  const uid = obtenerUsuario()?.id
  return !g.remoto || !g.creador || g.creador === uid
}

/** ¿Puedo editar este gasto? El que lo añadió o quien creó el grupo. */
export function puedoEditarGasto(g: Group, gasto: { autor?: string }): boolean {
  const uid = obtenerUsuario()?.id
  return !g.remoto || !gasto.autor || gasto.autor === uid || g.creador === uid
}

export async function guardarGastoGrupo(gasto: Omit<GroupExpense, 'id' | 'createdAt'> & { id?: string }): Promise<GroupExpense> {
  // Al editar se conserva quién lo añadió y de qué gasto fijo viene
  const previo = gasto.id ? await db.groupExpenses.get(gasto.id) : undefined
  const completo: GroupExpense = {
    ...gasto,
    id: gasto.id ?? generarId('ge'),
    createdAt: previo?.createdAt ?? Date.now(),
    autor: previo?.autor ?? obtenerUsuario()?.id,
    ...(previo?.fijoId ? { fijoId: previo.fijoId } : {}),
    generado: false,
  }
  await db.groupExpenses.put(completo)
  return completo
}

export async function eliminarGastoGrupo(id: string): Promise<GroupExpense | undefined> {
  const g = await db.groupExpenses.get(id)
  await db.groupExpenses.delete(id)
  return g
}

/** Registra un pago de liquidación: "from" paga "amount" a "to" */
export async function registrarPago(groupId: string, pago: Settlement, nombres: Map<string, string>): Promise<GroupExpense> {
  return guardarGastoGrupo({
    groupId,
    description: `${nombres.get(pago.from) ?? '?'} pagó a ${nombres.get(pago.to) ?? '?'}`,
    amount: pago.amount,
    paidBy: pago.from,
    splitMode: 'importes',
    shares: [{ memberId: pago.to, amount: pago.amount }],
    emoji: '🤝',
    date: hoyIso(),
    isSettlement: true,
  })
}

/** Texto listo para pegar en WhatsApp con el resumen del grupo */
export function textoResumen(grupo: Group, gastos: GroupExpense[], formato: (n: number) => string): string {
  const nombres = new Map(grupo.members.map((m) => [m.id, m.name]))
  const saldos = calcularSaldos(grupo.members, gastos)
  const pagos = simplificarDeudas(saldos)
  const lineas = [`${grupo.emoji} ${grupo.name}`, `Total gastado: ${formato(totalGastado(gastos))}`, '']
  if (pagos.length === 0) {
    lineas.push('✅ Todo saldado, nadie debe nada.')
  } else {
    lineas.push('Para quedar en paz:')
    for (const p of pagos) lineas.push(`• ${nombres.get(p.from)} → ${nombres.get(p.to)}: ${formato(p.amount)}`)
  }
  lineas.push('', 'Hecho con SplitWallet')
  return lineas.join('\n')
}
