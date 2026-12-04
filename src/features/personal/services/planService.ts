/**
 * planService.ts — movimientos recurrentes y metas de ahorro
 */
import { db, generarId } from '../../../db'
import { redondear } from '../../../lib/dinero'
import { aIsoLocal, desdeIso, hoyIso } from '../../../lib/fechas'
import type { Frequency, RecurringRule, SavingsGoal } from '../../../types'

// ---------- Recurrentes ----------

/** Fecha siguiente según la frecuencia (si el día no existe, usa el último del mes) */
export function siguienteFecha(iso: string, frecuencia: Frequency): string {
  const f = desdeIso(iso)
  if (frecuencia === 'semanal') return aIsoLocal(new Date(f.getFullYear(), f.getMonth(), f.getDate() + 7))
  const meses = frecuencia === 'mensual' ? 1 : 12
  const dia = f.getDate()
  const ultimoDia = new Date(f.getFullYear(), f.getMonth() + meses + 1, 0).getDate()
  return aIsoLocal(new Date(f.getFullYear(), f.getMonth() + meses, Math.min(dia, ultimoDia)))
}

export async function guardarRecurrente(regla: Omit<RecurringRule, 'id' | 'createdAt'> & { id?: string }): Promise<void> {
  await db.recurring.put({ ...regla, id: regla.id ?? generarId('rec'), createdAt: Date.now() })
}

export async function eliminarRecurrente(id: string): Promise<void> {
  await db.recurring.delete(id)
}

/**
 * Crea los movimientos pendientes de las reglas activas cuya fecha ya llegó.
 * Se llama al abrir la app. Devuelve cuántos movimientos se generaron.
 */
export async function procesarRecurrentes(hoy = hoyIso()): Promise<number> {
  let creados = 0
  const reglas = await db.recurring.toArray()
  for (const r of reglas) {
    if (!r.active) continue
    let fecha = r.nextDate
    let vueltas = 0
    while (fecha <= hoy && vueltas < 60) {
      await db.transactions.add({
        id: generarId('tx'),
        amount: r.amount,
        type: r.type,
        categoryId: r.categoryId,
        date: fecha,
        note: r.note,
        paymentMethod: r.paymentMethod,
        createdAt: Date.now() + creados,
        recurringId: r.id,
      })
      creados++
      vueltas++
      fecha = siguienteFecha(fecha, r.frequency)
    }
    if (fecha !== r.nextDate) await db.recurring.update(r.id, { nextDate: fecha })
  }
  return creados
}

/** Coste mensual equivalente de una regla (para mostrar "Suscripciones: 32 €/mes") */
export function costeMensual(r: Pick<RecurringRule, 'amount' | 'frequency'>): number {
  if (r.frequency === 'semanal') return redondear((r.amount * 52) / 12)
  if (r.frequency === 'anual') return redondear(r.amount / 12)
  return r.amount
}

// ---------- Metas de ahorro ----------

export async function guardarMeta(meta: Omit<SavingsGoal, 'id' | 'createdAt'> & { id?: string; createdAt?: number }): Promise<void> {
  await db.goals.put({ ...meta, id: meta.id ?? generarId('goal'), createdAt: meta.createdAt ?? Date.now() })
}

export async function aportarAMeta(id: string, cantidad: number): Promise<void> {
  const meta = await db.goals.get(id)
  if (!meta) return
  await db.goals.update(id, { saved: Math.max(0, redondear(meta.saved + cantidad)) })
}

export async function eliminarMeta(id: string): Promise<void> {
  await db.goals.delete(id)
}

/** Cuánto habría que apartar al mes para llegar a tiempo */
export function ahorroMensualNecesario(meta: SavingsGoal, hoy = new Date()): number | null {
  if (!meta.deadline) return null
  const fin = desdeIso(meta.deadline)
  const meses = (fin.getFullYear() - hoy.getFullYear()) * 12 + (fin.getMonth() - hoy.getMonth())
  const falta = Math.max(0, meta.target - meta.saved)
  if (falta === 0) return 0
  return redondear(falta / Math.max(1, meses))
}
