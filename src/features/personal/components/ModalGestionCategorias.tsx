/**
 * ModalGestionCategorias.tsx
 * Modal para ver, crear y editar categorías personalizadas con selector de color e iconos.
 */
import { useState } from 'react'
import { X, Plus, Trash2, Check } from 'lucide-react'
import { IconoCategoria } from '../../../components/common/IconoCategoria'
import { crearCategoria, eliminarCategoria } from '../services/categoryService'
import type { Category, TransactionType } from '../../../types'

interface ModalGestionCategoriasProps {
  abierto: boolean
  categorias: Category[]
  onCerrar: () => void
}

const ICONOS_DISPONIBLES = [
  'Utensils',
  'ShoppingCart',
  'Car',
  'Sparkles',
  'Home',
  'HeartPulse',
  'Tv',
  'ShoppingBag',
  'CircleDot',
  'Briefcase',
  'Zap',
  'Tag',
  'Gift',
  'PiggyBank',
]

const COLORES_DISPONIBLES = [
  '#f97316', // Naranja
  '#16a34a', // Verde
  '#3b82f6', // Azul
  '#a855f7', // Violeta
  '#6366f1', // Indigo
  '#ef4444', // Rojo
  '#06b6d4', // Cian
  '#ec4899', // Rosa
  '#f59e0b', // Ámbar
  '#64748b', // Pizarra
]

export function ModalGestionCategorias({ abierto, categorias, onCerrar }: ModalGestionCategoriasProps) {
  const [modoCrear, setModoCrear] = useState(false)
  const [nombre, setNombre] = useState('')
  const [tipo, setTipo] = useState<TransactionType>('gasto')
  const [icono, setIcono] = useState('Sparkles')
  const [color, setColor] = useState('#6366f1')
  const [error, setError] = useState<string | null>(null)

  if (!abierto) return null

  const handleCrear = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nombre.trim()) {
      setError('Escribe un nombre para la categoría')
      return
    }

    try {
      await crearCategoria({
        name: nombre.trim(),
        type: tipo,
        icon: icono,
        color: color,
      })
      setModoCrear(false)
      setNombre('')
      setError(null)
    } catch (err: any) {
      setError(err.message || 'Error al crear la categoría')
    }
  }

  const handleEliminar = async (id: string) => {
    try {
      await eliminarCategoria(id)
    } catch (err: any) {
      alert(err.message || 'No se pudo eliminar la categoría')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl max-h-[88vh] overflow-y-auto p-5 border shadow-2xl space-y-4"
        style={{
          backgroundColor: 'var(--color-bg-primary)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--color-border)' }}>
          <h3 className="text-base font-bold" style={{ color: 'var(--color-text-primary)' }}>
            Categorías
          </h3>
          <button
            onClick={onCerrar}
            className="p-1.5 rounded-full"
            style={{ backgroundColor: 'var(--color-bg-tertiary)', color: 'var(--color-text-secondary)' }}
          >
            <X size={18} />
          </button>
        </div>

        {!modoCrear ? (
          <div className="space-y-3">
            <button
              onClick={() => setModoCrear(true)}
              className="w-full py-2.5 px-4 rounded-xl font-bold text-xs text-white bg-indigo-600 flex items-center justify-center gap-1.5 shadow-sm active:scale-98 transition-all"
            >
              <Plus size={16} />
              Nueva Categoría
            </button>

            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {categorias.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between p-2.5 rounded-xl border text-xs"
                  style={{
                    backgroundColor: 'var(--color-bg-card)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: `${cat.color}25` }}
                    >
                      <IconoCategoria nombre={cat.icon} size={16} color={cat.color} />
                    </div>
                    <div>
                      <span className="font-semibold block" style={{ color: 'var(--color-text-primary)' }}>
                        {cat.name}
                      </span>
                      <span className="text-[10px] uppercase font-bold text-slate-400">
                        {cat.type}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleEliminar(cat.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg transition-colors"
                    title="Eliminar categoría"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={handleCrear} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                Tipo
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTipo('gasto')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    tipo === 'gasto' ? 'bg-rose-500 text-white border-rose-500' : ''
                  }`}
                  style={tipo !== 'gasto' ? { borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' } : undefined}
                >
                  Gasto
                </button>
                <button
                  type="button"
                  onClick={() => setTipo('ingreso')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    tipo === 'ingreso' ? 'bg-emerald-500 text-white border-emerald-500' : ''
                  }`}
                  style={tipo !== 'ingreso' ? { borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' } : undefined}
                >
                  Ingreso
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                Nombre
              </label>
              <input
                type="text"
                placeholder="Ej. Gimnasio, Mascotas..."
                autoFocus
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-sm outline-hidden"
                style={{
                  backgroundColor: 'var(--color-bg-card)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-primary)',
                }}
              />
            </div>

            {/* Selector de Iconos */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                Icono
              </label>
              <div className="grid grid-cols-7 gap-2 max-h-28 overflow-y-auto p-1">
                {ICONOS_DISPONIBLES.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcono(ic)}
                    className="p-2 rounded-xl border flex items-center justify-center transition-all"
                    style={{
                      backgroundColor: icono === ic ? `${color}25` : 'var(--color-bg-card)',
                      borderColor: icono === ic ? color : 'var(--color-border)',
                    }}
                  >
                    <IconoCategoria nombre={ic} size={16} color={icono === ic ? color : undefined} />
                  </button>
                ))}
              </div>
            </div>

            {/* Selector de Colores */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                Color
              </label>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {COLORES_DISPONIBLES.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setColor(col)}
                    className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center transition-transform"
                    style={{
                      backgroundColor: col,
                      transform: color === col ? 'scale(1.2)' : 'scale(1)',
                      boxShadow: color === col ? '0 0 0 2px white, 0 0 0 4px ' + col : undefined,
                    }}
                  >
                    {color === col && <Check size={14} className="text-white" />}
                  </button>
                ))}
              </div>
            </div>

            {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setModoCrear(false)}
                className="flex-1 py-2.5 rounded-xl border text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--color-bg-card)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                Volver
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl font-bold text-xs text-white bg-indigo-600 flex items-center justify-center gap-1 shadow-md"
              >
                Crear Categoría
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
