/**
 * RitmoGasto — gráfico pequeño dentro del ticket del mes.
 * Área: lo que llevas gastado día a día (acumulado).
 * Línea discontinua: el ritmo para acabar justo en el presupuesto.
 * Si la curva va por encima de la línea, vas más rápido de la cuenta.
 */
import { useMemo } from 'react'
import type { Transaction } from '../../types'

const AN = 300
const AL = 64

export function RitmoGasto({ movimientos, limite, fecha = new Date(), claro }: { movimientos: Transaction[]; limite: number; fecha?: Date; claro?: boolean }) {
  const dias = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0).getDate()
  const hoy = fecha.getDate()

  const { puntos, ultimo, maximo, porEncima } = useMemo(() => {
    const porDia = new Array(dias + 1).fill(0)
    for (const t of movimientos) if (t.type === 'gasto') porDia[Number(t.date.slice(8, 10))] += t.amount
    const acumulado: number[] = []
    let suma = 0
    for (let d = 1; d <= hoy; d++) {
      suma += porDia[d]
      acumulado.push(suma)
    }
    const max = Math.max(limite || 0, suma, 1) * 1.08
    const x = (d: number) => ((d - 1) / Math.max(1, dias - 1)) * AN
    const y = (v: number) => AL - (v / max) * AL
    const pts = acumulado.map((v, i) => [x(i + 1), y(v)] as const)
    return { puntos: pts, ultimo: pts[pts.length - 1] ?? [0, AL], maximo: max, porEncima: limite > 0 && suma > (limite * hoy) / dias }
  }, [movimientos, limite, dias, hoy])

  const linea = puntos.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${linea} L${ultimo[0].toFixed(1)},${AL} L0,${AL} Z`
  const color = porEncima ? '#F5B82E' : claro ? '#0b9a6e' : '#5ff0c0'
  const guia = claro ? 'var(--faint)' : 'rgba(255,255,255,.35)'
  const techo = claro ? 'var(--line)' : 'rgba(255,255,255,.18)'

  return (
    <svg viewBox={`0 0 ${AN} ${AL}`} preserveAspectRatio="none" className="w-full h-14 overflow-visible" role="img" aria-label={porEncima ? 'Vas gastando más rápido de lo previsto' : 'Vas a buen ritmo'}>
      <defs>
        <linearGradient id={claro ? "ritmo-area-c" : "ritmo-area"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity={claro ? 0.22 : 0.35} />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {limite > 0 && (
        <>
          <line x1="0" y1={AL - (limite / maximo) * AL} x2={AN} y2={AL - (limite / maximo) * AL} stroke={techo} strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <line x1="0" y1={AL} x2={AN} y2={AL - (limite / maximo) * AL} stroke={guia} strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        </>
      )}
      {puntos.length > 0 && (
        <>
          <path d={area} fill={claro ? "url(#ritmo-area-c)" : "url(#ritmo-area)"} />
          <path d={linea} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </>
      )}
    </svg>
  )
}
