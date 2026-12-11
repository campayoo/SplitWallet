/**
 * FilaMovimiento — una línea de la lista de movimientos.
 */
import { Repeat, Users, Paperclip } from 'lucide-react'
import { enDivisa } from '../../../lib/divisas'
import { ChipCategoria } from '../../../components/common/IconoCategoria'
import { Importe } from '../../../components/ui'
import type { Category, Transaction } from '../../../types'

const METODOS: Record<string, string> = {
  tarjeta: 'Tarjeta',
  efectivo: 'Efectivo',
  bizum: 'Bizum',
  transferencia: 'Transferencia',
  otro: 'Otro',
}

export function FilaMovimiento({
  movimiento: t,
  categoria,
  onClick,
  mostrarFecha,
}: {
  movimiento: Transaction
  categoria?: Category
  onClick?: () => void
  mostrarFecha?: string
}) {
  const ingreso = t.type === 'ingreso'
  const titulo = t.note || categoria?.name || 'Movimiento'
  const detalle = [mostrarFecha, t.note ? categoria?.name : METODOS[t.paymentMethod]].filter(Boolean).join(', ')
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-3.5 py-3 text-left transition active:bg-[var(--surface-2)] rounded-2xl">
      <ChipCategoria icono={categoria?.icon ?? 'CircleDot'} color={categoria?.color ?? '#64748B'} />
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1.5 font-semibold text-[15px] truncate">
          <span className="truncate">{titulo}</span>
          {t.recurringId && <Repeat size={13} className="shrink-0" style={{ color: 'var(--faint)' }} aria-label="Recurrente" />}
          {t.groupExpenseId && <Users size={13} className="shrink-0" style={{ color: 'var(--faint)' }} aria-label="De un grupo" />}
          {t.hasReceipt && <Paperclip size={13} className="shrink-0" style={{ color: 'var(--faint)' }} aria-label="Con foto del ticket" />}
        </span>
        <span className="block text-[14.5px] truncate" style={{ color: 'var(--muted)' }}>
          {detalle}
        </span>
      </span>
      <span className="text-right shrink-0">
        <Importe valor={ingreso ? t.amount : -t.amount} tono={ingreso ? 'in' : undefined} signo className="font-bold text-[15px] block" />
        {t.original && (
          <span className="num block text-[13.5px]" style={{ color: 'var(--faint)' }}>
            {enDivisa(t.original.amount, t.original.currency)}
          </span>
        )}
      </span>
    </button>
  )
}
