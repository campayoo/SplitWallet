/**
 * Utilidades de fechas en hora LOCAL.
 * (toISOString() usa UTC: entre las 00:00 y la 01:00 en España daría el día anterior)
 */

/** Date -> 'YYYY-MM-DD' en hora local */
export function aIsoLocal(fecha: Date): string {
  const a = fecha.getFullYear()
  const m = String(fecha.getMonth() + 1).padStart(2, '0')
  const d = String(fecha.getDate()).padStart(2, '0')
  return `${a}-${m}-${d}`
}

export function hoyIso(): string {
  return aIsoLocal(new Date())
}

/** 'YYYY-MM-DD' -> Date local a las 00:00 */
export function desdeIso(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, (m || 1) - 1, d || 1)
}

/** Date -> 'YYYY-MM' */
export function claveMes(fecha: Date): string {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`
}

export function sumarMeses(fecha: Date, n: number): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth() + n, 1)
}

/** "diciembre de 2026" -> "Diciembre 2026" */
export function nombreMes(fecha: Date, conAno = true): string {
  const mes = fecha.toLocaleDateString('es-ES', { month: 'long' })
  const capital = mes.charAt(0).toUpperCase() + mes.slice(1)
  return conAno ? `${capital} ${fecha.getFullYear()}` : capital
}

export function nombreMesCorto(fecha: Date): string {
  return fecha.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')
}

/** Hoy / Ayer / "lun 3 nov" */
export function fechaRelativa(iso: string): string {
  const hoy = new Date()
  if (iso === aIsoLocal(hoy)) return 'Hoy'
  const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1)
  if (iso === aIsoLocal(ayer)) return 'Ayer'
  const fecha = desdeIso(iso)
  const opciones: Intl.DateTimeFormatOptions =
    fecha.getFullYear() === hoy.getFullYear()
      ? { weekday: 'short', day: 'numeric', month: 'short' }
      : { day: 'numeric', month: 'short', year: 'numeric' }
  return fecha.toLocaleDateString('es-ES', opciones).replace(/\./g, '')
}

/** Días que quedan para terminar el mes de la fecha dada (incluido hoy) */
export function diasRestantesMes(fecha = new Date()): number {
  const ultimo = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0).getDate()
  return ultimo - fecha.getDate() + 1
}

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((desdeIso(hasta).getTime() - desdeIso(desde).getTime()) / 86_400_000)
}
