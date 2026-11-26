/**
 * BarraPresupuesto.tsx
 * Indicador visual del presupuesto mensual:
 * - Barra de progreso con gradiente y color dinámico (verde -> amarillo al 80% -> rojo si se excede)
 * - Alerta visual clara cuando se supera o está cerca del límite
 * - Modal táctil para configurar o editar el presupuesto del mes
 */
import { useState } from 'react'
import { Target, AlertTriangle, CheckCircle, Edit2, X } from 'lucide-react'
import { formatearMoneda } from '../services/transactionService'
import { guardarPresupuesto } from '../services/budgetService'
import type { MonthlyBudget } from '../../../types'

interface BarraPresupuestoProps {
  presupuesto?: MonthlyBudget
  totalGastos: number
  mesAno: string
}

export function BarraPresupuesto({ presupuesto, totalGastos, mesAno }: BarraPresupuestoProps) {
  const [modalAbierto, setModalAbierto] = useState(false)
  const [nuevoLimite, setNuevoLimite] = useState('')

  const limite = presupuesto?.limitAmount || 0
  const tienePresupuesto = limite > 0
  const porcentaje = tienePresupuesto ? Math.min((totalGastos / limite) * 100, 100) : 0
  const porcentajeReal = tienePresupuesto ? Math.round((totalGastos / limite) * 100) : 0
  const restante = Math.max(limite - totalGastos, 0)
  const excedido = totalGastos > limite && tienePresupuesto

  // Estado del presupuesto: 'normal', 'aviso' (>= 80%), 'excedido' (> 100%)
  const estadoAlerta = !tienePresupuesto
    ? 'sin_definir'
    : excedido
    ? 'excedido'
    : porcentajeReal >= 80
    ? 'aviso'
    : 'ok'

  const colorBarra =
    estadoAlerta === 'excedido'
      ? '#ef4444' // Rojo
      : estadoAlerta === 'aviso'
      ? '#f59e0b' // Ámbar
      : '#10b981' // Verde esmeralda

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault()
    const valor = parseFloat(nuevoLimite.replace(',', '.'))
    if (!isNaN(valor) && valor > 0) {
      await guardarPresupuesto(mesAno, valor)
      setModalAbierto(false)
      setNuevoLimite('')
    }
  }

  return (
    <>
      <div
        className="rounded-2xl p-4 border space-y-3"
        style={{
          backgroundColor: 'var(--color-bg-card)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{
                backgroundColor: estadoAlerta === 'excedido' ? '#ef444420' : '#6366f120',
                color: estadoAlerta === 'excedido' ? '#ef4444' : '#6366f1',
              }}
            >
              <Target size={18} />
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-tertiary)' }}>
                Presupuesto Mensual
              </h4>
              <p className="text-sm font-extrabold" style={{ color: 'var(--color-text-primary)' }}>
                {tienePresupuesto ? `${formatearMoneda(totalGastos)} / ${formatearMoneda(limite)}` : 'Sin presupuesto fijado'}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              setNuevoLimite(limite > 0 ? limite.toString() : '')
              setModalAbierto(true)
            }}
            className="p-1.5 rounded-xl border text-xs font-medium flex items-center gap-1 transition-all active:scale-95"
            style={{
              backgroundColor: 'var(--color-bg-tertiary)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-secondary)',
            }}
          >
            <Edit2 size={13} />
            {tienePresupuesto ? 'Editar' : 'Fijar'}
          </button>
        </div>

        {tienePresupuesto ? (
          <div className="space-y-2">
            {/* Barra de progreso */}
            <div
              className="w-full h-3 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--color-bg-tertiary)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{
                  width: `${porcentaje}%`,
                  backgroundColor: colorBarra,
                }}
              />
            </div>

            {/* Subtítulos informativos y alertas */}
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: 'var(--color-text-secondary)' }}>
                {porcentajeReal}% consumido
              </span>

              {excedido ? (
                <span className="font-bold text-rose-500 flex items-center gap-1">
                  <AlertTriangle size={13} />
                  Excedido en {formatearMoneda(totalGastos - limite)}
                </span>
              ) : (
                <span style={{ color: 'var(--color-text-secondary)' }}>
                  Te quedan <strong className="text-emerald-500 font-bold">{formatearMoneda(restante)}</strong>
                </span>
              )}
            </div>

            {/* Aviso visual adicional si está al >= 80% */}
            {estadoAlerta === 'aviso' && !excedido && (
              <div className="flex items-center gap-1.5 text-xs text-amber-500 bg-amber-500/10 p-2 rounded-xl font-medium">
                <AlertTriangle size={14} className="shrink-0" />
                <span>Atención: Has consumido más del 80% de tu presupuesto.</span>
              </div>
            )}
            {excedido && (
              <div className="flex items-center gap-1.5 text-xs text-rose-500 bg-rose-500/10 p-2 rounded-xl font-medium">
                <AlertTriangle size={14} className="shrink-0" />
                <span>Has superado el límite de gasto mensual previsto.</span>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
            Establece un límite de gasto mensual para mantener tus finanzas bajo control y recibir avisos automáticos.
          </p>
        )}
      </div>

      {/* Modal para configurar presupuesto */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div
            className="w-full max-w-sm rounded-3xl p-5 border space-y-4 shadow-xl"
            style={{
              backgroundColor: 'var(--color-bg-primary)',
              borderColor: 'var(--color-border)',
            }}
          >
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
              <h3 className="text-base font-bold" style={{ color: 'var(--color-text-primary)' }}>
                Presupuesto del Mes
              </h3>
              <button
                onClick={() => setModalAbierto(false)}
                className="p-1 rounded-full text-slate-400"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleGuardar} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                  Límite de gasto mensual (€)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Ej. 600"
                  autoFocus
                  value={nuevoLimite}
                  onChange={(e) => setNuevoLimite(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border text-base font-bold outline-hidden"
                  style={{
                    backgroundColor: 'var(--color-bg-card)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-primary)',
                  }}
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="flex-1 py-2.5 rounded-xl border text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--color-bg-card)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl font-bold text-xs text-white bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center gap-1 shadow-md"
                >
                  <CheckCircle size={15} />
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
