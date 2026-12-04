/**
 * Navegación
 * - BarraNavegacion: barra inferior en móvil con el botón "+" en el centro
 * - BarraLateral: menú lateral en escritorio
 */
import { useId } from 'react'
import { NavLink } from 'react-router-dom'
import { House, ReceiptText, Users, Settings, Plus, type LucideIcon } from 'lucide-react'
import { abrirHoja } from '../../lib/acciones'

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
      className="flex-1 flex flex-col items-center justify-center gap-0.5 min-h-12 text-[11px] font-semibold"
      style={({ isActive }) => ({ color: isActive ? 'var(--text)' : 'var(--faint)' })}
    >
      {({ isActive }) => (
        <>
          <span
            className="grid place-items-center w-14 h-8 rounded-full transition-colors duration-200"
            style={{ background: isActive ? 'color-mix(in srgb, var(--color-mint) 18%, transparent)' : 'transparent', color: isActive ? 'var(--in)' : undefined }}
          >
            <Icono size={22} strokeWidth={isActive ? 2.4 : 1.8} />
          </span>
          {etiqueta}
        </>
      )}
    </NavLink>
  )
}

export function BarraNavegacion() {
  return (
    <nav
      aria-label="Principal"
      className="md:hidden fixed bottom-0 inset-x-0 z-50 safe-bottom backdrop-blur-xl border-t"
      style={{ background: 'var(--nav)', borderColor: 'var(--line)' }}
    >
      <div className="flex items-center h-[68px] px-2 max-w-lg mx-auto">
        <Pestana {...PESTANAS[0]} />
        <Pestana {...PESTANAS[1]} />
        <div className="flex-1 flex justify-center">
          <button
            onClick={() => abrirHoja({ tipo: 'menu' })}
            aria-label="Añadir"
            className="grid place-items-center w-14 h-14 -mt-7 rounded-[20px] text-[#06261c] transition active:scale-90"
            style={{ background: 'var(--color-mint)', boxShadow: '0 10px 24px -6px rgba(20,184,138,.6), 0 0 0 5px var(--bg)' }}
          >
            <Plus size={28} strokeWidth={2.6} />
          </button>
        </div>
        <Pestana {...PESTANAS[2]} />
        <Pestana {...PESTANAS[3]} />
      </div>
    </nav>
  )
}

export function BarraLateral() {
  return (
    <aside className="hidden md:flex flex-col w-60 lg:w-64 shrink-0 border-r px-4 py-7 gap-1" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
      <div className="flex items-center gap-2.5 px-3 mb-7">
        <Logo />
        <span className="font-display text-xl font-extrabold tracking-tight">SplitWallet</span>
      </div>
      {PESTANAS.map(({ ruta, icono: Icono, etiqueta }) => (
        <NavLink
          key={ruta}
          to={ruta}
          end={ruta === '/'}
          className="flex items-center gap-3 px-3 min-h-11 rounded-xl text-[15px] font-semibold transition"
          style={({ isActive }) => ({
            background: isActive ? 'var(--surface-2)' : 'transparent',
            color: isActive ? 'var(--text)' : 'var(--muted)',
          })}
        >
          <Icono size={20} />
          {etiqueta}
        </NavLink>
      ))}
      <button
        onClick={() => abrirHoja({ tipo: 'menu' })}
        className="mt-6 flex items-center justify-center gap-2 min-h-12 rounded-2xl font-bold text-[#06261c] transition active:scale-[.98]"
        style={{ background: 'var(--color-mint)' }}
      >
        <Plus size={20} strokeWidth={2.6} /> Añadir
      </button>
    </aside>
  )
}

/** Logotipo: un ticket que se parte en dos (lo tuyo y lo del grupo) */
export function Logo({ tam = 34 }: { tam?: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={tam} height={tam} viewBox="0 0 512 512" aria-hidden className="shrink-0">
      <defs>
        <mask id={`m${id}`}>
          <rect width="512" height="512" fill="#fff" />
          <circle cx="256" cy="148" r="20" fill="#000" />
          <circle cx="256" cy="364" r="20" fill="#000" />
        </mask>
        <clipPath id={`i${id}`}>
          <rect width="250" height="512" />
        </clipPath>
        <clipPath id={`d${id}`}>
          <rect x="262" width="250" height="512" />
        </clipPath>
      </defs>
      <rect width="512" height="512" rx="116" fill="#16193A" />
      <g transform="translate(256 256) scale(1.14) translate(-268 -256)">
        <g mask={`url(#m${id})`}>
          <rect x="112" y="148" width="288" height="216" rx="34" fill="#14B88A" clipPath={`url(#i${id})`} />
        </g>
        <g transform="rotate(9 262 364) translate(10 -6)">
          <g mask={`url(#m${id})`} clipPath={`url(#d${id})`}>
            <rect x="112" y="148" width="288" height="216" rx="34" fill="#F4F6FF" />
            <rect x="296" y="214" width="70" height="14" rx="7" fill="#16193A" opacity=".22" />
            <rect x="296" y="248" width="50" height="14" rx="7" fill="#16193A" opacity=".22" />
            <rect x="296" y="282" width="70" height="14" rx="7" fill="#16193A" opacity=".22" />
          </g>
        </g>
        <line x1="256" y1="176" x2="256" y2="336" stroke="#F4F6FF" strokeWidth="5" strokeDasharray="12 12" strokeLinecap="round" opacity=".35" />
      </g>
    </svg>
  )
}
