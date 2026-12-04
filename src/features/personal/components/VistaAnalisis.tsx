/**
 * VistaAnalisis — en qué se va el dinero
 * - Donut de gastos por categoría + desglose
 * - Comparativa con el mes anterior y media diaria
 * - Evolución de ingresos y gastos de los últimos 6 meses
 * - Reparto por método de pago
 */
import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { TrendingUp, TrendingDown, PieChart as IconoDonut } from 'lucide-react'
import { db } from '../../../db'
import { Importe, TituloSeccion, Vacio, Progreso } from '../../../components/ui'
import { ChipCategoria } from '../../../components/common/IconoCategoria'
import { useAjustes } from '../../../lib/ajustes'
import { claveMes, diasRestantesMes, nombreMesCorto, sumarMeses } from '../../../lib/fechas'
import { dinero, redondear } from '../../../lib/dinero'
import { calcularEstadisticasCategorias, compararConMesAnterior } from '../services/budgetService'
import { calcularResumen } from '../services/transactionService'

const NOMBRES_PAGO: Record<string, string> = { tarjeta: 'Tarjeta', efectivo: 'Efectivo', bizum: 'Bizum', transferencia: 'Transferencia', otro: 'Otro' }

export function VistaAnalisis({ mes }: { mes: Date }) {
  useAjustes() // re-render si cambia la moneda
  const desde = claveMes(sumarMeses(mes, -5))
  const hasta = claveMes(mes)
  const categorias = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const movimientos = useLiveQuery(() => db.transactions.where('date').between(`${desde}-01`, `${hasta}-32`).toArray(), [desde, hasta]) ?? []

  const delMes = useMemo(() => movimientos.filter((t) => t.date.startsWith(hasta)), [movimientos, hasta])
  const mesAnterior = useMemo(() => movimientos.filter((t) => t.date.startsWith(claveMes(sumarMeses(mes, -1)))), [movimientos, mes])
  const { stats, totalGastos } = useMemo(() => calcularEstadisticasCategorias(delMes, categorias), [delMes, categorias])
  const comp = compararConMesAnterior(totalGastos, calcularResumen(mesAnterior).totalExpense)

  // Media diaria del gasto "variable": sin alquiler, facturas, suscripciones ni recurrentes,
  // que se pagan una vez al mes y dispararían la previsión
  const esActual = hasta === claveMes(new Date())
  const diasTranscurridos = esActual ? new Date().getDate() : new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate()
  const FIJAS = new Set(['cat-hogar', 'cat-suscripciones'])
  const variable = delMes.filter((t) => t.type === 'gasto' && !t.recurringId && !FIJAS.has(t.categoryId)).reduce((s, t) => s + t.amount, 0)
  const mediaDiaria = variable / Math.max(1, diasTranscurridos)
  const prevision = esActual && diasTranscurridos >= 5 ? redondear(totalGastos + mediaDiaria * (diasRestantesMes() - 1)) : null

  const evolucion = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const m = sumarMeses(mes, i - 5)
        const r = calcularResumen(movimientos.filter((t) => t.date.startsWith(claveMes(m))))
        return { mes: nombreMesCorto(m), Ingresos: r.totalIncome, Gastos: r.totalExpense }
      }),
    [movimientos, mes],
  )

  const porMetodo = useMemo(() => {
    const mapa = new Map<string, number>()
    delMes.filter((t) => t.type === 'gasto').forEach((t) => mapa.set(t.paymentMethod, (mapa.get(t.paymentMethod) ?? 0) + t.amount))
    return [...mapa].sort((a, b) => b[1] - a[1])
  }, [delMes])

  const mayorGasto = useMemo(() => [...delMes].filter((t) => t.type === 'gasto').sort((a, b) => b.amount - a.amount)[0], [delMes])

  const estiloTooltip = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, fontSize: 13, color: 'var(--text)' }

  return (
    <div className="space-y-7">
      {/* Cifras clave */}
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="text-[13px]" style={{ color: 'var(--muted)' }}>
            Gastado este mes
          </p>
          <Importe valor={totalGastos} className="text-2xl font-extrabold" />
          {comp.diferencia !== 0 && (
            <p className="mt-1 flex items-center gap-1 text-[13px] font-semibold" style={{ color: comp.haAumentado ? 'var(--out)' : 'var(--in)' }}>
              {comp.haAumentado ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
              {comp.porcentajeVariacion.toLocaleString('es-ES')} % {comp.haAumentado ? 'más' : 'menos'} que el mes anterior
            </p>
          )}
        </div>
        <div className="card p-4">
          <p className="text-[13px]" style={{ color: 'var(--muted)' }}>
            Al día, sin gastos fijos
          </p>
          <Importe valor={mediaDiaria} className="text-2xl font-extrabold" />
          {prevision !== null && totalGastos > 0 && (
            <p className="mt-1 text-[13px]" style={{ color: 'var(--muted)' }}>
              A este ritmo acabarás en {dinero(prevision, { decimales: 0 })}
            </p>
          )}
        </div>
      </div>

      {/* Por categoría */}
      <section>
        <TituloSeccion>Gastos por categoría</TituloSeccion>
        {stats.length === 0 ? (
          <Vacio icono={<IconoDonut size={26} />} titulo="Sin gastos este mes" texto="Cuando apuntes gastos verás aquí cómo se reparten." />
        ) : (
          <div className="card p-4 md:grid md:grid-cols-[220px_1fr] md:gap-6 md:items-center">
            <div className="relative h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stats} dataKey="total" nameKey="categoryName" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none" isAnimationActive={false}>
                    {stats.map((s) => (
                      <Cell key={s.categoryId} fill={s.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => dinero(Number(v))} contentStyle={estiloTooltip} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 grid place-items-center pointer-events-none text-center">
                <div>
                  <p className="text-[12px]" style={{ color: 'var(--muted)' }}>
                    Total
                  </p>
                  <Importe valor={totalGastos} className="text-lg font-extrabold" />
                </div>
              </div>
            </div>
            <ul className="mt-3 md:mt-0 space-y-3">
              {stats.map((s) => (
                <li key={s.categoryId} className="flex items-center gap-3">
                  <ChipCategoria icono={s.icon} color={s.color} tam={36} />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex justify-between gap-2 text-[15px]">
                      <span className="font-semibold truncate">{s.categoryName}</span>
                      <span className="shrink-0">
                        <Importe valor={s.total} className="font-bold" />
                        <span className="num text-[13px] ml-1.5" style={{ color: 'var(--faint)' }}>
                          {Math.round(s.percentage)}%
                        </span>
                      </span>
                    </div>
                    <Progreso valor={s.percentage} color={s.color} alto={5} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Evolución */}
      <section>
        <TituloSeccion>Últimos 6 meses</TituloSeccion>
        <div className="card p-3 pt-5 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={evolucion} barGap={3} margin={{ left: -12, right: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="mes" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--faint)', fontSize: 11 }} width={48} tickFormatter={(v) => dinero(Number(v), { decimales: 0 }).replace(/\s/g, '')} />
              <Tooltip formatter={(v) => dinero(Number(v))} contentStyle={estiloTooltip} cursor={{ fill: 'var(--surface-2)' }} />
              <Bar dataKey="Ingresos" fill="#14B88A" radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
              <Bar dataKey="Gastos" fill="#F2545B" radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="flex gap-4 justify-center mt-2 text-[13px]" style={{ color: 'var(--muted)' }}>
          <span className="flex items-center gap-1.5">
            <i className="w-2.5 h-2.5 rounded-full" style={{ background: '#14B88A' }} /> Ingresos
          </span>
          <span className="flex items-center gap-1.5">
            <i className="w-2.5 h-2.5 rounded-full" style={{ background: '#F2545B' }} /> Gastos
          </span>
        </div>
      </section>

      {/* Método de pago y mayor gasto */}
      {porMetodo.length > 0 && (
        <section className="grid gap-3 sm:grid-cols-2">
          <div className="card p-4 space-y-3">
            <h4 className="font-bold">Cómo pagas</h4>
            {porMetodo.map(([m, v]) => (
              <div key={m} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>{NOMBRES_PAGO[m]}</span>
                  <Importe valor={v} className="font-semibold" />
                </div>
                <Progreso valor={(v / totalGastos) * 100} color="var(--muted)" alto={4} />
              </div>
            ))}
          </div>
          {mayorGasto && (
            <div className="card p-4 space-y-1">
              <h4 className="font-bold">Mayor gasto del mes</h4>
              <Importe valor={mayorGasto.amount} className="text-2xl font-extrabold block" />
              <p className="text-sm" style={{ color: 'var(--muted)' }}>
                {mayorGasto.note || categorias.find((c) => c.id === mayorGasto.categoryId)?.name}
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
