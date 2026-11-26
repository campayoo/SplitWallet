/**
 * FormularioTransaccionModal.tsx
 * Modal tipo Bottom Sheet para añadir o editar gastos e ingresos.
 * Diseñado específicamente para uso táctil en móviles:
 * - inputMode="decimal" para invocar el teclado numérico en iOS
 * - Selector visual de categorías por iconos y colores
 * - Selector rápido de métodos de pago
 */
import { useState, useEffect } from 'react'
import { X, Check, CreditCard, Banknote, Zap, ArrowRightLeft, Tag } from 'lucide-react'
import { IconoCategoria } from '../../../components/common/IconoCategoria'
import type { Transaction, Category, TransactionType, PaymentMethod } from '../../../types'

interface FormularioTransaccionModalProps {
  abierto: boolean
  transaccionEditar?: Transaction | null
  categorias: Category[]
  onCerrar: () => void
  onGuardar: (datos: Omit<Transaction, 'id' | 'createdAt'>) => Promise<void>
}

const METODOS_PAGO: { id: PaymentMethod; etiqueta: string; icono: typeof CreditCard }[] = [
  { id: 'tarjeta', etiqueta: 'Tarjeta', icono: CreditCard },
  { id: 'efectivo', etiqueta: 'Efectivo', icono: Banknote },
  { id: 'bizum', etiqueta: 'Bizum', icono: Zap },
  { id: 'transferencia', etiqueta: 'Transf.', icono: ArrowRightLeft },
  { id: 'otro', etiqueta: 'Otro', icono: Tag },
]

export function FormularioTransaccionModal({
  abierto,
  transaccionEditar,
  categorias,
  onCerrar,
  onGuardar,
}: FormularioTransaccionModalProps) {
  const [tipo, setTipo] = useState<TransactionType>('gasto')
  const [importeTexto, setImporteTexto] = useState('')
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('')
  const [metodoPago, setMetodoPago] = useState<PaymentMethod>('tarjeta')
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [nota, setNota] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Filtrar categorías según el tipo seleccionado (gasto vs ingreso)
  const categoriasFiltradas = categorias.filter((c) => c.type === tipo)

  // Rellenar formulario si estamos editando
  useEffect(() => {
    if (transaccionEditar) {
      setTipo(transaccionEditar.type)
      setImporteTexto(transaccionEditar.amount.toString())
      setCategoriaSeleccionada(transaccionEditar.categoryId)
      setMetodoPago(transaccionEditar.paymentMethod)
      setFecha(transaccionEditar.date)
      setNota(transaccionEditar.note || '')
    } else {
      // Valores por defecto al abrir para nuevo
      setTipo('gasto')
      setImporteTexto('')
      setMetodoPago('tarjeta')
      setFecha(new Date().toISOString().split('T')[0])
      setNota('')
      setError(null)
    }
  }, [transaccionEditar, abierto])

  // Ajustar categoría seleccionada por defecto al cambiar el tipo
  useEffect(() => {
    if (!transaccionEditar && categoriasFiltradas.length > 0) {
      setCategoriaSeleccionada(categoriasFiltradas[0].id)
    }
  }, [tipo, categorias])

  if (!abierto) return null

  const manejarEnvio = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    // Reemplaza comas por puntos para soporte de decimales en teclado español
    const importeNumerico = parseFloat(importeTexto.replace(',', '.'))
    if (isNaN(importeNumerico) || importeNumerico <= 0) {
      setError('Introduce un importe válido mayor que 0')
      return
    }

    if (!categoriaSeleccionada) {
      setError('Por favor selecciona una categoría')
      return
    }

    try {
      setCargando(true)
      await onGuardar({
        amount: Math.round(importeNumerico * 100) / 100, // Redondeo a 2 decimales
        type: tipo,
        categoryId: categoriaSeleccionada,
        paymentMethod: metodoPago,
        date: fecha,
        note: nota.trim() || undefined,
      })
      onCerrar()
    } catch (err) {
      console.error(err)
      setError('Error al guardar el movimiento')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      {/* Contenedor del Modal tipo Bottom Sheet en móviles */}
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto p-5 space-y-4 shadow-2xl border-t sm:border animate-in slide-in-from-bottom duration-200"
        style={{
          backgroundColor: 'var(--color-bg-primary)',
          borderColor: 'var(--color-border)',
        }}
      >
        {/* Cabecera del modal */}
        <div className="flex items-center justify-between pb-1 border-b" style={{ borderColor: 'var(--color-border)' }}>
          <h3 className="text-lg font-bold" style={{ color: 'var(--color-text-primary)' }}>
            {transaccionEditar ? 'Editar Movimiento' : 'Nuevo Movimiento'}
          </h3>
          <button
            onClick={onCerrar}
            className="p-1.5 rounded-full transition-colors active:scale-95"
            style={{ backgroundColor: 'var(--color-bg-tertiary)', color: 'var(--color-text-secondary)' }}
            aria-label="Cerrar modal"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={manejarEnvio} className="space-y-4">
          {/* 1. Selector de Tipo: Gasto / Ingreso */}
          <div
            className="grid grid-cols-2 p-1 rounded-2xl border"
            style={{ backgroundColor: 'var(--color-bg-secondary)', borderColor: 'var(--color-border)' }}
          >
            <button
              type="button"
              onClick={() => setTipo('gasto')}
              className={`py-2 text-sm font-bold rounded-xl transition-all ${
                tipo === 'gasto'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Gasto
            </button>
            <button
              type="button"
              onClick={() => setTipo('ingreso')}
              className={`py-2 text-sm font-bold rounded-xl transition-all ${
                tipo === 'ingreso'
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Ingreso
            </button>
          </div>

          {/* 2. Campo de Importe Gigante para móvil */}
          <div className="text-center py-2">
            <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--color-text-tertiary)' }}>
              Importe
            </label>
            <div className="inline-flex items-center justify-center gap-1">
              <span className="text-3xl font-extrabold" style={{ color: tipo === 'gasto' ? '#ef4444' : '#10b981' }}>
                €
              </span>
              <input
                type="text"
                inputMode="decimal"
                autoFocus
                placeholder="0,00"
                value={importeTexto}
                onChange={(e) => setImporteTexto(e.target.value)}
                className="w-48 text-3xl font-black text-center bg-transparent border-b-2 outline-hidden transition-colors"
                style={{
                  color: 'var(--color-text-primary)',
                  borderColor: tipo === 'gasto' ? '#ef4444' : '#10b981',
                }}
              />
            </div>
          </div>

          {/* 3. Selector de Categorías (Grid táctil) */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-secondary)' }}>
              Categoría
            </label>
            <div className="grid grid-cols-3 gap-2 max-h-40 overflow-y-auto p-1">
              {categoriasFiltradas.map((cat) => {
                const seleccionada = categoriaSeleccionada === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoriaSeleccionada(cat.id)}
                    className="flex flex-col items-center gap-1.5 p-2 rounded-2xl border text-center transition-all active:scale-95"
                    style={{
                      backgroundColor: seleccionada ? `${cat.color}15` : 'var(--color-bg-card)',
                      borderColor: seleccionada ? cat.color : 'var(--color-border)',
                      boxShadow: seleccionada ? `0 0 0 1px ${cat.color}` : undefined,
                    }}
                  >
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: `${cat.color}25` }}
                    >
                      <IconoCategoria nombre={cat.icon} size={18} color={cat.color} />
                    </div>
                    <span
                      className="text-[11px] font-medium leading-tight truncate w-full px-1"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      {cat.name}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 4. Selector de Método de Pago */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-secondary)' }}>
              Método de Pago
            </label>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {METODOS_PAGO.map((m) => {
                const activo = metodoPago === m.id
                const IconoM = m.icono
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMetodoPago(m.id)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium whitespace-nowrap transition-all active:scale-95"
                    style={{
                      backgroundColor: activo ? '#6366f1' : 'var(--color-bg-card)',
                      borderColor: activo ? '#6366f1' : 'var(--color-border)',
                      color: activo ? '#ffffff' : 'var(--color-text-secondary)',
                    }}
                  >
                    <IconoM size={14} />
                    {m.etiqueta}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 5. Fecha y Concepto / Nota */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                Fecha
              </label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-hidden"
                style={{
                  backgroundColor: 'var(--color-bg-card)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-primary)',
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                Nota / Concepto
              </label>
              <input
                type="text"
                placeholder="Ej. Cena con amigos, Mercadona..."
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-hidden"
                style={{
                  backgroundColor: 'var(--color-bg-card)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-primary)',
                }}
              />
            </div>
          </div>

          {/* Mensaje de error si falla la validación */}
          {error && (
            <p className="text-xs text-rose-500 font-medium text-center">{error}</p>
          )}

          {/* Botón de Enviar / Guardar */}
          <button
            type="submit"
            disabled={cargando}
            className="w-full py-3.5 rounded-2xl font-bold text-white flex items-center justify-center gap-2 shadow-md transition-all active:scale-98 disabled:opacity-50"
            style={{ backgroundColor: tipo === 'gasto' ? '#ef4444' : '#10b981' }}
          >
            <Check size={18} />
            {cargando ? 'Guardando...' : transaccionEditar ? 'Actualizar Movimiento' : `Guardar ${tipo === 'gasto' ? 'Gasto' : 'Ingreso'}`}
          </button>
        </form>
      </div>
    </div>
  )
}
