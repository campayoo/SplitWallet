/**
 * GestorCategorias — crear, editar y borrar categorías (icono + color).
 * Al borrar una categoría con movimientos, se pasan a "Otros".
 */
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Plus } from 'lucide-react'
import { db } from '../../../db'
import { Sheet, Boton, Campo, Segmentado } from '../../../components/ui'
import { avisar, confirmar } from '../../../components/ui/feedback'
import { ChipCategoria, ICONOS_DISPONIBLES, IconoCategoria } from '../../../components/common/IconoCategoria'
import { crearCategoria, actualizarCategoria } from '../services/categoryService'
import type { Category, TransactionType } from '../../../types'

const COLORES = ['#F97316', '#16A34A', '#3B82F6', '#A855F7', '#6366F1', '#EF4444', '#06B6D4', '#EC4899', '#84CC16', '#0EA5E9', '#14B8A6', '#F59E0B', '#64748B', '#8B5CF6']

export function GestorCategorias({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const categorias = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const [tipo, setTipo] = useState<TransactionType>('gasto')
  const [edicion, setEdicion] = useState<Partial<Category> | null>(null)

  const guardar = async () => {
    if (!edicion?.name?.trim()) return
    if (edicion.id) {
      await actualizarCategoria(edicion.id, { name: edicion.name.trim(), icon: edicion.icon, color: edicion.color })
    } else {
      await crearCategoria({ name: edicion.name, icon: edicion.icon ?? 'Tag', color: edicion.color ?? COLORES[0], type: tipo })
    }
    avisar('Categoría guardada')
    setEdicion(null)
  }

  const borrar = async () => {
    if (!edicion?.id) return
    const usos = await db.transactions.where('categoryId').equals(edicion.id).count()
    const destino = tipo === 'gasto' ? 'cat-otros-gastos' : 'cat-otros-ingresos'
    if (edicion.id === destino) return avisar('Esta categoría no se puede borrar')
    const ok = await confirmar({
      titulo: `Borrar «${edicion.name}»`,
      texto: usos ? `Tiene ${usos} movimientos. Se moverán a «Otros».` : 'No tiene movimientos.',
      confirmar: 'Borrar',
      peligro: true,
    })
    if (!ok) return
    await db.transaction('rw', db.transactions, db.categories, db.budgets, db.recurring, async () => {
      await db.transactions.where('categoryId').equals(edicion.id!).modify({ categoryId: destino })
      await db.recurring.filter((r) => r.categoryId === edicion.id).modify({ categoryId: destino })
      await db.budgets.where('categoryId').equals(edicion.id!).delete()
      await db.categories.delete(edicion.id!)
    })
    avisar('Categoría borrada')
    setEdicion(null)
  }

  return (
    <Sheet
      abierto={abierto}
      onCerrar={() => {
        setEdicion(null)
        onCerrar()
      }}
      titulo={edicion ? (edicion.id ? 'Editar categoría' : 'Nueva categoría') : 'Categorías'}
      pie={
        edicion ? (
          <div className="flex gap-2">
            {edicion.id && (
              <Boton variante="peligro" onClick={borrar}>
                Borrar
              </Boton>
            )}
            <Boton bloque onClick={guardar} disabled={!edicion.name?.trim()}>
              Guardar
            </Boton>
          </div>
        ) : (
          <Boton bloque onClick={() => setEdicion({ icon: 'Tag', color: COLORES[0], name: '' })}>
            <Plus size={18} /> Nueva categoría
          </Boton>
        )
      }
    >
      {!edicion ? (
        <div className="space-y-4">
          <Segmentado
            etiqueta="Tipo"
            valor={tipo}
            onCambiar={setTipo}
            opciones={[
              { valor: 'gasto', texto: 'De gasto' },
              { valor: 'ingreso', texto: 'De ingreso' },
            ]}
          />
          <div className="card p-1.5">
            {categorias
              .filter((c) => c.type === tipo)
              .map((c) => (
                <button key={c.id} onClick={() => setEdicion(c)} className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-left active:bg-[var(--surface-2)]">
                  <ChipCategoria icono={c.icon} color={c.color} tam={38} />
                  <span className="flex-1 font-semibold">{c.name}</span>
                </button>
              ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <button onClick={() => setEdicion(null)} className="flex items-center gap-1 text-[15px] font-semibold -mt-1" style={{ color: 'var(--muted)' }}>
            <ChevronLeft size={18} /> Volver a la lista
          </button>
          <div className="flex items-center gap-3">
            <ChipCategoria icono={edicion.icon ?? 'Tag'} color={edicion.color ?? COLORES[0]} tam={56} />
            <div className="flex-1">
              <Campo etiqueta="Nombre">
                <input className="field" autoFocus value={edicion.name ?? ''} onChange={(e) => setEdicion({ ...edicion, name: e.target.value })} placeholder="Ej. Mascotas" />
              </Campo>
            </div>
          </div>
          <fieldset>
            <legend className="text-[15px] font-semibold mb-2" style={{ color: 'var(--muted)' }}>
              Color
            </legend>
            <div className="flex flex-wrap gap-2">
              {COLORES.map((c) => (
                <button
                  key={c}
                  aria-label={`Color ${c}`}
                  aria-pressed={edicion.color === c}
                  onClick={() => setEdicion({ ...edicion, color: c })}
                  className="w-9 h-9 rounded-full"
                  style={{ background: c, boxShadow: edicion.color === c ? `0 0 0 3px var(--bg), 0 0 0 5px ${c}` : undefined }}
                />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-[15px] font-semibold mb-2" style={{ color: 'var(--muted)' }}>
              Icono
            </legend>
            <div className="grid grid-cols-7 gap-1.5">
              {Object.keys(ICONOS_DISPONIBLES).map((nombre) => (
                <button
                  key={nombre}
                  aria-label={nombre}
                  aria-pressed={edicion.icon === nombre}
                  onClick={() => setEdicion({ ...edicion, icon: nombre })}
                  className="grid place-items-center aspect-square rounded-xl"
                  style={{ background: edicion.icon === nombre ? `${edicion.color}26` : 'var(--surface)', border: `1.5px solid ${edicion.icon === nombre ? edicion.color : 'var(--line)'}` }}
                >
                  <IconoCategoria nombre={nombre} size={20} color={edicion.icon === nombre ? edicion.color : 'var(--muted)'} />
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}
    </Sheet>
  )
}
