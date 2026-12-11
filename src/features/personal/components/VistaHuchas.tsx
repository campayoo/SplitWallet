/**
 * VistaHuchas — metas de ahorro con aportaciones y retiradas.
 */
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { PiggyBank, Plus, Minus, Pencil } from 'lucide-react'
import { db } from '../../../db'
import { Boton, Importe, Progreso, Sheet, Campo, Vacio, Segmentado } from '../../../components/ui'
import { avisar, confirmar } from '../../../components/ui/feedback'
import { dinero, leerImporte } from '../../../lib/dinero'
import { desdeIso } from '../../../lib/fechas'
import { ahorroMensualNecesario, aportarAMeta, eliminarMeta, guardarMeta } from '../services/planService'
import type { SavingsGoal } from '../../../types'

const EMOJIS = ['✈️', '💻', '📱', '🚗', '🏠', '🎓', '🎮', '🎸', '🏖️', '💍', '🚲', '🆘']
const COLORES = ['#14B88A', '#6366F1', '#F2545B', '#F5B82E', '#0EA5E9', '#A855F7', '#EC4899']

type Borrador = Partial<SavingsGoal> & { objetivoTexto: string }

export function VistaHuchas() {
  const metas = useLiveQuery(() => db.goals.orderBy('createdAt').toArray(), []) ?? []
  const [b, setB] = useState<Borrador | null>(null)
  const [mov, setMov] = useState<{ meta: SavingsGoal; signo: 1 | -1; texto: string } | null>(null)

  const total = metas.reduce((s, m) => s + m.saved, 0)

  const guardar = async () => {
    if (!b?.name?.trim()) return
    const target = leerImporte(b.objetivoTexto)
    if (!(target > 0)) return
    await guardarMeta({ id: b.id, createdAt: b.createdAt, name: b.name.trim(), emoji: b.emoji ?? '🐷', color: b.color ?? COLORES[0], target, saved: b.saved ?? 0, deadline: b.deadline || undefined })
    setB(null)
    avisar('Hucha guardada')
  }

  const mover = async () => {
    if (!mov) return
    const n = leerImporte(mov.texto)
    if (!(n > 0)) return
    const antes = mov.meta.saved
    await aportarAMeta(mov.meta.id, n * mov.signo)
    const despues = Math.max(0, antes + n * mov.signo)
    setMov(null)
    if (mov.signo > 0 && antes < mov.meta.target && despues >= mov.meta.target) avisar(`¡Has llegado a la meta de ${mov.meta.name}! 🎉`)
    else avisar(mov.signo > 0 ? `Has metido ${dinero(n)}` : `Has sacado ${dinero(n)}`)
  }

  const borrar = async () => {
    if (!b?.id) return
    if (await confirmar({ titulo: 'Borrar hucha', texto: `Se borrará «${b.name}» y su progreso.`, confirmar: 'Borrar', peligro: true })) {
      await eliminarMeta(b.id)
      setB(null)
    }
  }

  return (
    <div className="space-y-6">
      {metas.length === 0 ? (
        <Vacio
          icono={<PiggyBank size={26} />}
          titulo="Ahorra para algo concreto"
          texto="Crea una hucha para el viaje, el carné o un portátil. Te diremos cuánto apartar cada mes."
          accion={<Boton onClick={() => setB({ objetivoTexto: '', emoji: '✈️', color: COLORES[0], name: '' })}>Crear hucha</Boton>}
        />
      ) : (
        <>
          <div className="card p-4 flex items-center justify-between">
            <span style={{ color: 'var(--muted)' }}>Ahorrado en total</span>
            <Importe valor={total} tono="in" className="text-2xl font-extrabold" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {metas.map((m) => {
              const pct = m.target > 0 ? (m.saved / m.target) * 100 : 0
              const mensual = ahorroMensualNecesario(m)
              return (
                <article key={m.id} className="card p-4 space-y-3.5">
                  <div className="flex items-start gap-3">
                    <span className="grid place-items-center w-12 h-12 rounded-2xl text-2xl shrink-0" style={{ background: `${m.color}22` }}>
                      {m.emoji}
                    </span>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-[17px] truncate">{m.name}</h4>
                      <p className="text-[15px]" style={{ color: 'var(--muted)' }}>
                        <Importe valor={m.saved} className="font-semibold" /> de {dinero(m.target, { decimales: 0 })}
                      </p>
                    </div>
                    <button aria-label={`Editar ${m.name}`} onClick={() => setB({ ...m, objetivoTexto: String(m.target).replace('.', ',') })} className="grid place-items-center w-9 h-9 rounded-full" style={{ color: 'var(--faint)' }}>
                      <Pencil size={17} />
                    </button>
                  </div>
                  <Progreso valor={pct} color={m.color} alto={10} />
                  <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
                    {pct >= 100
                      ? '¡Meta conseguida!'
                      : mensual !== null
                        ? `Aparta ${dinero(mensual, { decimales: 0 })} al mes para llegar en ${desdeIso(m.deadline!).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}`
                        : `Te faltan ${dinero(m.target - m.saved)}`}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Boton variante="secundario" className="min-h-10 text-[15px]" onClick={() => setMov({ meta: m, signo: -1, texto: '' })} disabled={m.saved <= 0}>
                      <Minus size={16} /> Sacar
                    </Boton>
                    <Boton className="min-h-10 text-[15px]" onClick={() => setMov({ meta: m, signo: 1, texto: '' })}>
                      <Plus size={16} /> Meter
                    </Boton>
                  </div>
                </article>
              )
            })}
          </div>
          <Boton variante="secundario" bloque onClick={() => setB({ objetivoTexto: '', emoji: '✈️', color: COLORES[metas.length % COLORES.length], name: '' })}>
            <Plus size={18} /> Nueva hucha
          </Boton>
        </>
      )}

      {/* Crear / editar */}
      <Sheet
        abierto={!!b}
        onCerrar={() => setB(null)}
        titulo={b?.id ? 'Editar hucha' : 'Nueva hucha'}
        pie={
          <div className="flex gap-2">
            {b?.id && (
              <Boton variante="peligro" onClick={borrar}>
                Borrar
              </Boton>
            )}
            <Boton bloque onClick={guardar} disabled={!b?.name?.trim() || !(leerImporte(b?.objetivoTexto ?? '') > 0)}>
              Guardar
            </Boton>
          </div>
        }
      >
        {b && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {EMOJIS.map((e) => (
                <button key={e} onClick={() => setB({ ...b, emoji: e })} aria-pressed={b.emoji === e} className="w-11 h-11 rounded-xl text-2xl" style={{ background: b.emoji === e ? 'var(--surface-2)' : 'transparent', border: `1.5px solid ${b.emoji === e ? 'var(--muted)' : 'transparent'}` }}>
                  {e}
                </button>
              ))}
            </div>
            <Campo etiqueta="Nombre">
              <input className="field" placeholder="Viaje de fin de curso" value={b.name ?? ''} onChange={(e) => setB({ ...b, name: e.target.value })} />
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Objetivo">
                <input className="field num font-bold" inputMode="decimal" placeholder="0" value={b.objetivoTexto} onChange={(e) => setB({ ...b, objetivoTexto: e.target.value })} />
              </Campo>
              <Campo etiqueta="Fecha límite (opcional)">
                <input type="date" className="field" value={b.deadline ?? ''} onChange={(e) => setB({ ...b, deadline: e.target.value })} />
              </Campo>
            </div>
            <div className="flex gap-2">
              {COLORES.map((c) => (
                <button key={c} aria-label={`Color ${c}`} aria-pressed={b.color === c} onClick={() => setB({ ...b, color: c })} className="w-9 h-9 rounded-full" style={{ background: c, boxShadow: b.color === c ? `0 0 0 3px var(--bg), 0 0 0 5px ${c}` : undefined }} />
              ))}
            </div>
          </div>
        )}
      </Sheet>

      {/* Meter / sacar */}
      <Sheet
        abierto={!!mov}
        onCerrar={() => setMov(null)}
        titulo={mov ? `${mov.signo > 0 ? 'Meter en' : 'Sacar de'} ${mov.meta.name}` : ''}
        pie={
          <Boton bloque onClick={mover} disabled={!(leerImporte(mov?.texto ?? '') > 0)}>
            {mov?.signo === 1 ? 'Meter dinero' : 'Sacar dinero'}
          </Boton>
        }
      >
        {mov && (
          <div className="space-y-4">
            <Segmentado
              etiqueta="Operación"
              valor={mov.signo === 1 ? 'meter' : 'sacar'}
              onCambiar={(v) => setMov({ ...mov, signo: v === 'meter' ? 1 : -1 })}
              opciones={[
                { valor: 'meter', texto: 'Meter' },
                { valor: 'sacar', texto: 'Sacar' },
              ]}
            />
            <input className="field num !text-3xl font-extrabold text-center" inputMode="decimal" autoFocus placeholder="0,00" value={mov.texto} onChange={(e) => setMov({ ...mov, texto: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && mover()} aria-label="Cantidad" />
            <div className="flex gap-2 justify-center">
              {[5, 10, 20, 50].map((n) => (
                <button key={n} onClick={() => setMov({ ...mov, texto: String(n) })} className="px-4 min-h-9 rounded-full text-[15px] font-semibold" style={{ background: 'var(--surface-2)' }}>
                  {dinero(n, { decimales: 0 })}
                </button>
              ))}
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}
