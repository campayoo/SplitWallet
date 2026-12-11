/**
 * EstadisticasPeriodo — gasto por día, semana, mes o año, y qué días de la semana gastas más.
 */
import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts'
import { TrendingUp, TrendingDown } from 'lucide-react'
import { db } from '../../../db'
import { Importe, Segmentado, TituloSeccion, Progreso } from '../../../components/ui'
import { useAjustes } from '../../../lib/ajustes'
import { aIsoLocal, claveMes } from '../../../lib/fechas'
import { dinero } from '../../../lib/dinero'
import { porDia, porSemana, porMes, porAnio, mediaPorDiaSemana, resumenSerie, DIAS_SEMANA, type Barra } from '../services/statsService'

type Periodo = 'dia' | 'semana' | 'mes' | 'anio'

const TEXTOS: Record<Periodo, { media: string; actual: string; anterior: string }> = {
  dia: { media: 'Media al día', actual: 'Hoy', anterior: 'ayer' },
  semana: { media: 'Media a la semana', actual: 'Esta semana', anterior: 'la anterior' },
  mes: { media: 'Media al mes', actual: 'Este mes', anterior: 'el anterior' },
  anio: { media: 'Media al año', actual: 'Este año', anterior: 'el anterior' },
}

export function EstadisticasPeriodo({ mes }: { mes: Date }) {
  useAjustes()
  const [periodo, setPeriodo] = useState<Periodo>('semana')
  const movimientos = useLiveQuery(() => db.transactions.toArray(), []) ?? []

  const hoy = new Date()
  const esMesActual = claveMes(mes) === claveMes(hoy)
  const finMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0)
  const referencia = esMesActual ? hoy : finMes

  const barras: Barra[] = useMemo(() => {
    if (periodo === 'dia') return porDia(movimientos, mes.getFullYear(), mes.getMonth())
    if (periodo === 'semana') return porSemana(movimientos, referencia, 12)
    if (periodo === 'mes') return porMes(movimientos, mes, 12)
    return porAnio(movimientos, hoy.getFullYear())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movimientos, periodo, mes.getTime()])

  // En la vista por días del mes actual, no contar los días que aún no han llegado
  const hasta = periodo === 'dia' && esMesActual ? hoy.getDate() - 1 : barras.length - 1
  const r = resumenSerie(barras, hasta)
  const t = TEXTOS[periodo]

  const desde = aIsoLocal(new Date(referencia.getFullYear(), referencia.getMonth(), referencia.getDate() - 89))
  const semana = useMemo(() => mediaPorDiaSemana(movimientos, desde, aIsoLocal(referencia)), [movimientos, desde])
  const maxSemana = Math.max(1, ...semana)
  const diaTop = semana.indexOf(Math.max(...semana))

  const estiloTooltip = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, fontSize: 13, color: 'var(--text)' }
  const ambos = periodo === 'mes' || periodo === 'anio'

  return (
    <div className="space-y-7">
      <section className="space-y-4">
        <Segmentado
          etiqueta="Periodo"
          valor={periodo}
          onCambiar={setPeriodo}
          opciones={[
            { valor: 'dia', texto: 'Día' },
            { valor: 'semana', texto: 'Semana' },
            { valor: 'mes', texto: 'Mes' },
            { valor: 'anio', texto: 'Año' },
          ]}
        />

        <div className="grid grid-cols-3 gap-2">
          <div className="card p-3">
            <p className="text-[13.5px]" style={{ color: 'var(--muted)' }}>
              {periodo === 'dia' || !esMesActual ? 'Último' : t.actual}
            </p>
            <Importe valor={r.actual} className="text-[17px] font-extrabold" />
            {r.variacion !== null && (
              <p className="flex items-center gap-1 text-[13.5px] font-semibold mt-0.5" style={{ color: r.variacion > 0 ? 'var(--out)' : 'var(--in)' }}>
                {r.variacion > 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                {r.variacion > 0 ? '+' : ''}
                {r.variacion} % vs {t.anterior}
              </p>
            )}
          </div>
          <div className="card p-3">
            <p className="text-[13.5px]" style={{ color: 'var(--muted)' }}>
              {t.media}
            </p>
            <Importe valor={r.media} className="text-[17px] font-extrabold" />
          </div>
          <div className="card p-3">
            <p className="text-[13.5px]" style={{ color: 'var(--muted)' }}>
              Máximo
            </p>
            <Importe valor={r.max?.gastos ?? 0} className="text-[17px] font-extrabold" />
            {r.max && r.max.gastos > 0 && (
              <p className="text-[13.5px] truncate capitalize" style={{ color: 'var(--muted)' }}>
                {periodo === 'dia' ? `Día ${r.max.etiqueta}` : r.max.etiqueta}
              </p>
            )}
          </div>
        </div>

        <div className="card p-3 pt-5 h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barras} barGap={2} margin={{ left: -12, right: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="etiqueta" tickLine={false} axisLine={false} interval={periodo === 'dia' ? 4 : periodo === 'semana' ? 2 : 0} tick={{ fill: 'var(--muted)', fontSize: 11 }} />
              <YAxis tickLine={false} axisLine={false} width={56} tick={{ fill: 'var(--faint)', fontSize: 11 }} tickFormatter={(v) => dinero(Number(v), { decimales: 0 }).replace(/\s/g, '')} />
              <Tooltip
                formatter={(v, n) => [dinero(Number(v)), n === 'gastos' ? 'Gastos' : 'Ingresos']}
                labelFormatter={(_, p) => (p?.[0]?.payload as Barra | undefined)?.titulo ?? ''}
                contentStyle={estiloTooltip}
                cursor={{ fill: 'var(--surface-2)' }}
              />
              {ambos && <Bar dataKey="ingresos" fill="#14B88A" radius={[5, 5, 0, 0]} maxBarSize={20} isAnimationActive={false} />}
              <Bar dataKey="gastos" radius={[5, 5, 0, 0]} maxBarSize={periodo === 'dia' ? 12 : 22} isAnimationActive={false}>
                {barras.map((b, i) => (
                  <Cell key={b.clave} fill={i === hasta ? '#F2545B' : 'color-mix(in srgb, #F2545B 55%, transparent)'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section>
        <TituloSeccion>Qué días gastas más</TituloSeccion>
        <div className="card p-4 space-y-2.5">
          {DIAS_SEMANA.map((d, i) => (
            <div key={d} className="grid grid-cols-[86px_1fr_70px] items-center gap-3 text-[15px]">
              <span className={i === diaTop && semana[i] > 0 ? 'font-bold' : ''}>{d}</span>
              <Progreso valor={(semana[i] / maxSemana) * 100} color={i === diaTop ? 'var(--out)' : 'var(--muted)'} alto={8} />
              <Importe valor={semana[i]} className="text-right font-semibold" />
            </div>
          ))}
          <p className="text-[14.5px] pt-1" style={{ color: 'var(--muted)' }}>
            Gasto medio de cada día de la semana en los últimos 90 días.
            {semana[diaTop] > 0 && ` Los ${DIAS_SEMANA[diaTop].toLowerCase()} son tu día más caro.`}
          </p>
        </div>
      </section>
    </div>
  )
}
