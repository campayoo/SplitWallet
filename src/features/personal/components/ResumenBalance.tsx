/**
 * ResumenBalance.tsx
 * Tarjeta superior de finanzas que muestra:
 * - El mes actual seleccionado y navegación entre meses
 * - Balance neto (Ingresos - Gastos)
 * - Tarjetas separadas para Ingresos totales y Gastos totales
 */
import { ArrowUpRight, ArrowDownLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { formatearMoneda } from '../services/transactionService'
import type { FinancialSummary } from '../../../types'

interface ResumenBalanceProps {
  resumen: FinancialSummary
  mesActual: Date
  onCambiarMes: (nuevoMes: Date) => void
}

export function ResumenBalance({ resumen, mesActual, onCambiarMes }: ResumenBalanceProps) {
  const nombreMes = mesActual.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
  const nombreMesCapitalizado = nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)

  const retrocederMes = () => {
    const nuevo = new Date(mesActual)
    nuevo.setMonth(nuevo.getMonth() - 1)
    onCambiarMes(nuevo)
  }

  const avanzarMes = () => {
    const nuevo = new Date(mesActual)
    nuevo.setMonth(nuevo.getMonth() + 1)
    onCambiarMes(nuevo)
  }

  return (
    <div className="space-y-3">
      {/* Selector de Mes */}
      <div className="flex items-center justify-between px-1">
        <button
          onClick={retrocederMes}
          className="p-2 rounded-full transition-colors active:scale-95"
          style={{ backgroundColor: 'var(--color-bg-tertiary)', color: 'var(--color-text-secondary)' }}
          aria-label="Mes anterior"
        >
          <ChevronLeft size={18} />
        </button>

        <h3 className="text-sm font-semibold tracking-wide" style={{ color: 'var(--color-text-primary)' }}>
          {nombreMesCapitalizado}
        </h3>

        <button
          onClick={avanzarMes}
          className="p-2 rounded-full transition-colors active:scale-95"
          style={{ backgroundColor: 'var(--color-bg-tertiary)', color: 'var(--color-text-secondary)' }}
          aria-label="Mes siguiente"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Tarjeta Principal de Balance */}
      <div
        className="rounded-3xl p-5 shadow-sm space-y-4 border"
        style={{
          background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
          borderColor: 'rgba(255, 255, 255, 0.1)',
          color: '#ffffff',
        }}
      >
        <div>
          <span className="text-xs font-medium uppercase tracking-wider text-indigo-200">
            Balance del Mes
          </span>
          <div className="text-3xl font-extrabold tracking-tight mt-1">
            {formatearMoneda(resumen.balance)}
          </div>
        </div>

        {/* Subtotales: Ingresos y Gastos */}
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-indigo-400/30">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
              <ArrowUpRight size={18} className="text-emerald-300" />
            </div>
            <div>
              <span className="text-[11px] text-indigo-200 block">Ingresos</span>
              <span className="text-sm font-bold text-emerald-300">
                +{formatearMoneda(resumen.totalIncome)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-rose-500/20 flex items-center justify-center shrink-0">
              <ArrowDownLeft size={18} className="text-rose-300" />
            </div>
            <div>
              <span className="text-[11px] text-indigo-200 block">Gastos</span>
              <span className="text-sm font-bold text-rose-300">
                -{formatearMoneda(resumen.totalExpense)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
