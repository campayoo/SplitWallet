/**
 * PaginaAmigos — tu QR y enlace, buscar gente, solicitudes y lista de amigos.
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Search, Share2, Copy, UserPlus, UserMinus, Check, X } from 'lucide-react'
import { Avatar, Boton, Segmentado, Vacio } from '../../components/ui'
import { avisar, confirmar } from '../../components/ui/feedback'
import { useUsuario } from '../../lib/cuenta'
import { usePerfil, usePerfilesConocidos, type PerfilPublico } from '../../lib/perfil'
import { buscarPersona, cargarAmigos, codigoBonito, enlaceAmigo, enviarSolicitud, quitarAmigo, responderSolicitud, useAmigos } from '../../lib/amigos'
import { qr, qrSvgPath } from '../../lib/qr'
import { db } from '../../db'
import { useLiveQuery } from 'dexie-react-hooks'

type Vista = 'amigos' | 'solicitudes' | 'anadir'

export function PaginaAmigos() {
  const navigate = useNavigate()
  const usuario = useUsuario()
  const perfil = usePerfil()
  const { lista, cargado } = useAmigos()
  const conocidos = usePerfilesConocidos()
  const [vista, setVista] = useState<Vista>('amigos')
  const grupos = useLiveQuery(() => db.groups.toArray(), []) ?? []

  useEffect(() => {
    void cargarAmigos().catch(() => undefined)
  }, [])
  useEffect(() => {
    if (!usuario) navigate('/perfil', { replace: true })
  }, [usuario, navigate])
  if (!usuario) return null

  const amigos = lista.filter((r) => r.tipo === 'amigo')
  const recibidas = lista.filter((r) => r.tipo === 'recibida')
  const enviadas = lista.filter((r) => r.tipo === 'enviada')
  const enlace = enlaceAmigo()
  const gruposCon = (id: string) => grupos.filter((g) => g.members.some((m) => m.userId === id)).length

  const compartir = async () => {
    if (!enlace) return
    const texto = `Agrégame en SplitWallet para compartir gastos: ${enlace}`
    try {
      if (navigator.share) await navigator.share({ title: 'SplitWallet', text: 'Agrégame en SplitWallet para compartir gastos', url: enlace })
      else {
        await navigator.clipboard.writeText(texto)
        avisar('Enlace copiado')
      }
    } catch {
      // cancelado
    }
  }

  return (
    <div className="space-y-5 pt-2">
      <div className="flex items-center gap-2">
        <button onClick={() => navigate('/perfil')} aria-label="Volver al perfil" className="grid place-items-center w-10 h-10 rounded-full -ml-1" style={{ background: 'var(--surface-2)' }}>
          <ChevronLeft size={22} />
        </button>
        <h1 className="text-[30px] font-extrabold tracking-tight">Amigos</h1>
      </div>

      <div className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-6 lg:items-start">
      {/* Tu QR */}
      <section className="card p-5 text-center anim-hero lg:sticky lg:top-6">
        <div className="relative mx-auto w-[168px] h-[168px] rounded-2xl p-2.5" style={{ background: '#fff' }}>
          {enlace ? <CodigoQR texto={enlace} /> : <div className="w-full h-full rounded-xl animate-pulse" style={{ background: 'var(--surface-2)' }} />}
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full p-[3px]" style={{ background: '#fff' }}>
            <Avatar nombre={perfil.nombre || 'Yo'} foto={perfil.foto} tam={36} />
          </span>
        </div>
        <p className="text-[20px] font-extrabold mt-3">{perfil.usuario ? `@${perfil.usuario}` : perfil.nombre}</p>
        <p className="text-[14.5px]" style={{ color: 'var(--faint)' }}>
          Que lo escaneen o abran tu enlace y ya seréis amigos
        </p>
        <div className="flex gap-2 mt-4">
          <Boton bloque onClick={compartir} disabled={!enlace}>
            <Share2 size={18} /> Compartir
          </Boton>
          <Boton
            variante="secundario"
            className="shrink-0 tracking-wider"
            disabled={!perfil.codigo}
            onClick={async () => {
              await navigator.clipboard.writeText(perfil.codigo ?? '').catch(() => undefined)
              avisar('Código copiado')
            }}
          >
            <Copy size={16} /> {codigoBonito(perfil.codigo)}
          </Boton>
        </div>
      </section>

      <div className="space-y-5 min-w-0">
      <Segmentado<Vista>
        etiqueta="Amigos"
        valor={vista}
        onCambiar={setVista}
        opciones={[
          { valor: 'amigos', texto: `Tus amigos${amigos.length ? ` · ${amigos.length}` : ''}` },
          { valor: 'solicitudes', texto: `Solicitudes${recibidas.length ? ` · ${recibidas.length}` : ''}` },
          { valor: 'anadir', texto: 'Añadir' },
        ]}
      />

      {vista === 'amigos' &&
        (amigos.length === 0 ? (
          <Vacio
            icono={<UserPlus size={26} />}
            titulo={cargado ? 'Aún no tienes amigos aquí' : 'Cargando…'}
            texto="Comparte tu enlace o busca a alguien por su @usuario, código o correo."
            accion={<Boton onClick={() => setVista('anadir')}>Añadir amigo</Boton>}
          />
        ) : (
          <div className="card p-1.5">
            {amigos.map((r) => {
              const p = conocidos[r.persona]
              const n = gruposCon(r.persona)
              return (
                <div key={r.idSolicitud} className="flex items-center gap-3 px-2.5 py-2.5">
                  <Avatar nombre={p?.nombre || p?.usuario || '?'} foto={p?.foto_url} tam={46} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{p?.nombre || p?.usuario}</p>
                    <p className="text-[14px] truncate" style={{ color: 'var(--faint)' }}>
                      @{p?.usuario}
                      {n > 0 ? ` · ${n} ${n === 1 ? 'grupo' : 'grupos'} juntos` : ''}
                    </p>
                  </div>
                  <button
                    aria-label={`Quitar a ${p?.nombre}`}
                    className="grid place-items-center w-10 h-10 rounded-full"
                    style={{ color: 'var(--faint)' }}
                    onClick={async () => {
                      if (!(await confirmar({ titulo: `Quitar a ${p?.nombre}`, texto: 'Dejaréis de ser amigos. Los grupos que compartís siguen igual.', confirmar: 'Quitar', peligro: true }))) return
                      await quitarAmigo(r.idSolicitud).catch((e) => avisar(e.message))
                    }}
                  >
                    <UserMinus size={18} />
                  </button>
                </div>
              )
            })}
          </div>
        ))}

      {vista === 'solicitudes' && (
        <div className="space-y-3">
          {recibidas.length === 0 && enviadas.length === 0 && <Vacio icono={<UserPlus size={26} />} titulo="Sin solicitudes" texto="Cuando alguien te agregue, aparecerá aquí." />}
          {recibidas.map((r) => {
            const p = conocidos[r.persona]
            return (
              <div key={r.idSolicitud} className="card p-3.5 flex items-center gap-3">
                <Avatar nombre={p?.nombre || '?'} foto={p?.foto_url} tam={46} />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">{p?.nombre || p?.usuario}</p>
                  <p className="text-[14px] truncate" style={{ color: 'var(--faint)' }}>
                    @{p?.usuario} · quiere ser tu amigo
                  </p>
                </div>
                <button aria-label="Rechazar" onClick={() => responderSolicitud(r.idSolicitud, false).catch((e) => avisar(e.message))} className="grid place-items-center w-10 h-10 rounded-full" style={{ background: 'var(--surface-2)' }}>
                  <X size={18} />
                </button>
                <button
                  aria-label="Aceptar"
                  onClick={async () => {
                    await responderSolicitud(r.idSolicitud, true).catch((e) => avisar(e.message))
                    avisar(`Ahora eres amigo de ${p?.nombre || p?.usuario}`)
                  }}
                  className="grid place-items-center w-10 h-10 rounded-full"
                  style={{ background: 'var(--accent-bg)', color: 'var(--accent-fg)' }}
                >
                  <Check size={18} />
                </button>
              </div>
            )
          })}
          {enviadas.length > 0 && (
            <>
              <h3 className="text-[15px] font-semibold px-1 pt-2" style={{ color: 'var(--muted)' }}>
                Enviadas
              </h3>
              <div className="card p-1.5">
                {enviadas.map((r) => {
                  const p = conocidos[r.persona]
                  return (
                    <div key={r.idSolicitud} className="flex items-center gap-3 px-2.5 py-2.5">
                      <Avatar nombre={p?.nombre || '?'} foto={p?.foto_url} tam={40} />
                      <p className="flex-1 min-w-0 truncate font-semibold">{p?.nombre || p?.usuario}</p>
                      <button onClick={() => quitarAmigo(r.idSolicitud).catch((e) => avisar(e.message))} className="text-[14px] font-semibold px-2" style={{ color: 'var(--faint)' }}>
                        Cancelar
                      </button>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {vista === 'anadir' && <Buscador relacion={(id) => lista.find((r) => r.persona === id)?.tipo} />}
      </div>
      </div>
    </div>
  )
}

function Buscador({ relacion }: { relacion: (id: string) => string | undefined }) {
  const [texto, setTexto] = useState('')
  const [resultados, setResultados] = useState<PerfilPublico[] | null>(null)
  const [buscando, setBuscando] = useState(false)

  useEffect(() => {
    const t = texto.trim()
    if (t.length < 3) return setResultados(null)
    const id = setTimeout(async () => {
      setBuscando(true)
      try {
        setResultados(await buscarPersona(t))
      } catch {
        setResultados([])
      } finally {
        setBuscando(false)
      }
    }, 350)
    return () => clearTimeout(id)
  }, [texto])

  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 min-h-12 px-4 rounded-2xl" style={{ background: 'var(--surface-2)' }}>
        <Search size={18} style={{ color: 'var(--faint)' }} />
        <input autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="@usuario, código o correo" autoCapitalize="none" autoCorrect="off" className="flex-1 bg-transparent outline-none text-[16px]" aria-label="Buscar persona" />
      </label>
      <p className="text-[13.5px] px-1" style={{ color: 'var(--faint)' }}>
        Por privacidad hay que escribir el usuario, el código o el correo completos.
      </p>
      {buscando && <p className="text-center text-[14.5px]" style={{ color: 'var(--faint)' }}>Buscando…</p>}
      {!buscando && resultados?.length === 0 && (
        <p className="text-center text-[14.5px]" style={{ color: 'var(--muted)' }}>
          No hay nadie con «{texto.trim()}». Pásale tu enlace para que se cree la cuenta.
        </p>
      )}
      {resultados?.map((p) => {
        const rel = relacion(p.id)
        return (
          <div key={p.id} className="card p-3.5 flex items-center gap-3">
            <Avatar nombre={p.nombre || p.usuario} foto={p.foto_url} tam={46} />
            <div className="flex-1 min-w-0">
              <p className="font-semibold truncate">{p.nombre || p.usuario}</p>
              <p className="text-[14px] truncate" style={{ color: 'var(--faint)' }}>
                @{p.usuario}
              </p>
            </div>
            {rel === 'amigo' ? (
              <span className="text-[14px] font-semibold" style={{ color: 'var(--in)' }}>
                Ya sois amigos
              </span>
            ) : rel === 'enviada' ? (
              <span className="text-[14px] font-semibold" style={{ color: 'var(--faint)' }}>
                Enviada
              </span>
            ) : (
              <Boton
                className="!min-h-10 px-3.5"
                onClick={async () => {
                  try {
                    const r = await enviarSolicitud(p)
                    avisar(r === 'aceptada' ? `Ahora eres amigo de ${p.nombre || p.usuario}` : 'Solicitud enviada')
                  } catch (e) {
                    avisar((e as Error).message)
                  }
                }}
              >
                {rel === 'recibida' ? 'Aceptar' : 'Agregar'}
              </Boton>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function CodigoQR({ texto }: { texto: string }) {
  const m = qr(texto)
  return (
    <svg viewBox={`-1 -1 ${m.length + 2} ${m.length + 2}`} className="w-full h-full" role="img" aria-label="Código QR para agregarte">
      <path d={qrSvgPath(m)} fill="#0b1026" shapeRendering="crispEdges" />
    </svg>
  )
}
