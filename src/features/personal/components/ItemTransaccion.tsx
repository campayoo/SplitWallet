/**
 * ItemTransaccion.tsx
 * Componente que renderiza una fila de gasto o ingreso individual.
 * Optimizado para interacción táctil en móviles.
 */
import { useState } from 'react'
import { Trash2, Edit3, MoreVertical, CreditCard, Banknote, Zap, ArrowRightLeft, Tag } from 'lucide-react'
import { IconoCategoria } from '../../../components/common/IconoCategoria'
import { formatearMoneda, formatearFechaRelativa } from '../services/transactionService'
import type { Transaction, Category, PaymentMethod } from '../../../types'

interface ItemTransaccionProps {
  transaccion: Transaction
  categoria?: Category
  onEditar: (transaccion: Transaction) => void
  onEliminar: (id: string) => void
}

// Iconos e indicadores para cada método de pago
function renderMetodoPago(metodo: PaymentMethod) {
  switch (metodo) {
    case 'tarjeta':
      return { icono: CreditCard, texto: 'Tarjeta' }
    case 'efectivo':
      return { icono: Banknote, texto: 'Efectivo' }
    case 'bizum':
      return { icono: Zap, texto: 'Bizum' }
    case 'transferencia':
      return { icono: ArrowRightLeft, texto: 'Transf.' }
    default:
      return { icono: Tag, texto: 'Otro' }
  }
}

export function ItemTransaccion({
  transaccion,
  categoria,
  onEditar,
  onEliminar,
}: ItemTransaccionProps) {
  const [mostrarMenu, setMostrarMenu] = useState(false)
  const esIngreso = transaccion.type === 'ingreso'
  const colorCategoria = categoria?.color || '#64748b'
  const nombreIcono = categoria?.icon || 'CircleDollarSign'
  const { icono: IconoMetodo, texto: textoMetodo } = renderMetodoPago(transaccion.paymentMethod)

  return (
    <div
      className="relative rounded-2xl p-3.5 transition-all border shadow-xs"
      style={{
        backgroundColor: 'var(--color-bg-card)',
        borderColor: 'var(--color-border)',
      }}
    >
      <div className="flex items-center gap-3">
        {/* Icono de la Categoría */}
        <div
          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: `${colorCategoria}20`, // 20% opacidad en hex
          }}
        >
          <IconoCategoria nombre={nombreIcono} size={22} color={colorCategoria} />
        </div>

        {/* Información central: concepto, categoría y método */}
        <div className="flex-1 min-w-0">
          <p
            className="text-sm font-semibold truncate"
            style={{ color: 'var(--color-text-primary)' }}
          >
            {transaccion.note || categoria?.name || 'Movimiento'}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            {transaccion.note && categoria && (
              <span className="text-xs truncate" style={{ color: 'var(--color-text-tertiary)' }}>
                {categoria.name}
              </span>
            )}
            <span
              className="inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded-md font-medium"
              style={{
                backgroundColor: 'var(--color-bg-tertiary)',
                color: 'var(--color-text-secondary)',
              }}
            >
              <IconoMetodo size={11} />
              {textoMetodo}
            </span>
            <span className="text-[11px]" style={{ color: 'var(--color-text-tertiary)' }}>
              {formatearFechaRelativa(transaccion.date)}
            </span>
          </div>
        </div>

        {/* Importe y menú de opciones */}
        <div className="text-right shrink-0 flex items-center gap-1">
          <span
            className={`text-sm font-bold ${
              esIngreso ? 'text-emerald-500' : 'text-rose-500'
            }`}
          >
            {esIngreso ? '+' : '-'}
            {formatearMoneda(transaccion.amount)}
          </span>

          <button
            onClick={() => setMostrarMenu(!mostrarMenu)}
            className="p-1 rounded-full text-slate-400 hover:text-slate-600 transition-colors"
            aria-label="Opciones del movimiento"
          >
            <MoreVertical size={16} />
          </button>
        </div>
      </div>

      {/* Menú desplegable contextual para Editar / Eliminar */}
      {mostrarMenu && (
        <div
          className="mt-3 pt-2.5 border-t flex justify-end gap-2 animate-in fade-in duration-150"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <button
            onClick={() => {
              setMostrarMenu(false)
              onEditar(transaccion)
            }}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-medium transition-colors"
            style={{
              backgroundColor: 'var(--color-bg-tertiary)',
              color: 'var(--color-text-primary)',
            }}
          >
            <Edit3 size={14} />
            Editar
          </button>

          <button
            onClick={() => {
              setMostrarMenu(false)
              if (window.confirm('¿Seguro que deseas eliminar este movimiento?')) {
                if (transaccion.id) onEliminar(transaccion.id)
              }
            }}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-medium bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 transition-colors"
          >
            <Trash2 size={14} />
            Eliminar
          </button>
        </div>
      )}
    </div>
  )
}
