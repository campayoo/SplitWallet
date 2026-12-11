/**
 * FormularioMovimiento — añadir o editar un gasto / ingreso personal.
 * - Importe grande con teclado numérico (inputMode="decimal")
 * - Categorías en rejilla táctil, método de pago, fecha y nota
 * - Opción "Repetir" que crea un movimiento recurrente
 */
import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CreditCard, Banknote, Zap, ArrowRightLeft, Tag, Trash2, Repeat, Copy, Users, Undo2, Globe } from 'lucide-react'
import { db } from '../../../db'
import { Sheet, Boton, Segmentado, Campo, ChipEditando, Importe } from '../../../components/ui'
import { avisar } from '../../../components/ui/feedback'
import { IconoCategoria, ChipCategoria } from '../../../components/common/IconoCategoria'
import { leerImporte, leerTasa, redondear } from '../../../lib/dinero'
import { simbolo, ultimaDivisa, recordarDivisa, enDivisa } from '../../../lib/divisas'
import { SelectorDivisa } from '../../../components/ui/SelectorDivisa'
import { FotoTicket, type EstadoFoto } from '../../../components/ui/FotoTicket'
import { guardarAdjunto, borrarAdjunto, obtenerAdjunto } from '../../../lib/adjuntos'
import { fechaRelativa, hoyIso } from '../../../lib/fechas'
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


interface Props {
  abierto: boolean
  tipoInicial: TransactionType
  editar?: Transaction
  fechaInicial?: string
  onCerrar: () => void
}

export function FormularioMovimiento({ abierto, tipoInicial, editar, fechaInicial, onCerrar }: Props) {
  const { moneda } = useAjustes()
  const categorias = useLiveQuery(() => db.categories.toArray(), []) ?? []

  const [tipo, setTipo] = useState<TransactionType>(tipoInicial)
  const [importe, setImporte] = useState('')
  const [categoria, setCategoria] = useState('')
  const [metodo, setMetodo] = useState<PaymentMethod>('tarjeta')
  const [fecha, setFecha] = useState(hoyIso())
  const [nota, setNota] = useState('')
  const [repetir, setRepetir] = useState<Frequency | ''>('')
  const [divisa, setDivisa] = useState(moneda)
  const [tasa, setTasa] = useState('1')
  const [verDivisa, setVerDivisa] = useState(false)
  const [foto, setFoto] = useState<EstadoFoto>({ tipo: 'sin-cambios' })
  const fotoActual = useLiveQuery(async () => (editar?.id && editar.hasReceipt ? obtenerAdjunto(editar.id) : undefined), [editar?.id, editar?.hasReceipt])
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Rellenar al abrir
  useEffect(() => {
    if (!abierto) return
    setTipo(editar?.type ?? tipoInicial)
    setImporte(editar ? String(editar.amount).replace('.', ',') : '')
    setCategoria(editar?.categoryId ?? '')
    setMetodo(editar?.paymentMethod ?? 'tarjeta')
    setFecha(editar?.date ?? fechaInicial ?? hoyIso())
    setNota(editar?.note ?? '')
    setRepetir('')
    setFoto({ tipo: 'sin-cambios' })
    setDivisa(editar?.original?.currency ?? moneda)
    setTasa(editar?.original ? String(editar.original.rate).replace('.', ',') : '1')
    setVerDivisa(!!editar?.original || !!ultimaDivisa())
    if (!editar && ultimaDivisa()) setDivisa(ultimaDivisa()!)
    if (editar?.original) setImporte(String(editar.original.amount).replace('.', ','))
    setError('')
  }, [abierto, editar, tipoInicial, fechaInicial])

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
  const catOriginal = editar ? categorias.find((c) => c.id === editar.categoryId) : undefined

  // ¿Ha cambiado algo respecto al original?
  const cambios = editar
    ? [
        leerImporte(importe) !== (editar.original?.amount ?? editar.amount) && 'importe',
        divisa !== (editar.original?.currency ?? moneda) && 'moneda',
        foto.tipo !== 'sin-cambios' && 'foto',
        tipo !== editar.type && 'tipo',
        categoria !== editar.categoryId && 'categoría',
        metodo !== editar.paymentMethod && 'pago',
        fecha !== editar.date && 'fecha',
        (nota.trim() || undefined) !== (editar.note || undefined) && 'concepto',
      ].filter(Boolean)
    : []

  const restaurar = () => {
    if (!editar) return
    setTipo(editar.type)
    setImporte(String(editar.original?.amount ?? editar.amount).replace('.', ','))
    setDivisa(editar.original?.currency ?? moneda)
    setTasa(editar.original ? String(editar.original.rate).replace('.', ',') : '1')
    setCategoria(editar.categoryId)
    setFoto({ tipo: 'sin-cambios' })
    setMetodo(editar.paymentMethod)
    setFecha(editar.date)
    setNota(editar.note ?? '')
  }

  const duplicar = async () => {
    if (!editar) return
    await crearTransaccion({ amount: editar.amount, type: editar.type, categoryId: editar.categoryId, paymentMethod: editar.paymentMethod, date: hoyIso(), note: editar.note, original: editar.original })
    avisar('Duplicado con fecha de hoy')
    onCerrar()
  }

  const guardar = async () => {
    const valor = leerImporte(importe)
    if (!(valor > 0)) return setError('Escribe un importe mayor que 0.')
    if (!categoria) return setError('Elige una categoría.')
    setGuardando(true)
    const extranjera = divisa !== moneda
    const rate = leerTasa(tasa)
    if (extranjera && !(rate > 0)) return setError('Escribe el tipo de cambio.')
    const datos = {
      amount: extranjera ? redondear(valor * rate) : valor,
      type: tipo,
      categoryId: categoria,
      paymentMethod: metodo,
      date: fecha,
      note: nota.trim() || undefined,
      original: extranjera ? { amount: valor, currency: divisa, rate } : undefined,
      hasReceipt: foto.tipo === 'nueva' ? true : foto.tipo === 'quitar' ? false : editar?.hasReceipt,
    }
    recordarDivisa(divisa)
    try {
      const guardarFoto = async (id: string) => {
        if (foto.tipo === 'nueva') await guardarAdjunto(id, foto.blob)
        if (foto.tipo === 'quitar') await borrarAdjunto(id)
      }
      if (editar?.id) {
        await actualizarTransaccion(editar.id, datos)
        await guardarFoto(editar.id)
        avisar('Movimiento actualizado')
      } else {
        const nuevo = await crearTransaccion(datos)
        if (nuevo.id) await guardarFoto(nuevo.id)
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
      titulo={editar ? (editar.type === 'gasto' ? 'Editar gasto' : 'Editar ingreso') : tipo === 'gasto' ? 'Nuevo gasto' : 'Nuevo ingreso'}
      acento={editar ? 'var(--color-sun)' : undefined}
      etiqueta={editar ? <ChipEditando /> : undefined}
      pie={
        editar ? (
          <div className="space-y-2.5">
            <p className="text-[14.5px] text-center min-h-5" style={{ color: cambios.length ? 'var(--warn)' : 'var(--faint)' }}>
              {cambios.length ? `Has cambiado: ${cambios.join(', ')}` : 'Sin cambios todavía'}
            </p>
            <div className="flex gap-2">
              <Boton variante="peligro" onClick={borrar} aria-label="Eliminar movimiento" className="px-4">
                <Trash2 size={18} />
              </Boton>
              <Boton variante="secundario" onClick={duplicar} aria-label="Duplicar con fecha de hoy" title="Duplicar con fecha de hoy" className="px-4">
                <Copy size={18} />
              </Boton>
              <Boton variante="secundario" bloque onClick={guardar} disabled={guardando || cambios.length === 0} style={{ background: 'var(--color-sun)', color: '#2b1d00' }}>
                Guardar cambios
              </Boton>
            </div>
          </div>
        ) : (
          <Boton bloque onClick={guardar} disabled={guardando}>
            {tipo === 'gasto' ? 'Guardar gasto' : 'Guardar ingreso'}
          </Boton>
        )
      }
    >
      <div className="space-y-5">
        {/* En edición: el original, como un ticket, para saber de dónde partes */}
        {editar && (
          <div className="ticket ticket-claro" style={{ ['--corte' as string]: '50%', border: '1px solid var(--line)' }}>
            <div className="flex items-center gap-3 px-4 py-3.5">
              <ChipCategoria icono={catOriginal?.icon ?? 'CircleDot'} color={catOriginal?.color ?? '#64748B'} tam={40} />
              <div className="flex-1 min-w-0">
                <p className="text-[13.5px] font-semibold" style={{ color: 'var(--faint)' }}>
                  Original
                </p>
                <p className="font-semibold truncate">{editar.note || catOriginal?.name}</p>
                <p className="text-[13.5px] truncate" style={{ color: 'var(--muted)' }}>
                  <span className="capitalize">{fechaRelativa(editar.date)}</span>, apuntado {new Date(editar.createdAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} a las{' '}
                  {new Date(editar.createdAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
              <div className="text-right shrink-0">
                <Importe valor={editar.type === 'gasto' ? -editar.amount : editar.amount} tono={editar.type === 'ingreso' ? 'in' : undefined} signo className="font-extrabold" />
                {editar.original && (
                  <span className="num block text-[13.5px]" style={{ color: 'var(--faint)' }}>
                    {enDivisa(editar.original.amount, editar.original.currency)}
                  </span>
                )}
                {cambios.length > 0 && (
                  <button onClick={restaurar} className="flex items-center gap-1 text-[13.5px] font-semibold mt-1 ml-auto" style={{ color: 'var(--warn)' }}>
                    <Undo2 size={13} /> Restaurar
                  </button>
                )}
              </div>
            </div>
            {(editar.recurringId || editar.groupExpenseId) && (
              <p className="flex items-center gap-1.5 px-4 pb-3 text-[13.5px]" style={{ color: 'var(--muted)' }}>
                {editar.recurringId ? <Repeat size={13} /> : <Users size={13} />}
                {editar.recurringId ? 'Lo apuntó un movimiento recurrente. Cambiarlo aquí no cambia los próximos.' : 'Es tu parte de un gasto de grupo. El grupo no cambia.'}
              </p>
            )}
          </div>
        )}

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
            {simbolo(divisa)}
          </span>
        </label>
        {error && (
          <p role="alert" className="text-center text-[15px] font-semibold -mt-3" style={{ color: 'var(--out)' }}>
            {error}
          </p>
        )}

        {/* Categorías */}
        <fieldset>
          <legend className="text-[15px] font-semibold mb-2" style={{ color: 'var(--muted)' }}>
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
                  <span className="text-[13px] font-semibold leading-tight text-center line-clamp-2">{c.name}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        {verDivisa ? (
          <SelectorDivisa
            divisa={divisa}
            tasa={tasa}
            importe={leerImporte(importe) || 0}
            onCambiar={(d, t) => {
              setDivisa(d)
              setTasa(t)
            }}
          />
        ) : (
          <button type="button" onClick={() => setVerDivisa(true)} className="-mt-3 mx-auto flex items-center gap-1.5 text-[14.5px] font-semibold min-h-8 px-3 rounded-full" style={{ color: 'var(--muted)', background: 'var(--surface-2)' }}>
            <Globe size={14} /> ¿Pagado en otra moneda?
          </button>
        )}

        <Campo etiqueta="Concepto">
          <input className="field" placeholder={tipo === 'gasto' ? 'Mercadona, gasolina, cena…' : 'Nómina, venta en Wallapop…'} value={nota} onChange={(e) => setNota(e.target.value)} />
        </Campo>
        {sugerencias.length > 0 && !nota && (
          <div className="flex flex-wrap gap-1.5 -mt-3">
            {sugerencias.map((s) => (
              <button key={s} type="button" onClick={() => setNota(s)} className="px-3 min-h-8 rounded-full text-[14.5px] font-medium" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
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

        <FotoTicket actual={fotoActual} estado={foto} onCambiar={setFoto} />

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
