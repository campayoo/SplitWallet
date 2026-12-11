/**
 * FormularioGastoGrupo — gasto compartido dentro de un grupo.
 * Modos de reparto:
 * - A partes iguales (eligiendo quién participa)
 * - Por importes exactos (con contador de lo que falta por asignar)
 * - Por partes (ej. alguien que se queda 2 noches de 3)
 */
import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Minus, Plus, Trash2 } from 'lucide-react'
import { db, generarId } from '../../../db'
import { Sheet, Boton, Segmentado, Campo, Avatar, Importe, ChipEditando } from '../../../components/ui'
import { useFotos } from '../../../lib/perfil'
import { avisar, confirmar } from '../../../components/ui/feedback'
import { dinero, leerImporte, leerTasa, redondear } from '../../../lib/dinero'
import { useAjustes } from '../../../lib/ajustes'
import { recordarDivisa, ultimaDivisa, enDivisa } from '../../../lib/divisas'
import { SelectorDivisa } from '../../../components/ui/SelectorDivisa'
import { FotoTicket, type EstadoFoto } from '../../../components/ui/FotoTicket'
import { guardarAdjunto, borrarAdjunto, obtenerAdjunto } from '../../../lib/adjuntos'
import { hoyIso } from '../../../lib/fechas'
import { repartir, guardarGastoGrupo, eliminarGastoGrupo } from '../services/groupService'
import type { ExpenseShare, GroupExpense, SplitMode } from '../../../types'

const EMOJIS = ['🧾', '🍕', '🍻', '🛒', '🏠', '⛽', '🚕', '✈️', '🏨', '🎟️', '🎁', '💡']

/** Elige un emoji según palabras del concepto */
export function emojiPara(texto: string): string | null {
  const t = texto.toLowerCase()
  const reglas: [RegExp, string][] = [
    [/pizza|cena|comida|restaur|burger|kebab|sushi|tapas|bocad/, '🍕'],
    [/cerve|bar|copas|birra|vino|fiesta|discoteca/, '🍻'],
    [/super|mercadona|lidl|carrefour|compra|dia\b|consum|aldi/, '🛒'],
    [/alquiler|piso|luz|agua|internet|wifi|gas\b|factura/, '🏠'],
    [/gasolina|diesel|combustible|peaje/, '⛽'],
    [/taxi|uber|cabify|bus|metro|tren|renfe/, '🚕'],
    [/vuelo|avi[oó]n|ryanair|vueling/, '✈️'],
    [/hotel|airbnb|hostal|apartamento|booking/, '🏨'],
    [/entrada|concierto|cine|museo|partido/, '🎟️'],
    [/regalo|cumple/, '🎁'],
  ]
  return reglas.find(([r]) => r.test(t))?.[1] ?? null
}

interface Props {
  abierto: boolean
  grupoInicial?: string
  editar?: GroupExpense
  onCerrar: () => void
  onSinGrupos: () => void
}

export function FormularioGastoGrupo({ abierto, grupoInicial, editar, onCerrar, onSinGrupos }: Props) {
  const grupos = useLiveQuery(() => db.groups.filter((g) => !g.archived).reverse().sortBy('createdAt'), []) ?? null

  const fotoMiembro = useFotos()
  const [grupoId, setGrupoId] = useState('')
  const [concepto, setConcepto] = useState('')
  const [emoji, setEmoji] = useState('🧾')
  const [emojiManual, setEmojiManual] = useState(false)
  const [importe, setImporte] = useState('')
  const [pagador, setPagador] = useState('')
  const [fecha, setFecha] = useState(hoyIso())
  const [modo, setModo] = useState<SplitMode>('igual')
  const [incluidos, setIncluidos] = useState<Set<string>>(new Set())
  const [importes, setImportes] = useState<Record<string, string>>({})
  const [partes, setPartes] = useState<Record<string, number>>({})
  const [aPersonal, setAPersonal] = useState(false)
  const { moneda } = useAjustes()
  const [divisa, setDivisa] = useState(moneda)
  const [tasa, setTasa] = useState('1')
  const [foto, setFoto] = useState<EstadoFoto>({ tipo: 'sin-cambios' })
  const fotoActual = useLiveQuery(async () => (editar?.hasReceipt ? obtenerAdjunto(editar.id) : undefined), [editar?.id, editar?.hasReceipt])
  const [error, setError] = useState('')

  const grupo = grupos?.find((g) => g.id === grupoId)

  // Si no hay grupos, ofrecer crear uno
  useEffect(() => {
    if (abierto && grupos && grupos.length === 0) onSinGrupos()
  }, [abierto, grupos, onSinGrupos])

  // Rellenar al abrir
  useEffect(() => {
    if (!abierto || !grupos?.length) return
    const id = editar?.groupId ?? grupoInicial ?? grupos[0].id
    const g = grupos.find((x) => x.id === id) ?? grupos[0]
    setGrupoId(g.id)
    setConcepto(editar?.description ?? '')
    setEmoji(editar?.emoji ?? '🧾')
    setEmojiManual(!!editar)
    setImporte(editar ? String(editar.original?.amount ?? editar.amount).replace('.', ',') : '')
    setDivisa(editar?.original?.currency ?? ultimaDivisa() ?? moneda)
    setTasa(editar?.original ? String(editar.original.rate).replace('.', ',') : '1')
    setPagador(editar?.paidBy ?? g.meId)
    setFecha(editar?.date ?? hoyIso())
    setModo(editar?.splitMode ?? 'igual')
    setIncluidos(new Set(editar ? editar.shares.map((s) => s.memberId) : g.members.map((m) => m.id)))
    setImportes(Object.fromEntries((editar?.shares ?? []).map((s) => [s.memberId, String(redondear(s.amount / (editar?.original?.rate ?? 1))).replace('.', ',')])))
    setPartes(Object.fromEntries(g.members.map((m) => [m.id, editar?.shares.find((s) => s.memberId === m.id)?.weight ?? 1])))
    setAPersonal(false)
    setFoto({ tipo: 'sin-cambios' })
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, editar, grupoInicial, grupos?.length])

  // Al cambiar de grupo manualmente
  const cambiarGrupo = (id: string) => {
    const g = grupos?.find((x) => x.id === id)
    if (!g) return
    setGrupoId(id)
    setPagador(g.meId)
    setIncluidos(new Set(g.members.map((m) => m.id)))
    setPartes(Object.fromEntries(g.members.map((m) => [m.id, 1])))
    setImportes({})
  }

  const total = leerImporte(importe)

  const reparto = useMemo(() => {
    if (!grupo || !(total > 0)) return []
    if (modo === 'igual') return repartir(total, 'igual', grupo.members.filter((m) => incluidos.has(m.id)).map((m) => ({ memberId: m.id })))
    if (modo === 'partes') return repartir(total, 'partes', grupo.members.map((m) => ({ memberId: m.id, weight: partes[m.id] ?? 0 }))).filter((s) => (s.weight ?? 0) > 0)
    return grupo.members
      .map((m) => ({ memberId: m.id, amount: leerImporte(importes[m.id] ?? '') }))
      .filter((s) => s.amount > 0)
  }, [grupo, total, modo, incluidos, partes, importes])

  const asignado = redondear(reparto.reduce((s, x) => s + x.amount, 0))
  const falta = redondear((total || 0) - asignado)

  const guardar = async () => {
    if (!grupo) return
    if (!concepto.trim()) return setError('Escribe un concepto.')
    if (!(total > 0)) return setError('Escribe un importe mayor que 0.')
    if (reparto.length === 0) return setError('Elige al menos una persona para repartir.')
    if (modo === 'importes' && Math.abs(falta) > 0.009) return setError(falta > 0 ? `Faltan ${dinero(falta)} por repartir.` : `Te pasas en ${dinero(-falta)}.`)

    // Si se pagó en otra moneda, se convierte el total y cada parte (en céntimos exactos)
    const extranjera = divisa !== moneda
    const rate = leerTasa(tasa)
    if (extranjera && !(rate > 0)) return setError('Escribe el tipo de cambio.')
    const totalFinal = extranjera ? redondear(total * rate) : total
    const partesFinal = extranjera
      ? repartir(totalFinal, 'partes', reparto.map((x) => ({ memberId: x.memberId, weight: x.amount }))).map((x, i): ExpenseShare => {
          const peso = (reparto[i] as ExpenseShare).weight
          return peso !== undefined ? { memberId: x.memberId, amount: x.amount, weight: peso } : { memberId: x.memberId, amount: x.amount }
        })
      : reparto
    recordarDivisa(divisa)

    const guardado = await guardarGastoGrupo({
      id: editar?.id,
      groupId: grupo.id,
      description: concepto.trim(),
      amount: totalFinal,
      original: extranjera ? { amount: total, currency: divisa, rate } : undefined,
      hasReceipt: foto.tipo === 'nueva' ? true : foto.tipo === 'quitar' ? false : editar?.hasReceipt,
      paidBy: pagador,
      splitMode: modo,
      shares: partesFinal,
      emoji,
      date: fecha,
    })

    if (foto.tipo === 'nueva') await guardarAdjunto(guardado.id, foto.blob)
    if (foto.tipo === 'quitar') await borrarAdjunto(guardado.id)

    // Llevar mi parte a mis gastos personales
    const miParte = partesFinal.find((s) => s.memberId === grupo.meId)?.amount ?? 0
    if (aPersonal && miParte > 0) {
      await db.transactions.add({
        id: generarId('tx'),
        amount: miParte,
        type: 'gasto',
        categoryId: 'cat-viajes',
        date: fecha,
        note: `${concepto.trim()} (${grupo.name})`,
        paymentMethod: pagador === grupo.meId ? 'tarjeta' : 'otro',
        createdAt: Date.now(),
        groupExpenseId: guardado.id,
      })
    }
    avisar(editar ? 'Gasto actualizado' : 'Gasto compartido guardado')
    onCerrar()
  }

  const borrar = async () => {
    if (!editar) return
    const ok = await confirmar({ titulo: 'Eliminar gasto', texto: `Se borrará «${editar.description}» y se recalcularán los saldos.`, confirmar: 'Eliminar', peligro: true })
    if (!ok) return
    const copia = await eliminarGastoGrupo(editar.id)
    onCerrar()
    avisar('Gasto eliminado', () => copia && db.groupExpenses.put(copia))
  }

  if (!grupo) return null

  return (
    <Sheet
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={editar ? 'Editar gasto' : 'Gasto compartido'}
      acento={editar ? 'var(--color-sun)' : undefined}
      etiqueta={editar ? <ChipEditando /> : undefined}
      pie={
        <div className="flex gap-2">
          {editar && (
            <Boton variante="peligro" onClick={borrar} aria-label="Eliminar gasto" className="px-4">
              <Trash2 size={18} />
            </Boton>
          )}
          <Boton bloque onClick={guardar} variante={editar ? 'secundario' : 'primario'} style={editar ? { background: 'var(--color-sun)', color: '#2b1d00' } : undefined}>
            {editar ? 'Guardar cambios' : 'Guardar gasto'}
          </Boton>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Grupo */}
        {grupos && grupos.length > 1 && !editar && (
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5">
            {grupos.map((g) => (
              <button
                key={g.id}
                onClick={() => cambiarGrupo(g.id)}
                aria-pressed={g.id === grupoId}
                className="flex items-center gap-2 pl-2 pr-3.5 min-h-10 rounded-full whitespace-nowrap text-[15px] font-semibold"
                style={{
                  background: g.id === grupoId ? 'var(--accent-bg)' : 'var(--surface)',
                  color: g.id === grupoId ? 'var(--accent-fg)' : 'var(--text)',
                  border: '1px solid var(--line)',
                }}
              >
                <span className="text-lg">{g.emoji}</span>
                {g.name}
              </button>
            ))}
          </div>
        )}

        {/* Concepto + importe */}
        <div className="flex gap-3 items-end">
          <details className="relative">
            <summary className="list-none grid place-items-center w-[52px] h-[52px] rounded-2xl text-3xl cursor-pointer" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }} aria-label="Cambiar icono">
              {emoji}
            </summary>
            <div className="absolute z-10 top-16 left-0 card p-2 grid grid-cols-4 gap-1 w-56" style={{ boxShadow: 'var(--shadow)' }}>
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  className="text-2xl h-11 rounded-xl hover:bg-[var(--surface-2)]"
                  onClick={(ev) => {
                    setEmoji(e)
                    setEmojiManual(true)
                    ;(ev.currentTarget.closest('details') as HTMLDetailsElement).open = false
                  }}
                >
                  {e}
                </button>
              ))}
            </div>
          </details>
          <div className="flex-1">
          <Campo etiqueta="Concepto">
            <input
              className="field"
              placeholder="Cena, gasolina, Airbnb…"
              value={concepto}
              autoFocus={!editar}
              onChange={(e) => {
                setConcepto(e.target.value)
                setError('')
                if (!emojiManual) setEmoji(emojiPara(e.target.value) ?? '🧾')
              }}
            />
          </Campo>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Importe total">
            <input className="field num !text-xl font-bold" inputMode="decimal" placeholder="0,00" value={importe} onChange={(e) => setImporte(e.target.value)} />
          </Campo>
          <Campo etiqueta="Fecha">
            <input type="date" className="field" value={fecha} onChange={(e) => setFecha(e.target.value || hoyIso())} />
          </Campo>
        </div>

        <SelectorDivisa
          divisa={divisa}
          tasa={tasa}
          importe={total > 0 ? total : 0}
          onCambiar={(d, t) => {
            setDivisa(d)
            setTasa(t)
          }}
        />

        {/* Quién pagó */}
        <fieldset>
          <legend className="text-[15px] font-semibold mb-2" style={{ color: 'var(--muted)' }}>
            Pagó
          </legend>
          <div className="flex flex-wrap gap-2">
            {grupo.members.map((m) => {
              const activo = m.id === pagador
              return (
                <button
                  key={m.id}
                  onClick={() => setPagador(m.id)}
                  aria-pressed={activo}
                  className="flex items-center gap-2 pl-1.5 pr-3.5 min-h-10 rounded-full text-[15px] font-semibold"
                  style={{
                    background: activo ? 'var(--accent-bg)' : 'var(--surface)',
                    color: activo ? 'var(--accent-fg)' : 'var(--text)',
                    border: '1px solid var(--line)',
                  }}
                >
                  <Avatar nombre={m.name} foto={fotoMiembro(m, grupo.meId)} tam={28} />
                  {m.id === grupo.meId ? 'Yo' : m.name}
                </button>
              )
            })}
          </div>
        </fieldset>

        {/* Reparto */}
        <fieldset className="space-y-3">
          <legend className="text-[15px] font-semibold mb-2" style={{ color: 'var(--muted)' }}>
            Cómo se reparte
          </legend>
          <Segmentado
            etiqueta="Modo de reparto"
            valor={modo}
            onCambiar={setModo}
            opciones={[
              { valor: 'igual', texto: 'Iguales' },
              { valor: 'importes', texto: 'Importes' },
              { valor: 'partes', texto: 'Partes' },
            ]}
          />
          <div className="card divide-y" style={{ borderColor: 'var(--line)' }}>
            {grupo.members.map((m) => {
              const parte = reparto.find((s) => s.memberId === m.id)?.amount ?? 0
              const nombre = m.id === grupo.meId ? `${m.name} (yo)` : m.name
              return (
                <div key={m.id} className="flex items-center gap-3 px-3.5 py-2.5 min-h-14" style={{ borderColor: 'var(--line)' }}>
                  <Avatar nombre={m.name} foto={fotoMiembro(m, grupo.meId)} tam={32} />
                  <span className="flex-1 min-w-0 font-semibold truncate">{nombre}</span>
                  {modo === 'igual' && (
                    <>
                      <span className="num text-[15px]" style={{ color: 'var(--muted)' }}>
                        {incluidos.has(m.id) && total > 0 ? (divisa === moneda ? dinero(parte) : enDivisa(parte, divisa)) : ''}
                      </span>
                      <button
                        onClick={() => {
                          const n = new Set(incluidos)
                          if (n.has(m.id)) n.delete(m.id)
                          else n.add(m.id)
                          setIncluidos(n)
                        }}
                        role="checkbox"
                        aria-checked={incluidos.has(m.id)}
                        aria-label={`Incluir a ${m.name}`}
                        className="grid place-items-center w-7 h-7 rounded-lg"
                        style={{
                          background: incluidos.has(m.id) ? 'var(--color-mint)' : 'transparent',
                          border: `2px solid ${incluidos.has(m.id) ? 'var(--color-mint)' : 'var(--line)'}`,
                          color: '#06261c',
                        }}
                      >
                        {incluidos.has(m.id) && <Check size={16} strokeWidth={3} />}
                      </button>
                    </>
                  )}
                  {modo === 'importes' && (
                    <input
                      className="field num !w-28 text-right !py-2"
                      inputMode="decimal"
                      placeholder="0,00"
                      aria-label={`Importe de ${m.name}`}
                      value={importes[m.id] ?? ''}
                      onChange={(e) => setImportes({ ...importes, [m.id]: e.target.value })}
                    />
                  )}
                  {modo === 'partes' && (
                    <div className="flex items-center gap-2">
                      <span className="num text-[15px] w-16 text-right" style={{ color: 'var(--muted)' }}>
                        {total > 0 && parte > 0 ? (divisa === moneda ? dinero(parte) : enDivisa(parte, divisa)) : ''}
                      </span>
                      <button aria-label={`Menos partes para ${m.name}`} onClick={() => setPartes({ ...partes, [m.id]: Math.max(0, (partes[m.id] ?? 1) - 1) })} className="grid place-items-center w-8 h-8 rounded-full" style={{ background: 'var(--surface-2)' }}>
                        <Minus size={16} />
                      </button>
                      <span className="num w-5 text-center font-bold">{partes[m.id] ?? 1}</span>
                      <button aria-label={`Más partes para ${m.name}`} onClick={() => setPartes({ ...partes, [m.id]: (partes[m.id] ?? 1) + 1 })} className="grid place-items-center w-8 h-8 rounded-full" style={{ background: 'var(--surface-2)' }}>
                        <Plus size={16} />
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {modo === 'importes' && total > 0 && (
            <p className="text-[15px] font-semibold text-right" style={{ color: Math.abs(falta) < 0.01 ? 'var(--in)' : 'var(--warn)' }}>
              {Math.abs(falta) < 0.01 ? 'Reparto completo' : falta > 0 ? `Faltan ${dinero(falta)}` : `Sobran ${dinero(-falta)}`}
            </p>
          )}
        </fieldset>

        {!editar && (reparto.find((s) => s.memberId === grupo.meId)?.amount ?? 0) > 0 && (
          <label className="card p-3.5 flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={aPersonal} onChange={(e) => setAPersonal(e.target.checked)} className="w-5 h-5 accent-[#14b88a]" />
            <span className="flex-1 text-[15px]">
              Apuntar mi parte (<Importe valor={reparto.find((s) => s.memberId === grupo.meId)?.amount ?? 0} className="font-bold" />) en mis gastos personales
            </span>
          </label>
        )}

        <FotoTicket actual={fotoActual} estado={foto} onCambiar={setFoto} />

        {error && (
          <p role="alert" className="text-[15px] font-semibold" style={{ color: 'var(--out)' }}>
            {error}
          </p>
        )}
      </div>
    </Sheet>
  )
}
