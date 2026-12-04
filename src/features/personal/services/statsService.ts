/**
 * statsService.ts — estadísticas de gasto por día, semana, mes, año y día de la semana.
 * Funciones puras (sin base de datos) para poder probarlas con tests.
 */
import { redondear } from '../../../lib/dinero'
import { aIsoLocal, desdeIso } from '../../../lib/fechas'
import type { Transaction } from '../../../types'

export interface Barra {
  clave: string // identificador (fecha, semana, mes, año)
  etiqueta: string // texto corto para el eje
  titulo: string // texto largo para el tooltip
  gastos: number
  ingresos: number
}

const soloFechas = (t: Transaction) => t.date

function sumar(movs: Transaction[]) {
  let gastos = 0
  let ingresos = 0
  for (const t of movs) {
    if (t.type === 'gasto') gastos += t.amount
    else ingresos += t.amount
  }
  return { gastos: redondear(gastos), ingresos: redondear(ingresos) }
}

function agrupar(movs: Transaction[], clave: (t: Transaction) => string): Map<string, Transaction[]> {
  const m = new Map<string, Transaction[]>()
  for (const t of movs) {
    const k = clave(t)
    const lista = m.get(k)
    if (lista) lista.push(t)
    else m.set(k, [t])
  }
  return m
}

/** Lunes de la semana de una fecha (semanas de lunes a domingo, como en España) */
export function lunesDe(fecha: Date): Date {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())
  const dia = (d.getDay() + 6) % 7 // 0 = lunes
  d.setDate(d.getDate() - dia)
  return d
}

/** Un valor por cada día del mes */
export function porDia(movs: Transaction[], anio: number, mes0: number): Barra[] {
  const grupos = agrupar(movs, soloFechas)
  const dias = new Date(anio, mes0 + 1, 0).getDate()
  return Array.from({ length: dias }, (_, i) => {
    const f = new Date(anio, mes0, i + 1)
    const iso = aIsoLocal(f)
    return {
      clave: iso,
      etiqueta: String(i + 1),
      titulo: f.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }),
      ...sumar(grupos.get(iso) ?? []),
    }
  })
}

/** Las últimas n semanas (lunes a domingo) hasta la fecha dada */
export function porSemana(movs: Transaction[], hasta: Date, n = 12): Barra[] {
  const grupos = agrupar(movs, (t) => aIsoLocal(lunesDe(desdeIso(t.date))))
  const ultimoLunes = lunesDe(hasta)
  return Array.from({ length: n }, (_, i) => {
    const lunes = new Date(ultimoLunes.getFullYear(), ultimoLunes.getMonth(), ultimoLunes.getDate() - 7 * (n - 1 - i))
    const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6)
    const iso = aIsoLocal(lunes)
    const corto = (d: Date) => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '')
    return { clave: iso, etiqueta: corto(lunes), titulo: `Semana del ${corto(lunes)} al ${corto(domingo)}`, ...sumar(grupos.get(iso) ?? []) }
  })
}

/** Los últimos n meses hasta el mes de la fecha dada */
export function porMes(movs: Transaction[], hasta: Date, n = 12): Barra[] {
  const grupos = agrupar(movs, (t) => t.date.slice(0, 7))
  return Array.from({ length: n }, (_, i) => {
    const f = new Date(hasta.getFullYear(), hasta.getMonth() - (n - 1 - i), 1)
    const clave = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`
    const mes = f.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')
    return { clave, etiqueta: mes, titulo: f.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }), ...sumar(grupos.get(clave) ?? []) }
  })
}

/** Un valor por año con datos (y el actual aunque no tenga) */
export function porAnio(movs: Transaction[], actual = new Date().getFullYear()): Barra[] {
  const grupos = agrupar(movs, (t) => t.date.slice(0, 4))
  const anios = new Set([...grupos.keys()].map(Number).concat(actual))
  const min = Math.min(...anios)
  const max = Math.max(...anios)
  return Array.from({ length: max - min + 1 }, (_, i) => {
    const a = String(min + i)
    return { clave: a, etiqueta: a, titulo: `Año ${a}`, ...sumar(grupos.get(a) ?? []) }
  })
}

export const DIAS_SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

/**
 * Gasto medio por día de la semana entre dos fechas (incluidas).
 * La media divide entre cuántos lunes, martes... hay en el periodo, no entre los días con gasto.
 */
export function mediaPorDiaSemana(movs: Transaction[], desde: string, hasta: string): number[] {
  const sumas = new Array(7).fill(0)
  const cuantos = new Array(7).fill(0)
  for (let d = desdeIso(desde); aIsoLocal(d) <= hasta; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    cuantos[(d.getDay() + 6) % 7]++
  }
  for (const t of movs) {
    if (t.type !== 'gasto' || t.date < desde || t.date > hasta) continue
    sumas[(desdeIso(t.date).getDay() + 6) % 7] += t.amount
  }
  return sumas.map((s, i) => (cuantos[i] ? redondear(s / cuantos[i]) : 0))
}

/** Resumen de una serie: total, media, máximo y variación del último periodo respecto al anterior */
export function resumenSerie(barras: Barra[], hastaIndice = barras.length - 1) {
  const validas = barras.slice(0, hastaIndice + 1)
  const total = redondear(validas.reduce((s, b) => s + b.gastos, 0))
  const media = validas.length ? redondear(total / validas.length) : 0
  const max = validas.reduce<Barra | null>((m, b) => (!m || b.gastos > m.gastos ? b : m), null)
  const actual = validas[validas.length - 1]?.gastos ?? 0
  const anterior = validas[validas.length - 2]?.gastos ?? 0
  const variacion = anterior > 0 ? Math.round(((actual - anterior) / anterior) * 100) : null
  return { total, media, max, actual, anterior, variacion }
}
