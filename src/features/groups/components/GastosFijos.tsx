/**
 * GastosFijos — lista de gastos que se repiten cada mes en el grupo y su formulario.
 */
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Repeat, Trash2 } from 'lucide-react'
import { db } from '../../../db'
import { Avatar, Boton, Campo, Sheet } from '../../../components/ui'
import { avisar, confirmar } from '../../../components/ui/feedback'
import { dinero, leerImporte } from '../../../lib/dinero'
import { claveMes } from '../../../lib/fechas'
import { useAjustes } from '../../../lib/ajustes'
import { obtenerUsuario } from '../../../lib/cuenta'
import { useFotos } from '../../../lib/perfil'
import { borrarFijo, generarFijos, guardarFijo, proximaFecha } from '../services/fijosService'
import { puedoEditarGasto } from '../services/groupService'
import type { Group, GroupFixed } from '../../../types'

const EMOJIS = ['🔑', '💡', '💧', '🔥', '📺', '🎵', '📶', '🧹', '🛒', '🚗', '🏋️', '📦']
const fechaCorta = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '')

export function GastosFijos({ grupo }: { grupo: Group }) {
  const fijos = useLiveQuery(() => db.groupFixed.where('groupId').equals(grupo.id).sortBy('createdAt'), [grupo.id]) ?? []
  const [abierto, setAbierto] = useState(false)
  const [editar, setEditar] = useState<GroupFixed | undefined>()
  const { ocultarImportes } = useAjustes()
  const foto = useFotos()
  const nombre = (id: string) => (id === grupo.meId ? 'ti' : (grupo.members.find((m) => m.id === id)?.name ?? '?'))

  return (
    <section>
      <div className="flex items-end justify-between px-1 mb-2">
        <div>
          <h3 className="text-[17px] font-extrabold">Gastos fijos</h3>
          <p className="text-[13.5px]" style={{ color: 'var(--faint)' }}>
            Se apuntan solos cada mes
          </p>
        </div>
        {!grupo.archived && (
          <button
            onClick={() => {
              setEditar(undefined)
              setAbierto(true)
            }}
            className="flex items-center gap-1 px-3 min-h-9 rounded-full text-[14px] font-bold"
            style={{ background: 'var(--surface-2)' }}
          >
            <Plus size={16} /> Añadir
          </button>
        )}
      </div>
      {fijos.length === 0 ? (
        <button
          onClick={() => {
            setEditar(undefined)
            setAbierto(true)
          }}
          disabled={grupo.archived}
          className="card w-full p-4 flex items-center gap-3 text-left"
        >
          <span className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: 'var(--surface-2)' }}>
            <Repeat size={19} />
          </span>
          <span className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
            Alquiler, luz, internet, Netflix… Apúntalos una vez y cada mes se reparten solos.
          </span>
        </button>
      ) : (
        <div className="card p-1.5">
          {fijos.map((f) => {
            const pagador = grupo.members.find((m) => m.id === f.paidBy)
            return (
              <button
                key={f.id}
                onClick={() => {
                  setEditar(f)
                  setAbierto(true)
                }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left active:bg-[var(--surface-2)]"
                style={{ opacity: f.activo ? 1 : 0.5 }}
              >
                <span className="grid place-items-center w-11 h-11 rounded-[14px] text-2xl shrink-0" style={{ background: 'var(--surface-2)' }}>
                  {f.emoji}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-[15px] truncate">{f.description}</span>
                  <span className="block text-[13.5px] truncate" style={{ color: 'var(--muted)' }}>
                    {f.activo ? `Día ${f.dia} · próximo ${fechaCorta(proximaFecha(f))} · paga ${nombre(f.paidBy)}` : 'En pausa'}
                  </span>
                </span>
                {pagador && <Avatar nombre={pagador.name} foto={foto(pagador, grupo.meId)} tam={24} />}
                <b className="num text-[15px] shrink-0">
                  {f.variable ? '~' : ''}
                  {ocultarImportes ? '•••' : dinero(f.amount, { decimales: f.amount % 1 ? 2 : 0 })}
                </b>
              </button>
            )
          })}
        </div>
      )}
      <FormularioFijo abierto={abierto} grupo={grupo} editar={editar} onCerrar={() => setAbierto(false)} />
    </section>
  )
}

function FormularioFijo({ abierto, grupo, editar, onCerrar }: { abierto: boolean; grupo: Group; editar?: GroupFixed; onCerrar: () => void }) {
  const [concepto, setConcepto] = useState('')
  const [emoji, setEmoji] = useState(EMOJIS[0])
  const [importe, setImporte] = useState('')
  const [variable, setVariable] = useState(false)
  const [pagador, setPagador] = useState('')
  const [entre, setEntre] = useState<string[]>([])
  const [dia, setDia] = useState(1)
  const [activo, setActivo] = useState(true)
  const [esteMes, setEsteMes] = useState(true)
  const soloVer = !!editar && !puedoEditarGasto(grupo, editar)
  const hoy = new Date()

  useEffect(() => {
    if (!abierto) return
    setConcepto(editar?.description ?? '')
    setEmoji(editar?.emoji ?? EMOJIS[0])
    setImporte(editar ? String(editar.amount).replace('.', ',') : '')
    setVariable(editar?.variable ?? false)
    setPagador(editar?.paidBy ?? grupo.meId)
    setEntre(editar?.participantes ?? grupo.members.map((m) => m.id))
    setDia(editar?.dia ?? 1)
    setActivo(editar?.activo ?? true)
    setEsteMes(true)
  }, [abierto, editar, grupo])

  const yaPaso = dia <= hoy.getDate()
  const guardar = async () => {
    const amount = leerImporte(importe)
    if (!concepto.trim() || !(amount > 0) || entre.length === 0) return
    const mesActual = claveMes(hoy)
    const siguiente = claveMes(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1))
    await guardarFijo({
      id: editar?.id,
      createdAt: editar?.createdAt,
      groupId: grupo.id,
      description: concepto.trim(),
      emoji,
      amount,
      variable,
      paidBy: pagador,
      participantes: entre,
      dia,
      activo,
      desde: editar?.desde ?? (yaPaso && !esteMes ? siguiente : mesActual),
      autor: editar?.autor ?? obtenerUsuario()?.id,
    })
    const n = await generarFijos(grupo.id)
    avisar(editar ? 'Gasto fijo guardado' : n > 0 ? 'Gasto fijo creado y apuntado este mes' : 'Gasto fijo creado')
    onCerrar()
  }
  const borrar = async () => {
    if (!editar) return
    if (!(await confirmar({ titulo: `Quitar «${editar.description}»`, texto: 'Dejará de apuntarse cada mes. Los gastos ya apuntados se quedan.', confirmar: 'Quitar', peligro: true }))) return
    await borrarFijo(editar.id)
    avisar('Gasto fijo quitado')
    onCerrar()
  }

  const chip = (activo: boolean) => ({ background: activo ? 'var(--accent-bg)' : 'var(--surface-2)', color: activo ? 'var(--accent-fg)' : 'var(--text)' })

  return (
    <Sheet
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={editar ? 'Gasto fijo' : 'Nuevo gasto fijo'}
      pie={
        soloVer ? (
          <p className="text-center text-[14.5px]" style={{ color: 'var(--muted)' }}>
            Solo quien lo creó puede cambiarlo.
          </p>
        ) : (
          <div className="flex gap-2">
            {editar && (
              <Boton variante="peligro" onClick={borrar} aria-label="Quitar gasto fijo">
                <Trash2 size={18} />
              </Boton>
            )}
            <Boton bloque onClick={guardar} disabled={!concepto.trim() || !(leerImporte(importe) > 0) || entre.length === 0}>
              {editar ? 'Guardar' : 'Crear gasto fijo'}
            </Boton>
          </div>
        )
      }
    >
      <fieldset disabled={soloVer} className="space-y-5">
        <div className="flex gap-3 items-end">
          <span className="grid place-items-center w-14 h-14 rounded-2xl text-3xl shrink-0" style={{ background: 'var(--surface-2)' }}>
            {emoji}
          </span>
          <div className="flex-1">
            <Campo etiqueta="Concepto">
              <input className="field" placeholder="Alquiler, luz, Netflix…" value={concepto} onChange={(e) => setConcepto(e.target.value)} />
            </Campo>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {EMOJIS.map((e) => (
            <button key={e} type="button" onClick={() => setEmoji(e)} aria-pressed={emoji === e} className="w-11 h-11 rounded-xl text-2xl" style={{ background: emoji === e ? 'var(--surface-2)' : 'transparent', border: `1.5px solid ${emoji === e ? 'var(--muted)' : 'transparent'}` }}>
              {e}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Importe al mes">
            <input className="field num" inputMode="decimal" placeholder="0,00" value={importe} onChange={(e) => setImporte(e.target.value)} />
          </Campo>
          <Campo etiqueta="Día del mes">
            <select className="field" value={dia} onChange={(e) => setDia(Number(e.target.value))}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  Día {d}
                </option>
              ))}
            </select>
          </Campo>
        </div>
        <label className="flex items-center gap-3 text-[15px]">
          <input type="checkbox" className="w-5 h-5 accent-[var(--in)]" checked={variable} onChange={(e) => setVariable(e.target.checked)} />
          <span>
            <b>Importe aproximado</b>
            <span className="block text-[13.5px]" style={{ color: 'var(--faint)' }}>
              Para la luz o el agua: luego ajustas el de cada mes.
            </span>
          </span>
        </label>

        <section>
          <h4 className="text-[15px] font-semibold mb-2" style={{ color: 'var(--muted)' }}>
            Lo paga
          </h4>
          <div className="flex flex-wrap gap-2">
            {grupo.members.map((m) => (
              <button key={m.id} type="button" onClick={() => setPagador(m.id)} aria-pressed={pagador === m.id} className="px-3.5 min-h-10 rounded-full text-[14.5px] font-semibold" style={chip(pagador === m.id)}>
                {m.id === grupo.meId ? 'Yo' : m.name}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h4 className="text-[15px] font-semibold mb-2" style={{ color: 'var(--muted)' }}>
            Se reparte a partes iguales entre
          </h4>
          <div className="flex flex-wrap gap-2">
            {grupo.members.map((m) => {
              const on = entre.includes(m.id)
              return (
                <button key={m.id} type="button" onClick={() => setEntre(on ? entre.filter((x) => x !== m.id) : [...entre, m.id])} aria-pressed={on} className="px-3.5 min-h-10 rounded-full text-[14.5px] font-semibold" style={chip(on)}>
                  {m.id === grupo.meId ? 'Yo' : m.name}
                </button>
              )
            })}
          </div>
        </section>

        {!editar && yaPaso && (
          <label className="flex items-center gap-3 text-[15px]">
            <input type="checkbox" className="w-5 h-5 accent-[var(--in)]" checked={esteMes} onChange={(e) => setEsteMes(e.target.checked)} />
            <span>
              <b>Apuntar ya el de este mes</b>
              <span className="block text-[13.5px]" style={{ color: 'var(--faint)' }}>
                El día {dia} ya ha pasado este mes.
              </span>
            </span>
          </label>
        )}
        {editar && (
          <label className="flex items-center gap-3 text-[15px]">
            <input type="checkbox" className="w-5 h-5 accent-[var(--in)]" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
            <b>Activo (se apunta cada mes)</b>
          </label>
        )}
      </fieldset>
    </Sheet>
  )
}
