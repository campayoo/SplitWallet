/**
 * Navegación
 * - BarraNavegacion: barra inferior en móvil con el botón "+" en el centro
 * - BarraLateral: menú lateral en escritorio
 */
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
      className="flex-1 flex flex-col items-center justify-center gap-1 min-h-12 text-[11px] font-semibold"
      style={({ isActive }) => ({ color: isActive ? 'var(--text)' : 'var(--faint)' })}
    >
      {({ isActive }) => (
        <>
          <Icono size={23} strokeWidth={isActive ? 2.4 : 1.8} />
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

/** Logotipo: dos mitades de un ticket */
export function Logo({ tam = 34 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="12" fill="#16193A" />
      <path d="M10 12h9v16h-9a2 2 0 0 1-2-2v-3a3 3 0 0 0 0-6v-3a2 2 0 0 1 2-2z" fill="#14B88A" />
      <path d="M21 12h9a2 2 0 0 1 2 2v3a3 3 0 0 0 0 6v3a2 2 0 0 1-2 2h-9z" fill="#F4F6FF" />
    </svg>
  )
}
