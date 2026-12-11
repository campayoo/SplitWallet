/**
 * FormularioGrupo — crear o editar un grupo (nombre, icono, miembros).
 */
import { useEffect, useState } from 'react'
import { Plus, X, Check, UserPlus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Sheet, Boton, Campo, Avatar } from '../../../components/ui'
import { avisar } from '../../../components/ui/feedback'
import { generarId } from '../../../db'
import { useAjustes } from '../../../lib/ajustes'
import { crearGrupo, actualizarGrupo } from '../services/groupService'
import { useUsuario } from '../../../lib/cuenta'
import { useAmigos } from '../../../lib/amigos'
import { usePerfil, usePerfilesConocidos } from '../../../lib/perfil'
import type { Group } from '../../../types'

const EMOJIS = ['🏝️', '🏠', '🍻', '🎓', '⚽', '🎉', '🚗', '🏔️', '🎿', '🛒', '💼', '❤️']
const COLORES = ['#0EA5E9', '#F5B82E', '#14B88A', '#F2545B', '#6366F1', '#A855F7', '#EC4899']

export function FormularioGrupo({ abierto, editar, onCerrar, onCreado }: { abierto: boolean; editar?: Group; onCerrar: () => void; onCreado?: (g: Group) => void }) {
  const { nombre: miNombreAjustes } = useAjustes()
  const [nombre, setNombre] = useState('')
  const [emoji, setEmoji] = useState(EMOJIS[0])
  const [color, setColor] = useState(COLORES[0])
  const [miNombre, setMiNombre] = useState('')
  const [miembros, setMiembros] = useState<{ id?: string; name: string }[]>([])
  const [nuevo, setNuevo] = useState('')
  const [elegidos, setElegidos] = useState<string[]>([])
  const navigate = useNavigate()
  const usuario = useUsuario()
  const yo = usePerfil()
  const { lista } = useAmigos()
  const conocidos = usePerfilesConocidos()
  const amigos = lista.filter((r) => r.tipo === 'amigo' && conocidos[r.persona]).map((r) => conocidos[r.persona])
  const yaDentro = new Set((editar?.members ?? []).map((m) => m.userId).filter(Boolean) as string[])
  const nombreDe = (id: string) => conocidos[id]?.nombre || conocidos[id]?.usuario || 'Amigo'

  useEffect(() => {
    if (!abierto) return
    setNombre(editar?.name ?? '')
    setEmoji(editar?.emoji ?? EMOJIS[0])
    setColor(editar?.color ?? COLORES[0])
    setMiNombre(editar ? (editar.members.find((m) => m.id === editar.meId)?.name ?? '') : miNombreAjustes)
    setMiembros(editar ? editar.members.filter((m) => m.id !== editar.meId) : [])
    setNuevo('')
    setElegidos([])
  }, [abierto, editar, miNombreAjustes])

  const anadir = () => {
    const n = nuevo.trim()
    if (!n) return
    // Permite pegar varios separados por comas
    setMiembros([...miembros, ...n.split(',').map((x) => ({ name: x.trim() })).filter((x) => x.name)])
    setNuevo('')
  }

  const guardar = async () => {
    const pendientes: { id?: string; name: string }[] = nuevo.trim() ? [...miembros, ...nuevo.split(',').map((x) => ({ name: x.trim() })).filter((x) => x.name)] : miembros
    if (!nombre.trim()) return
    if (editar) {
      await actualizarGrupo(editar.id, {
        name: nombre.trim(),
        emoji,
        color,
        members: [
          { ...editar.members.find((m) => m.id === editar.meId), id: editar.meId, name: miNombre.trim() || 'Yo' },
          ...pendientes.map((m) => ({ ...editar.members.find((x) => x.id === m.id), id: m.id ?? generarId('m'), name: m.name })),
          ...elegidos.map((id) => ({ id: generarId('m'), name: nombreDe(id), userId: id })),
        ],
      })
      avisar('Grupo actualizado')
      onCerrar()
    } else {
      const g = await crearGrupo({
        name: nombre,
        emoji,
        color,
        miNombre: miNombre || 'Yo',
        otros: pendientes.map((m) => m.name),
        amigos: elegidos.map((id) => ({ userId: id, name: nombreDe(id) })),
      })
      avisar('Grupo creado')
      onCerrar()
      onCreado?.(g)
    }
  }

  return (
    <Sheet
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={editar ? 'Editar grupo' : 'Nuevo grupo'}
      pie={
        <Boton bloque onClick={guardar} disabled={!nombre.trim() || (miembros.length === 0 && !nuevo.trim() && elegidos.length === 0)}>
          {editar ? 'Guardar cambios' : 'Crear grupo'}
        </Boton>
      }
    >
      <div className="space-y-5">
        <div className="flex gap-3 items-end">
          <span className="grid place-items-center w-14 h-14 rounded-2xl text-3xl shrink-0" style={{ background: `${color}26` }}>
            {emoji}
          </span>
          <div className="flex-1">
            <Campo etiqueta="Nombre del grupo">
              <input className="field" autoFocus={!editar} placeholder="Viaje a Malta, Piso, Cumple de Marc…" value={nombre} onChange={(e) => setNombre(e.target.value)} />
            </Campo>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {EMOJIS.map((e) => (
            <button key={e} onClick={() => setEmoji(e)} aria-pressed={emoji === e} className="w-11 h-11 rounded-xl text-2xl" style={{ background: emoji === e ? 'var(--surface-2)' : 'transparent', border: `1.5px solid ${emoji === e ? 'var(--muted)' : 'transparent'}` }}>
              {e}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {COLORES.map((c) => (
            <button key={c} aria-label={`Color ${c}`} aria-pressed={color === c} onClick={() => setColor(c)} className="w-9 h-9 rounded-full" style={{ background: c, boxShadow: color === c ? `0 0 0 3px var(--bg), 0 0 0 5px ${c}` : undefined }} />
          ))}
        </div>

        <section>
          <h3 className="text-[15px] font-semibold mb-2" style={{ color: 'var(--muted)' }}>
            Amigos con cuenta
          </h3>
          {!usuario ? (
            <button onClick={() => navigate('/perfil')} className="card w-full p-3.5 flex items-center gap-3 text-left">
              <UserPlus size={20} style={{ color: 'var(--in)' }} />
              <span className="flex-1 text-[14.5px]" style={{ color: 'var(--muted)' }}>
                <b style={{ color: 'var(--text)' }}>Inicia sesión</b> para añadir amigos: verán el grupo y apuntarán gastos desde su móvil.
              </span>
            </button>
          ) : amigos.length === 0 ? (
            <button onClick={() => navigate('/perfil/amigos')} className="card w-full p-3.5 flex items-center gap-3 text-left">
              <UserPlus size={20} style={{ color: 'var(--in)' }} />
              <span className="flex-1 text-[14.5px]" style={{ color: 'var(--muted)' }}>
                Todavía no tienes amigos en SplitWallet. <b style={{ color: 'var(--text)' }}>Añade a alguien</b> con tu enlace o tu QR.
              </span>
            </button>
          ) : (
            <>
              <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1" role="group" aria-label="Elige amigos">
                {amigos.map((a) => {
                  const dentro = yaDentro.has(a.id)
                  const marcado = dentro || elegidos.includes(a.id)
                  return (
                    <button
                      key={a.id}
                      disabled={dentro}
                      aria-pressed={marcado}
                      onClick={() => setElegidos(marcado ? elegidos.filter((x) => x !== a.id) : [...elegidos, a.id])}
                      className="w-[68px] shrink-0 text-center transition active:scale-95"
                    >
                      <span className="relative inline-block" style={{ opacity: marcado ? 1 : 0.55 }}>
                        <Avatar nombre={a.nombre || a.usuario} foto={a.foto_url} tam={58} />
                        {marcado && (
                          <span className="absolute -right-0.5 -bottom-0.5 grid place-items-center w-6 h-6 rounded-lg" style={{ background: 'var(--accent-bg)', color: 'var(--accent-fg)', boxShadow: '0 0 0 2px var(--surface)' }}>
                            <Check size={15} strokeWidth={3} />
                          </span>
                        )}
                      </span>
                      <span className="block text-[13.5px] font-semibold truncate mt-1" style={{ color: marcado ? 'var(--text)' : 'var(--faint)' }}>
                        {(a.nombre || a.usuario).split(' ')[0]}
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="text-[13.5px] mt-1" style={{ color: 'var(--faint)' }}>
                Verán el grupo y podrán añadir sus gastos desde su móvil.
              </p>
            </>
          )}
        </section>

        <fieldset className="space-y-2">
          <legend className="text-[15px] font-semibold mb-2" style={{ color: 'var(--muted)' }}>
            Personas
          </legend>
          <div className="card divide-y" style={{ borderColor: 'var(--line)' }}>
            <div className="flex items-center gap-3 px-3.5 py-2.5" style={{ borderColor: 'var(--line)' }}>
              <Avatar nombre={miNombre || 'Yo'} foto={yo.foto} tam={32} />
              <input className="flex-1 bg-transparent outline-none font-semibold min-w-0" value={miNombre} onChange={(e) => setMiNombre(e.target.value)} placeholder="Tu nombre" aria-label="Tu nombre" />
              <span className="text-[13.5px] font-semibold px-2 py-1 rounded-full" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
                Tú
              </span>
            </div>
            {miembros.map((m, i) => (
              <div key={m.id ?? `n${i}`} className="flex items-center gap-3 px-3.5 py-2.5" style={{ borderColor: 'var(--line)' }}>
                <Avatar nombre={m.name} foto={m.id && editar ? conocidos[editar.members.find((x) => x.id === m.id)?.userId ?? '']?.foto_url : undefined} tam={32} />
                <input
                  className="flex-1 bg-transparent outline-none font-semibold min-w-0"
                  value={m.name}
                  aria-label={`Nombre de la persona ${i + 1}`}
                  onChange={(e) => setMiembros(miembros.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                />
                {!m.id && (
                  <button aria-label={`Quitar a ${m.name}`} onClick={() => setMiembros(miembros.filter((_, j) => j !== i))} className="grid place-items-center w-8 h-8" style={{ color: 'var(--faint)' }}>
                    <X size={18} />
                  </button>
                )}
              </div>
            ))}
            <div className="flex items-center gap-2 px-2 py-2" style={{ borderColor: 'var(--line)' }}>
              <input
                className="field !border-0 !shadow-none flex-1"
                placeholder="Añadir persona (o varias con comas)"
                value={nuevo}
                onChange={(e) => setNuevo(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    anadir()
                  }
                }}
              />
              <button onClick={anadir} aria-label="Añadir persona" className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: 'var(--surface-2)' }}>
                <Plus size={20} />
              </button>
            </div>
          </div>
          {editar && (
            <p className="text-[13.5px] px-1" style={{ color: 'var(--faint)' }}>
              Las personas que ya estaban no se pueden quitar para no descuadrar los saldos, pero sí cambiarles el nombre.
            </p>
          )}
        </fieldset>
      </div>
    </Sheet>
  )
}
