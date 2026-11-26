/**
 * BarraNavegacion.tsx — Navegación inferior
 * Se oculta automáticamente en pantallas de escritorio (md:hidden)
 * donde la navegación ya está presente en la barra superior.
 */
import { useLocation, useNavigate } from 'react-router-dom'
import { Home, Receipt, Users, Settings } from 'lucide-react'

const PESTANAS = [
  { ruta: '/', icono: Home, etiqueta: 'Inicio' },
  { ruta: '/personal', icono: Receipt, etiqueta: 'Personal' },
  { ruta: '/grupos', icono: Users, etiqueta: 'Grupos' },
  { ruta: '/ajustes', icono: Settings, etiqueta: 'Ajustes' },
] as const

export function BarraNavegacion() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <nav
      className="md:hidden safe-area-bottom fixed bottom-0 left-0 right-0 z-50 backdrop-blur-lg border-t"
      style={{
        backgroundColor: 'var(--color-nav-bg)',
        borderColor: 'var(--color-nav-border)',
      }}
    >
      <div className="flex justify-around items-center h-16 max-w-lg mx-auto">
        {PESTANAS.map((pestana) => {
          const estaActiva = location.pathname === pestana.ruta
          const Icono = pestana.icono

          return (
            <button
              key={pestana.ruta}
              onClick={() => navigate(pestana.ruta)}
              className="flex flex-col items-center justify-center gap-0.5 min-w-[64px] min-h-[44px] transition-colors duration-200"
              aria-label={pestana.etiqueta}
              aria-current={estaActiva ? 'page' : undefined}
              style={{
                color: estaActiva ? '#6366f1' : 'var(--color-text-tertiary)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <Icono size={22} strokeWidth={estaActiva ? 2.5 : 1.5} />
              <span className="text-[11px] font-medium">{pestana.etiqueta}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
