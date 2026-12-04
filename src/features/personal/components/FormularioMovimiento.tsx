/**
 * FormularioMovimiento — añadir o editar un gasto / ingreso personal.
 * - Importe grande con teclado numérico (inputMode="decimal")
 * - Categorías en rejilla táctil, método de pago, fecha y nota
 * - Opción "Repetir" que crea un movimiento recurrente
 */
import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CreditCard, Banknote, Zap, ArrowRightLeft, Tag, Trash2, Repeat } from 'lucide-react'
import { db } from '../../../db'
import { Sheet, Boton, Segmentado, Campo } from '../../../components/ui'
import { avisar } from '../../../components/ui/feedback'
import { IconoCategoria } from '../../../components/common/IconoCategoria'
import { leerImporte } from '../../../lib/dinero'
import { hoyIso } from '../../../lib/fechas'
import { useAjustes } from '../../../lib/ajustes'
import { crearTransaccion, actualizarTransaccion, eliminarTransaccion } from '../services/transactionService'
import { guardarRecurrente, siguienteFecha } from '../services/planService'
import type { Frequency, PaymentMethod, Transaction, TransactionType } from '../../../types'

const METODOS: { id: PaymentMethod; texto: string; icono: typeof CreditCard }[] = [
  { id: 'tarjeta', texto: 'Tarjeta', icono: CreditCard },
  { id: 'efectivo', texto: 'Efectivo', icono: Banknote },
  { id: 'bizum', texto: 'Bizum', icono: Zap },
  { id: 'transferencia', texto: 'Transferencia', icono: ArrowRightLeft },
  { id: 'otro', texto: 'Otro', icono: Tag },
]

const SIMBOLOS: Record<string, string> = { EUR: '€', USD: '$', GBP: '£', CHF: 'CHF', MXN: '$', JPY: '¥' }

interface Props {
  abierto: boolean
  tipoInicial: TransactionType
  editar?: Transaction
  onCerrar: () => void
}

export function FormularioMovimiento({ abierto, tipoInicial, editar, onCerrar }: Props) {
  const { moneda } = useAjustes()
  const categorias = useLiveQuery(() => db.categories.toArray(), []) ?? []

  const [tipo, setTipo] = useState<TransactionType>(tipoInicial)
  const [importe, setImporte] = useState('')
  const [categoria, setCategoria] = useState('')
  const [metodo, setMetodo] = useState<PaymentMethod>('tarjeta')
  const [fecha, setFecha] = useState(hoyIso())
  const [nota, setNota] = useState('')
  const [repetir, setRepetir] = useState<Frequency | ''>('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Rellenar al abrir
  useEffect(() => {
    if (!abierto) return
    setTipo(editar?.type ?? tipoInicial)
    setImporte(editar ? String(editar.amount).replace('.', ',') : '')
    setCategoria(editar?.categoryId ?? '')
    setMetodo(editar?.paymentMethod ?? 'tarjeta')
    setFecha(editar?.date ?? hoyIso())
    setNota(editar?.note ?? '')
    setRepetir('')
    setError('')
  }, [abierto, editar, tipoInicial])

  const delTipo = useMemo(() => categorias.filter((c) => c.type === tipo), [categorias, tipo])

  // Si la categoría elegida no es del tipo actual, selecciona la primera
  useEffect(() => {
    if (delTipo.length && !delTipo.some((c) => c.id === categoria)) setCategoria(delTipo[0].id)
  }, [delTipo, categoria])

  // Sugerencias: notas que ya has usado en esta categoría
  const sugerencias = useLiveQuery(async () => {
    if (!categoria) return []
    const usados = await db.transactions.where('categoryId').equals(categoria).reverse().sortBy('createdAt')
    return [...new Set(usados.map((t) => t.note).filter((n): n is string => !!n))].slice(0, 5)
  }, [categoria]) ?? []

  const color = tipo === 'gasto' ? 'var(--out)' : 'var(--in)'

  const guardar = async () => {
    const valor = leerImporte(importe)
    if (!(valor > 0)) return setError('Escribe un importe mayor que 0.')
    if (!categoria) return setError('Elige una categoría.')
    setGuardando(true)
    const datos = { amount: valor, type: tipo, categoryId: categoria, paymentMethod: metodo, date: fecha, note: nota.trim() || undefined }
    try {
      if (editar?.id) {
        await actualizarTransaccion(editar.id, datos)
        avisar('Movimiento actualizado')
      } else {
        await crearTransaccion(datos)
        if (repetir) {
          await guardarRecurrente({
            type: tipo,
            amount: valor,
            categoryId: categoria,
            note: nota.trim(),
            paymentMethod: metodo,
            frequency: repetir,
            nextDate: siguienteFecha(fecha, repetir),
            active: true,
          })
        }
        avisar(tipo === 'gasto' ? 'Gasto guardado' : 'Ingreso guardado')
      }
      onCerrar()
    } catch {
      setError('No se ha podido guardar. Inténtalo otra vez.')
    } finally {
      setGuardando(false)
    }
  }

  const borrar = async () => {
    if (!editar?.id) return
    const copia = { ...editar }
    await eliminarTransaccion(editar.id)
    onCerrar()
    avisar('Movimiento eliminado', () => db.transactions.add(copia))
  }

  return (
    <Sheet
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={editar ? 'Editar movimiento' : tipo === 'gasto' ? 'Nuevo gasto' : 'Nuevo ingreso'}
      pie={
        <div className="flex gap-2">
          {editar && (
            <Boton variante="peligro" onClick={borrar} aria-label="Eliminar movimiento" className="px-4">
              <Trash2 size={18} />
            </Boton>
          )}
          <Boton bloque onClick={guardar} disabled={guardando}>
            {editar ? 'Guardar cambios' : tipo === 'gasto' ? 'Guardar gasto' : 'Guardar ingreso'}
          </Boton>
        </div>
      }
    >
      <div className="space-y-5">
        <Segmentado
          etiqueta="Tipo de movimiento"
          valor={tipo}
          onCambiar={setTipo}
          opciones={[
            { valor: 'gasto', texto: 'Gasto' },
            { valor: 'ingreso', texto: 'Ingreso' },
          ]}
        />

        {/* Importe */}
        <label className="flex items-baseline justify-center gap-2 py-2">
          <span className="sr-only">Importe</span>
          <input
            inputMode="decimal"
            autoFocus={!editar}
            placeholder="0,00"
            value={importe}
            onChange={(e) => {
              setImporte(e.target.value)
              setError('')
            }}
            onKeyDown={(e) => e.key === 'Enter' && guardar()}
            className="num w-full max-w-[260px] bg-transparent text-center text-[52px] font-extrabold outline-none placeholder:text-[var(--line)]"
            style={{ color }}
          />
          <span className="num text-3xl font-bold" style={{ color: 'var(--faint)' }}>
            {SIMBOLOS[moneda] ?? moneda}
          </span>
        </label>
        {error && (
          <p role="alert" className="text-center text-sm font-semibold -mt-3" style={{ color: 'var(--out)' }}>
            {error}
          </p>
        )}

        {/* Categorías */}
        <fieldset>
          <legend className="text-sm font-semibold mb-2" style={{ color: 'var(--muted)' }}>
            Categoría
          </legend>
          <div className="grid grid-cols-4 gap-2">
            {delTipo.map((c) => {
              const activa = c.id === categoria
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoria(c.id)}
                  aria-pressed={activa}
                  className="flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 transition active:scale-95"
                  style={{
                    background: activa ? `${c.color}1f` : 'var(--surface)',
                    border: `1.5px solid ${activa ? c.color : 'var(--line)'}`,
                  }}
                >
                  <IconoCategoria nombre={c.icon} size={22} color={c.color} />
                  <span className="text-[11.5px] font-semibold leading-tight text-center line-clamp-2">{c.name}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        <Campo etiqueta="Concepto">
          <input className="field" placeholder={tipo === 'gasto' ? 'Mercadona, gasolina, cena…' : 'Nómina, venta en Wallapop…'} value={nota} onChange={(e) => setNota(e.target.value)} />
        </Campo>
        {sugerencias.length > 0 && !nota && (
          <div className="flex flex-wrap gap-1.5 -mt-3">
            {sugerencias.map((s) => (
              <button key={s} type="button" onClick={() => setNota(s)} className="px-3 min-h-8 rounded-full text-[13px] font-medium" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
                {s}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Fecha">
            <input type="date" className="field" value={fecha} max="2100-12-31" onChange={(e) => setFecha(e.target.value || hoyIso())} />
          </Campo>
          <Campo etiqueta="Pago">
            <select className="field" value={metodo} onChange={(e) => setMetodo(e.target.value as PaymentMethod)}>
              {METODOS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.texto}
                </option>
              ))}
            </select>
          </Campo>
        </div>

        {!editar && (
          <div className="card p-3.5 flex items-center gap-3">
            <Repeat size={20} style={{ color: 'var(--muted)' }} aria-hidden />
            <span className="flex-1 text-[15px] font-semibold">Repetir</span>
            <select className="field !w-auto !py-2" value={repetir} onChange={(e) => setRepetir(e.target.value as Frequency | '')} aria-label="Frecuencia">
              <option value="">Nunca</option>
              <option value="semanal">Cada semana</option>
              <option value="mensual">Cada mes</option>
              <option value="anual">Cada año</option>
            </select>
          </div>
        )}
      </div>
    </Sheet>
  )
}
