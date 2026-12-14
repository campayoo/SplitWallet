/**
 * Navegación
 * - BarraNavegacion: barra inferior en móvil con el botón "+" en el centro
 * - BarraLateral: menú lateral en escritorio
 */
import { useId } from 'react'
import { NavLink } from 'react-router-dom'
import { House, ReceiptText, Users, Settings, Plus, UserRound, type LucideIcon } from 'lucide-react'
import { abrirHoja } from '../../lib/acciones'
import { useUsuario } from '../../lib/cuenta'
import { usePerfil } from '../../lib/perfil'
import { useAmigos } from '../../lib/amigos'
import { useSync } from '../../lib/sync'
import { Avatar } from '../ui'

const PESTANAS: { ruta: string; icono: LucideIcon; etiqueta: string }[] = [
  { ruta: '/', icono: House, etiqueta: 'Inicio' },
  { ruta: '/personal', icono: ReceiptText, etiqueta: 'Personal' },
  { ruta: '/grupos', icono: Users, etiqueta: 'Grupos' },
  { ruta: '/ajustes', icono: Settings, etiqueta: 'Ajustes' },
]

function Pestana({ ruta, icono: Icono, etiqueta }: (typeof PESTANAS)[number]) {
  return (
    <NavLink
      to={ruta}
      end={ruta === '/'}
      className="flex-1 flex flex-col items-center justify-center gap-1 min-h-12 text-[14px] font-bold transition-colors"
      style={({ isActive }) => ({ color: isActive ? 'var(--text)' : 'var(--faint)' })}
    >
      {({ isActive }) => (
        <>
          <Icono size={23} strokeWidth={isActive ? 2.5 : 1.9} />
          {etiqueta}
        </>
      )}
    </NavLink>
  )
}

export function BarraNavegacion() {
  return (
    <nav aria-label="Principal" className="md:hidden fixed bottom-0 inset-x-0 z-50 nav-inferior backdrop-blur-xl border-t" style={{ background: 'var(--nav)', borderColor: 'var(--line)' }}>
      <div className="flex items-center h-[58px] px-2 max-w-lg mx-auto">
        {PESTANAS.map((p) => (
          <Pestana key={p.ruta} {...p} />
        ))}
      </div>
    </nav>
  )
}

export function BarraLateral() {
  const usuario = useUsuario()
  const perfil = usePerfil()
  const sync = useSync()
  const solicitudes = useAmigos().lista.filter((r) => r.tipo === 'recibida').length
  const items: { ruta: string; icono: LucideIcon; etiqueta: string; aviso?: number }[] = [
    ...PESTANAS.slice(0, 3),
    ...(usuario ? [{ ruta: '/perfil/amigos', icono: UserRound, etiqueta: 'Amigos', aviso: solicitudes }] : []),
    PESTANAS[3],
  ]
  const nombre = perfil.nombre || usuario?.nombre || 'Tu perfil'
  return (
    <aside className="hidden md:flex flex-col w-60 lg:w-64 shrink-0 border-r px-4 pt-6 pb-4 gap-1 sticky top-0 h-dvh overflow-y-auto" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
      <NavLink to="/" className="flex items-center gap-2.5 px-2 mb-7" aria-label="SplitWallet, ir al inicio">
        <Logo tam={38} />
        <span className="font-display text-[20px] font-extrabold tracking-tight">SplitWallet</span>
      </NavLink>
      {items.map(({ ruta, icono: Icono, etiqueta, aviso }) => (
        <NavLink
          key={ruta}
          to={ruta}
          end={ruta === '/'}
          className="group flex items-center gap-3 px-3 min-h-11 rounded-xl text-[15px] font-semibold transition hover:bg-[var(--surface-2)]"
          style={({ isActive }) => (isActive ? { background: 'var(--accent-bg)', color: 'var(--accent-fg)' } : { color: 'var(--muted)' })}
        >
          <Icono size={20} />
          <span className="flex-1">{etiqueta}</span>
          {!!aviso && (
            <span className="min-w-5 h-5 px-1.5 grid place-items-center rounded-full text-[12px] font-bold text-white" style={{ background: 'var(--out)' }}>
              {aviso}
            </span>
          )}
        </NavLink>
      ))}
      <button
        onClick={() => abrirHoja({ tipo: 'menu' })}
        title="Atajo: tecla N"
        className="mt-5 flex items-center justify-center gap-2 min-h-12 rounded-2xl font-bold text-[#06261c] transition hover:brightness-105 active:scale-[.98]"
        style={{ background: 'var(--color-mint)', boxShadow: '0 10px 24px -14px rgba(46,230,166,.9)' }}
      >
        <Plus size={20} strokeWidth={2.6} /> Añadir
        <kbd className="ml-1 px-1.5 rounded-md text-[12px] font-bold" style={{ background: 'rgba(6,38,28,.14)' }}>
          N
        </kbd>
      </button>

      {/* Tú: foto, nombre y estado de la sincronización */}
      <NavLink
        to="/perfil"
        className="mt-auto flex items-center gap-3 p-2.5 rounded-2xl transition hover:brightness-[.98]"
        style={({ isActive }) => ({ background: 'var(--surface-2)', boxShadow: isActive ? 'inset 0 0 0 2px var(--text)' : undefined })}
      >
        <Avatar nombre={nombre} foto={perfil.foto} tam={40} />
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-[15px] truncate">{nombre}</span>
          <span className="flex items-center gap-1.5 text-[13px] truncate" style={{ color: usuario ? (sync.fase === 'error' ? 'var(--out)' : 'var(--in)') : 'var(--faint)' }}>
            {usuario && <span className={`w-2 h-2 rounded-full shrink-0 ${sync.fase === 'sincronizando' ? 'animate-pulse' : ''}`} style={{ background: 'currentColor' }} />}
            {usuario ? (sync.fase === 'sincronizando' ? 'Sincronizando…' : sync.fase === 'error' ? 'Sin sincronizar' : 'Sincronizado') : 'Iniciar sesión'}
          </span>
        </span>
      </NavLink>
    </aside>
  )
}

/** Logotipo: un ticket que se parte en dos (lo tuyo y lo del grupo) */
export function Logo({ tam = 34 }: { tam?: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={tam} height={tam} viewBox="0 0 512 512" aria-hidden className="shrink-0">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1c2150" />
          <stop offset="1" stopColor="#0b1026" />
        </linearGradient>
        <mask id={`m${id}`}>
          <rect width="512" height="512" fill="#fff" />
          <circle cx="256" cy="130" r="26" fill="#000" />
          <circle cx="256" cy="382" r="26" fill="#000" />
        </mask>
      </defs>
      <rect width="512" height="512" rx="112" fill={`url(#g${id})`} />
      <g mask={`url(#m${id})`}>
        <path d="M96 170a40 40 0 0 1 40-40h112v252H136a40 40 0 0 1-40-40z" fill="#2EE6A6" />
      </g>
      <g transform="rotate(10 264 382)">
        <g mask={`url(#m${id})`}>
          <path d="M264 130h112a40 40 0 0 1 40 40v172a40 40 0 0 1-40 40H264z" fill="#F4F6FF" />
        </g>
        <rect x="300" y="200" width="78" height="20" rx="10" fill="#0b1026" opacity=".25" />
        <rect x="300" y="246" width="56" height="20" rx="10" fill="#0b1026" opacity=".25" />
        <rect x="300" y="292" width="78" height="20" rx="10" fill="#0b1026" opacity=".25" />
      </g>
    </svg>
  )
}
