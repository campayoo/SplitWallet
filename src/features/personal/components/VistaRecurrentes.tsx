/**
 * VistaRecurrentes — nómina, suscripciones, alquiler…
 * Se apuntan solos el día que toca al abrir la app.
 */
import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Repeat } from 'lucide-react'
import { db } from '../../../db'
import { Boton, Importe, Sheet, Campo, Segmentado, Vacio } from '../../../components/ui'
import { avisar, confirmar } from '../../../components/ui/feedback'
import { ChipCategoria } from '../../../components/common/IconoCategoria'
import { fechaRelativa, hoyIso } from '../../../lib/fechas'
import { leerImporte, redondear } from '../../../lib/dinero'
import { costeMensual, eliminarRecurrente, guardarRecurrente, procesarRecurrentes } from '../services/planService'
import type { Frequency, PaymentMethod, RecurringRule, TransactionType } from '../../../types'

const FRECUENCIAS: Record<Frequency, string> = { semanal: 'Cada semana', mensual: 'Cada mes', anual: 'Cada año' }

type Borrador = Partial<RecurringRule> & { importeTexto: string }

export function VistaRecurrentes() {
  const reglas = useLiveQuery(() => db.recurring.orderBy('nextDate').toArray(), []) ?? []
  const categorias = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const [b, setB] = useState<Borrador | null>(null)

  const mensualGastos = useMemo(() => redondear(reglas.filter((r) => r.active && r.type === 'gasto').reduce((s, r) => s + costeMensual(r), 0)), [reglas])
  const mensualIngresos = useMemo(() => redondear(reglas.filter((r) => r.active && r.type === 'ingreso').reduce((s, r) => s + costeMensual(r), 0)), [reglas])

  const nuevo = () =>
    setB({ type: 'gasto', frequency: 'mensual', nextDate: hoyIso(), paymentMethod: 'tarjeta', active: true, note: '', categoryId: 'cat-suscripciones', importeTexto: '' })

  const guardar = async () => {
    if (!b) return
    const amount = leerImporte(b.importeTexto)
    if (!(amount > 0) || !b.categoryId) return
    await guardarRecurrente({
      id: b.id,
      type: b.type as TransactionType,
      amount,
      categoryId: b.categoryId,
      note: b.note?.trim() ?? '',
      paymentMethod: b.paymentMethod as PaymentMethod,
      frequency: b.frequency as Frequency,
      nextDate: b.nextDate ?? hoyIso(),
      active: b.active ?? true,
    })
    setB(null)
    const n = await procesarRecurrentes()
    avisar(n ? `Guardado. Se ha apuntado ${n === 1 ? 'el primer cargo' : `${n} cargos`}` : 'Movimiento recurrente guardado')
  }

  const borrar = async () => {
    if (!b?.id) return
    const ok = await confirmar({ titulo: 'Dejar de repetir', texto: 'Los movimientos ya apuntados se mantienen.', confirmar: 'Borrar regla', peligro: true })
    if (!ok) return
    await eliminarRecurrente(b.id)
    setB(null)
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
            Gastos fijos al mes
          </p>
          <Importe valor={mensualGastos} className="text-2xl font-extrabold" />
        </div>
        <div className="card p-4">
          <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
            Ingresos fijos al mes
          </p>
          <Importe valor={mensualIngresos} tono="in" className="text-2xl font-extrabold" />
        </div>
      </div>

      {reglas.length === 0 ? (
        <Vacio
          icono={<Repeat size={26} />}
          titulo="Nada que se repita todavía"
          texto="Añade la nómina, el alquiler o tus suscripciones y se apuntarán solos cada mes."
          accion={<Boton onClick={nuevo}>Añadir recurrente</Boton>}
        />
      ) : (
        <>
          <div className="card p-1.5">
            {reglas.map((r) => {
              const cat = categorias.find((c) => c.id === r.categoryId)
              return (
                <button
                  key={r.id}
                  onClick={() => setB({ ...r, importeTexto: String(r.amount).replace('.', ',') })}
                  className="w-full flex items-center gap-3 px-2.5 py-3 rounded-xl text-left active:bg-[var(--surface-2)]"
                  style={{ opacity: r.active ? 1 : 0.5 }}
                >
                  <ChipCategoria icono={cat?.icon ?? 'Repeat'} color={cat?.color ?? '#64748B'} tam={40} />
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold truncate">{r.note || cat?.name}</span>
                    <span className="block text-[14.5px]" style={{ color: 'var(--muted)' }}>
                      {r.active ? `${FRECUENCIAS[r.frequency]}, próximo ${fechaRelativa(r.nextDate).toLowerCase()}` : 'En pausa'}
                    </span>
                  </span>
                  <Importe valor={r.type === 'ingreso' ? r.amount : -r.amount} tono={r.type === 'ingreso' ? 'in' : undefined} signo className="font-bold" />
                </button>
              )
            })}
          </div>
          <Boton variante="secundario" bloque onClick={nuevo}>
            <Plus size={18} /> Añadir recurrente
          </Boton>
        </>
      )}

      <Sheet
        abierto={!!b}
        onCerrar={() => setB(null)}
        titulo={b?.id ? 'Editar recurrente' : 'Nuevo recurrente'}
        pie={
          <div className="flex gap-2">
            {b?.id && (
              <Boton variante="peligro" onClick={borrar}>
                Borrar
              </Boton>
            )}
            <Boton bloque onClick={guardar} disabled={!(leerImporte(b?.importeTexto ?? '') > 0)}>
              Guardar
            </Boton>
          </div>
        }
      >
        {b && (
          <div className="space-y-4">
            <Segmentado
              etiqueta="Tipo"
              valor={b.type as TransactionType}
              onCambiar={(t) => setB({ ...b, type: t, categoryId: categorias.find((c) => c.type === t)?.id })}
              opciones={[
                { valor: 'gasto', texto: 'Gasto' },
                { valor: 'ingreso', texto: 'Ingreso' },
              ]}
            />
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Importe">
                <input className="field num !text-xl font-bold" inputMode="decimal" placeholder="0,00" value={b.importeTexto} onChange={(e) => setB({ ...b, importeTexto: e.target.value })} />
              </Campo>
              <Campo etiqueta="Frecuencia">
                <select className="field" value={b.frequency} onChange={(e) => setB({ ...b, frequency: e.target.value as Frequency })}>
                  {Object.entries(FRECUENCIAS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Campo>
            </div>
            <Campo etiqueta="Concepto">
              <input className="field" placeholder="Netflix, alquiler, nómina…" value={b.note} onChange={(e) => setB({ ...b, note: e.target.value })} />
            </Campo>
            <Campo etiqueta="Categoría">
              <select className="field" value={b.categoryId} onChange={(e) => setB({ ...b, categoryId: e.target.value })}>
                {categorias
                  .filter((c) => c.type === b.type)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </Campo>
            <Campo etiqueta="Próximo cargo" ayuda="Si la fecha ya ha pasado, se apuntará al guardar.">
              <input type="date" className="field" value={b.nextDate} onChange={(e) => setB({ ...b, nextDate: e.target.value || hoyIso() })} />
            </Campo>
            {b.id && (
              <label className="card p-3.5 flex items-center gap-3">
                <input type="checkbox" className="w-5 h-5 accent-[#14b88a]" checked={!!b.active} onChange={(e) => setB({ ...b, active: e.target.checked })} />
                <span className="font-semibold">Activo</span>
              </label>
            )}
          </div>
        )}
      </Sheet>
    </div>
  )
}
