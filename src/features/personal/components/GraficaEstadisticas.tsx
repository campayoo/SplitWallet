/**
 * GraficaEstadisticas.tsx
 * Gráficas interactivas con Recharts:
 * 1. Gráfico circular Donut de gastos por categoría con leyenda coloreada
 * 2. Comparativa porcentual y absoluta frente al mes anterior
 * 3. Desglose detallado por categoría con porcentaje de impacto
 */
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { TrendingUp, TrendingDown, Minus, PieChart as PieIcon } from 'lucide-react'
import { formatearMoneda } from '../services/transactionService'
import { IconoCategoria } from '../../../components/common/IconoCategoria'
import type { CategoryExpenseStat } from '../../../types'

interface GraficaEstadisticasProps {
  stats: CategoryExpenseStat[]
  totalGastos: number
  comparacionMesAnterior: { diferencia: number; porcentajeVariacion: number; haAumentado: boolean }
}

export function GraficaEstadisticas({
  stats,
  totalGastos,
  comparacionMesAnterior,
}: GraficaEstadisticasProps) {
  if (stats.length === 0) {
    return (
      <div
        className="rounded-2xl p-6 border text-center space-y-2"
        style={{
          backgroundColor: 'var(--color-bg-card)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="w-10 h-10 rounded-full mx-auto flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400">
          <PieIcon size={20} />
        </div>
        <p className="text-xs font-semibold" style={{ color: 'var(--color-text-primary)' }}>
          Sin gastos registrados este mes
        </p>
        <p className="text-[11px]" style={{ color: 'var(--color-text-tertiary)' }}>
          Añade gastos para visualizar la distribución y comparativas mensuales.
        </p>
      </div>
    )
  }

  // Datos para Recharts PieChart
  const dataGrafica = stats.map((s) => ({
    name: s.categoryName,
    value: s.total,
    color: s.color,
  }))

  return (
    <div
      className="rounded-2xl p-4 border space-y-4"
      style={{
        backgroundColor: 'var(--color-bg-card)',
        borderColor: 'var(--color-border)',
      }}
    >
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-tertiary)' }}>
          Distribución de Gastos
        </h4>

        {/* Comparativa con el mes anterior */}
        <div className="flex items-center gap-1 text-xs font-bold">
          {comparacionMesAnterior.diferencia === 0 ? (
            <span className="flex items-center gap-1 text-slate-400">
              <Minus size={13} /> Igual que el mes anterior
            </span>
          ) : comparacionMesAnterior.haAumentado ? (
            <span className="flex items-center gap-1 text-rose-500">
              <TrendingUp size={14} /> +{comparacionMesAnterior.porcentajeVariacion}% vs mes anterior
            </span>
          ) : (
            <span className="flex items-center gap-1 text-emerald-500">
              <TrendingDown size={14} /> -{comparacionMesAnterior.porcentajeVariacion}% vs mes anterior
            </span>
          )}
        </div>
      </div>

      {/* Gráfico Donut de Recharts */}
      <div className="h-48 w-full relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={dataGrafica}
              cx="50%"
              cy="50%"
              innerRadius={50}
              outerRadius={75}
              paddingAngle={3}
              dataKey="value"
            >
              {dataGrafica.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: any) => [formatearMoneda(Number(value) || 0), 'Total']}
              contentStyle={{
                backgroundColor: 'var(--color-bg-primary)',
                borderColor: 'var(--color-border)',
                borderRadius: '12px',
                fontSize: '12px',
                color: 'var(--color-text-primary)',
              }}
            />
          </PieChart>
        </ResponsiveContainer>

        {/* Texto en el centro del Donut */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[10px] uppercase font-bold text-slate-400">Total</span>
          <span className="text-sm font-black" style={{ color: 'var(--color-text-primary)' }}>
            {formatearMoneda(totalGastos)}
          </span>
        </div>
      </div>

      {/* Desglose por categorías con barra de porcentaje */}
      <div className="space-y-2.5 pt-1">
        {stats.map((s) => (
          <div key={s.categoryId} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${s.color}25` }}
                >
                  <IconoCategoria nombre={s.icon} size={13} color={s.color} />
                </div>
                <span className="font-semibold truncate" style={{ color: 'var(--color-text-primary)' }}>
                  {s.categoryName}
                </span>
              </div>

              <div className="text-right shrink-0">
                <span className="font-bold" style={{ color: 'var(--color-text-primary)' }}>
                  {formatearMoneda(s.total)}
                </span>
                <span className="text-[10px] text-slate-400 ml-1.5 font-medium">
                  ({Math.round(s.percentage)}%)
                </span>
              </div>
            </div>

            <div
              className="w-full h-1.5 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--color-bg-tertiary)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${s.percentage}%`,
                  backgroundColor: s.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
