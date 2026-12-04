/**
 * Formateo y redondeo de importes.
 */
import { obtenerAjustes } from './ajustes'

const cache = new Map<string, Intl.NumberFormat>()

function formateador(moneda: string, decimales: number): Intl.NumberFormat {
  const clave = `${moneda}-${decimales}`
  let f = cache.get(clave)
  if (!f) {
    f = new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency: moneda,
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
    })
    cache.set(clave, f)
  }
  return f
}

/** 1250.5 -> "1250,50 €" (con la moneda elegida en Ajustes) */
export function dinero(cantidad: number, opciones: { decimales?: number; signo?: boolean } = {}): string {
  const { decimales = 2, signo = false } = opciones
  const texto = formateador(obtenerAjustes().moneda, decimales).format(Math.abs(cantidad) < 0.005 ? 0 : cantidad)
  if (signo && cantidad > 0.004) return `+${texto}`
  return texto
}

/** Redondea a céntimos evitando errores de coma flotante */
export function redondear(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

/** "12,5" o "12.50" -> 12.5 (NaN si no es válido) */
export function leerImporte(texto: string): number {
  const limpio = texto.trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  if (!/^\d*\.?\d*$/.test(limpio) || limpio === '' || limpio === '.') return NaN
  return redondear(parseFloat(limpio))
}

/** Tipo de cambio: "1,1612" o "1.1612" -> 1.1612 (aquí el punto siempre es decimal) */
export function leerTasa(texto: string): number {
  const n = parseFloat(texto.trim().replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : NaN
}
