/**
 * fijosService.ts — gastos fijos de grupo (alquiler, luz, Netflix…).
 * Cada mes, al llegar el día, se apunta solo un gasto con id «fijo:AAAA-MM».
 * Ese id es el mismo en todos los móviles, así que no se duplica aunque
 * varios miembros abran la app.
 */
import { db, generarId } from '../../../db'
import { claveMes } from '../../../lib/fechas'
import { repartir } from './groupService'
import type { GroupExpense, GroupFixed } from '../../../types'

const CLAVE_BORRADOS = 'splitwallet-fijos-borrados'

/** Gastos generados que alguien borró a mano: no se vuelven a crear */
export function generadosBorrados(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(CLAVE_BORRADOS) || '[]'))
  } catch {
    return new Set()
  }
}
export function recordarBorradoGenerado(id: string) {
  const s = generadosBorrados()
  s.add(id)
  try {
    localStorage.setItem(CLAVE_BORRADOS, JSON.stringify([...s].slice(-500)))
  } catch {
    /* lleno */
  }
}

export async function guardarFijo(f: Omit<GroupFixed, 'id' | 'createdAt'> & { id?: string; createdAt?: number }): Promise<GroupFixed> {
  const completo: GroupFixed = { ...f, id: f.id ?? generarId('fx'), createdAt: f.createdAt ?? Date.now() }
  await db.groupFixed.put(completo)
  return completo
}

export async function borrarFijo(id: string): Promise<void> {
  await db.groupFixed.delete(id)
}

const diasDelMes = (anio: number, mes: number) => new Date(anio, mes + 1, 0).getDate()

/** Fecha (YYYY-MM-DD) en la que toca el fijo en un mes concreto */
export function fechaDelMes(f: GroupFixed, ym: string): string {
  const [a, m] = ym.split('-').map(Number)
  const d = Math.min(f.dia, diasDelMes(a, m - 1))
  return `${ym}-${String(d).padStart(2, '0')}`
}

/** Próxima vez que se apuntará (para enseñarlo en la lista) */
export function proximaFecha(f: GroupFixed, hoy = new Date()): string {
  const ym = claveMes(hoy)
  const esteMes = fechaDelMes(f, ym)
  const hoyIso = `${ym}-${String(hoy.getDate()).padStart(2, '0')}`
  if (esteMes > hoyIso || ym < f.desde) return fechaDelMes(f, ym < f.desde ? f.desde : ym)
  const sig = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1)
  return fechaDelMes(f, claveMes(sig))
}

/** Apunta los gastos fijos que ya han llegado. Devuelve cuántos se han creado. */
export async function generarFijos(groupId?: string, hoy = new Date()): Promise<number> {
  const fijos = groupId ? await db.groupFixed.where('groupId').equals(groupId).toArray() : await db.groupFixed.toArray()
  const borrados = generadosBorrados()
  const hoyIso = `${claveMes(hoy)}-${String(hoy.getDate()).padStart(2, '0')}`
  const nuevos: GroupExpense[] = []
  for (const f of fijos) {
    if (!f.activo || f.amount <= 0 || f.participantes.length === 0) continue
    const grupo = await db.groups.get(f.groupId)
    if (!grupo || grupo.archived) continue
    const validos = f.participantes.filter((id) => grupo.members.some((m) => m.id === id))
    if (!validos.length || !grupo.members.some((m) => m.id === f.paidBy)) continue
    // Recorre los meses desde «desde» hasta hoy (máx. 24 para no desbocarse)
    let [a, m] = f.desde.split('-').map(Number)
    for (let n = 0; n < 24; n++) {
      const ym = `${a}-${String(m).padStart(2, '0')}`
      const fecha = fechaDelMes(f, ym)
      if (fecha > hoyIso) break
      const id = `${f.id}:${ym}`
      if (!borrados.has(id) && !(await db.groupExpenses.get(id))) {
        nuevos.push({
          id,
          groupId: f.groupId,
          description: f.description,
          amount: f.amount,
          paidBy: f.paidBy,
          splitMode: 'igual',
          shares: repartir(f.amount, 'igual', validos.map((memberId) => ({ memberId }))),
          emoji: f.emoji,
          date: fecha,
          createdAt: Date.now(),
          fijoId: f.id,
          generado: true,
          autor: f.autor,
        })
      }
      m++
      if (m > 12) {
        m = 1
        a++
      }
    }
  }
  if (nuevos.length) await db.groupExpenses.bulkPut(nuevos)
  return nuevos.length
}
