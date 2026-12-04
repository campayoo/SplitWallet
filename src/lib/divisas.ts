/**
 * Divisas para gastos de viaje.
 * El tipo de cambio se pide al Banco Central Europeo (api.frankfurter.dev, gratis y sin clave).
 * Sin conexión se usa el último cambio guardado o el que escriba el usuario.
 */
import { obtenerAjustes } from './ajustes'

export const DIVISAS: { codigo: string; nombre: string; simbolo: string }[] = [
  { codigo: 'EUR', nombre: 'Euro', simbolo: '€' },
  { codigo: 'USD', nombre: 'Dólar estadounidense', simbolo: '$' },
  { codigo: 'GBP', nombre: 'Libra esterlina', simbolo: '£' },
  { codigo: 'CHF', nombre: 'Franco suizo', simbolo: 'CHF' },
  { codigo: 'MXN', nombre: 'Peso mexicano', simbolo: '$' },
  { codigo: 'JPY', nombre: 'Yen japonés', simbolo: '¥' },
  { codigo: 'CAD', nombre: 'Dólar canadiense', simbolo: '$' },
  { codigo: 'AUD', nombre: 'Dólar australiano', simbolo: '$' },
  { codigo: 'SEK', nombre: 'Corona sueca', simbolo: 'kr' },
  { codigo: 'NOK', nombre: 'Corona noruega', simbolo: 'kr' },
  { codigo: 'DKK', nombre: 'Corona danesa', simbolo: 'kr' },
  { codigo: 'PLN', nombre: 'Zloty polaco', simbolo: 'zł' },
  { codigo: 'CZK', nombre: 'Corona checa', simbolo: 'Kč' },
  { codigo: 'HUF', nombre: 'Forinto húngaro', simbolo: 'Ft' },
  { codigo: 'TRY', nombre: 'Lira turca', simbolo: '₺' },
  { codigo: 'BRL', nombre: 'Real brasileño', simbolo: 'R$' },
  { codigo: 'CNY', nombre: 'Yuan chino', simbolo: '¥' },
  { codigo: 'THB', nombre: 'Baht tailandés', simbolo: '฿' },
]

export function simbolo(codigo: string): string {
  return DIVISAS.find((d) => d.codigo === codigo)?.simbolo ?? codigo
}

/** Formatea en una divisa concreta (no la principal) */
export function enDivisa(cantidad: number, codigo: string): string {
  try {
    return new Intl.NumberFormat('es-ES', { style: 'currency', currency: codigo, currencyDisplay: 'narrowSymbol' }).format(cantidad)
  } catch {
    return `${cantidad.toFixed(2)} ${codigo}`
  }
}

const CLAVE_CAMBIOS = 'splitwallet:cambios'
const CLAVE_ULTIMA = 'splitwallet:ultima-divisa'

interface CambioGuardado {
  tasa: number
  fecha: string // fecha del dato (BCE) o 'manual'
}

function leerCambios(): Record<string, CambioGuardado> {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_CAMBIOS) ?? '{}')
  } catch {
    return {}
  }
}

function guardarCambio(par: string, c: CambioGuardado) {
  try {
    localStorage.setItem(CLAVE_CAMBIOS, JSON.stringify({ ...leerCambios(), [par]: c }))
  } catch {
    // sin espacio: no pasa nada
  }
}

/** Último cambio conocido de "desde" a la moneda principal */
export function cambioGuardado(desde: string): CambioGuardado | null {
  return leerCambios()[`${desde}-${obtenerAjustes().moneda}`] ?? null
}

export function recordarCambioManual(desde: string, tasa: number) {
  guardarCambio(`${desde}-${obtenerAjustes().moneda}`, { tasa, fecha: 'manual' })
}

/** Pide el cambio al BCE. Devuelve null si no hay conexión o la divisa no está. */
export async function pedirCambio(desde: string): Promise<CambioGuardado | null> {
  const hacia = obtenerAjustes().moneda
  if (desde === hacia) return { tasa: 1, fecha: '' }
  const control = new AbortController()
  const temporizador = setTimeout(() => control.abort(), 5000)
  try {
    const r = await fetch(`https://api.frankfurter.dev/v1/latest?base=${desde}&symbols=${hacia}`, { signal: control.signal })
    if (!r.ok) return null
    const datos = (await r.json()) as { date: string; rates: Record<string, number> }
    const tasa = datos.rates?.[hacia]
    if (!tasa) return null
    const c = { tasa, fecha: datos.date }
    guardarCambio(`${desde}-${hacia}`, c)
    return c
  } catch {
    return null
  } finally {
    clearTimeout(temporizador)
  }
}

export function ultimaDivisa(): string | null {
  try {
    return localStorage.getItem(CLAVE_ULTIMA)
  } catch {
    return null
  }
}

export function recordarDivisa(codigo: string) {
  try {
    if (codigo === obtenerAjustes().moneda) localStorage.removeItem(CLAVE_ULTIMA)
    else localStorage.setItem(CLAVE_ULTIMA, codigo)
  } catch {
    // nada
  }
}
