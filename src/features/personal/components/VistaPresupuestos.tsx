/**
 * VistaPresupuestos — límite global del mes y límites por categoría,
 * con avisos al 80 % y al pasarse. Incluye la gestión de categorías.
 */
import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Copy, Tags, Target } from 'lucide-react'
import { db } from '../../../db'
import { Boton, Importe, Progreso, Sheet, Campo, TituloSeccion, Vacio } from '../../../components/ui'
import { avisar } from '../../../components/ui/feedback'
import { ChipCategoria } from '../../../components/common/IconoCategoria'
import { claveMes, nombreMes, sumarMeses } from '../../../lib/fechas'
import { dinero, leerImporte } from '../../../lib/dinero'
import { guardarPresupuesto, eliminarPresupuesto, copiarPresupuestos } from '../services/budgetService'
import { GestorCategorias } from './GestorCategorias'
import type { Category } from '../../../types'

function colorEstado(pct: number): string {
  if (pct > 100) return 'var(--out)'
  if (pct >= 80) return 'var(--color-sun)'
  return 'var(--color-mint)'
}

export function VistaPresupuestos({ mes }: { mes: Date }) {
  const clave = claveMes(mes)
  const anterior = claveMes(sumarMeses(mes, -1))
  const categorias = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const presupuestos = useLiveQuery(() => db.budgets.where('monthYear').anyOf(clave, anterior).toArray(), [clave, anterior]) ?? []
  const movimientos = useLiveQuery(() => db.transactions.where('date').startsWith(clave).toArray(), [clave]) ?? []

  type Edicion = { modo: 'global' } | { modo: 'categoria'; categoria: Category } | { modo: 'nueva' }
  const [editando, setEditando] = useState<Edicion | null>(null)
  const [valor, setValor] = useState('')
  const [elegirCat, setElegirCat] = useState('')
  const [gestor, setGestor] = useState(false)

  const delMes = presupuestos.filter((b) => b.monthYear === clave)
  const hayAnterior = presupuestos.some((b) => b.monthYear === anterior)
  const global = delMes.find((b) => !b.categoryId)

  const gastoPorCat = useMemo(() => {
    const m = new Map<string, number>()
    movimientos.filter((t) => t.type === 'gasto').forEach((t) => m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amount))
    return m
  }, [movimientos])
  const totalGasto = [...gastoPorCat.values()].reduce((a, b) => a + b, 0)

  const porCategoria = delMes
    .filter((b) => b.categoryId)
    .map((b) => ({ b, cat: categorias.find((c) => c.id === b.categoryId), gastado: gastoPorCat.get(b.categoryId!) ?? 0 }))
    .filter((x) => x.cat)
    .sort((a, b) => b.gastado / b.b.limitAmount - a.gastado / a.b.limitAmount)

  const sinPresupuesto = categorias.filter((c) => c.type === 'gasto' && !delMes.some((b) => b.categoryId === c.id))
  const sumaCategorias = porCategoria.reduce((s, x) => s + x.b.limitAmount, 0)

  const abrir = (categoria?: Category) => {
    const actual = categoria ? delMes.find((b) => b.categoryId === categoria.id) : global
    setValor(actual ? String(actual.limitAmount).replace('.', ',') : '')
    setEditando(categoria ? { modo: 'categoria', categoria } : { modo: 'global' })
  }

  const nuevaCategoria = editando?.modo === 'nueva'
  const catEditada = editando?.modo === 'categoria' ? editando.categoria : undefined

  const guardar = async () => {
    const n = leerImporte(valor)
    if (!(n > 0)) return
    const catId = nuevaCategoria ? elegirCat : catEditada?.id
    await guardarPresupuesto(clave, n, catId || undefined)
    setEditando(null)
    avisar('Presupuesto guardado')
  }

  const quitar = async () => {
    await eliminarPresupuesto(clave, catEditada?.id)
    setEditando(null)
    avisar('Presupuesto eliminado')
  }

  return (
    <div className="space-y-7">
      {/* Global */}
      <section className="card p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
              Presupuesto de {nombreMes(mes, false).toLowerCase()}
            </p>
            {global ? (
              <p className="text-2xl font-extrabold">
                <Importe valor={totalGasto} /> <span style={{ color: 'var(--faint)' }}>/ {dinero(global.limitAmount, { decimales: 0 })}</span>
              </p>
            ) : (
              <p className="text-xl font-bold">Sin límite fijado</p>
            )}
          </div>
          <Boton variante="secundario" className="min-h-10 text-[15px]" onClick={() => abrir()}>
            {global ? 'Cambiar' : 'Fijar límite'}
          </Boton>
        </div>
        {global && (
          <>
            <Progreso valor={(totalGasto / global.limitAmount) * 100} color={colorEstado((totalGasto / global.limitAmount) * 100)} alto={10} />
            <p className="text-[15px] font-semibold" style={{ color: totalGasto > global.limitAmount ? 'var(--out)' : 'var(--muted)' }}>
              {totalGasto > global.limitAmount ? `Te has pasado ${dinero(totalGasto - global.limitAmount)}` : `Quedan ${dinero(global.limitAmount - totalGasto)} (${Math.round((totalGasto / global.limitAmount) * 100)} % usado)`}
            </p>
          </>
        )}
        {!global && delMes.length === 0 && hayAnterior && (
          <Boton
            variante="secundario"
            bloque
            onClick={async () => {
              const n = await copiarPresupuestos(anterior, clave)
              avisar(n ? `Copiados ${n} presupuestos del mes anterior` : 'No había nada que copiar')
            }}
          >
            <Copy size={18} /> Usar los del mes anterior
          </Boton>
        )}
      </section>

      {/* Por categoría */}
      <section>
        <TituloSeccion
          accion={
            sinPresupuesto.length > 0 && (
              <button
                onClick={() => {
                  setValor('')
                  setElegirCat(sinPresupuesto[0].id)
                  setEditando({ modo: 'nueva' })
                }}
                className="flex items-center gap-1 text-[15px] font-semibold min-h-9"
                style={{ color: 'var(--in)' }}
              >
                <Plus size={17} /> Añadir
              </button>
            )
          }
        >
          Por categoría
        </TituloSeccion>
        {porCategoria.length === 0 ? (
          <Vacio icono={<Target size={26} />} titulo="Pon límites a lo que más se te va" texto="Por ejemplo, 120 € al mes en restaurantes. Te avisaremos al llegar al 80 %." />
        ) : (
          <div className="card p-1.5">
            {porCategoria.map(({ b, cat, gastado }) => {
              const pct = (gastado / b.limitAmount) * 100
              return (
                <button key={b.id} onClick={() => abrir(cat)} className="w-full flex items-center gap-3 px-2.5 py-3 rounded-xl text-left active:bg-[var(--surface-2)]">
                  <ChipCategoria icono={cat!.icon} color={cat!.color} tam={40} />
                  <span className="flex-1 min-w-0 space-y-1.5">
                    <span className="flex justify-between gap-2 text-[15px]">
                      <span className="font-semibold truncate">{cat!.name}</span>
                      <span className="num shrink-0" style={{ color: pct > 100 ? 'var(--out)' : 'var(--muted)' }}>
                        {dinero(gastado, { decimales: 0 })} / {dinero(b.limitAmount, { decimales: 0 })}
                      </span>
                    </span>
                    <Progreso valor={pct} color={colorEstado(pct)} alto={6} />
                  </span>
                </button>
              )
            })}
          </div>
        )}
        {global && sumaCategorias > global.limitAmount && (
          <p className="text-[15px] mt-2 px-1" style={{ color: 'var(--warn)' }}>
            Los límites por categoría suman {dinero(sumaCategorias)}, más que tu presupuesto global.
          </p>
        )}
      </section>

      <Boton variante="secundario" bloque onClick={() => setGestor(true)}>
        <Tags size={18} /> Gestionar categorías
      </Boton>

      {/* Hoja de edición */}
      <Sheet
        abierto={!!editando}
        onCerrar={() => setEditando(null)}
        titulo={nuevaCategoria ? 'Límite por categoría' : catEditada ? catEditada.name : 'Presupuesto del mes'}
        pie={
          <div className="flex gap-2">
            {!nuevaCategoria && (catEditada ? delMes.some((b) => b.categoryId === catEditada.id) : !!global) && (
              <Boton variante="peligro" onClick={quitar}>
                Quitar
              </Boton>
            )}
            <Boton bloque onClick={guardar} disabled={!(leerImporte(valor) > 0)}>
              Guardar
            </Boton>
          </div>
        }
      >
        <div className="space-y-4">
          {nuevaCategoria && (
            <Campo etiqueta="Categoría">
              <select className="field" value={elegirCat} onChange={(e) => setElegirCat(e.target.value)}>
                {sinPresupuesto.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Campo>
          )}
          <Campo etiqueta="Límite mensual" ayuda="Se aplica solo a este mes. Puedes copiarlo al siguiente desde esta pantalla.">
            <input className="field num !text-2xl font-bold" inputMode="decimal" autoFocus placeholder="0" value={valor} onChange={(e) => setValor(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && guardar()} />
          </Campo>
        </div>
      </Sheet>

      <GestorCategorias abierto={gestor} onCerrar={() => setGestor(false)} />
    </div>
  )
}
