/**
 * Cabecera.tsx — Barra superior adaptada para móvil y escritorio
 * 
 * En escritorio:
 * - Muestra logo y nombre
 * - Muestra enlaces de navegación directos estilo web/SaaS
 * - Botón de tema o acceso rápido
 * 
 * En móvil:
 * - Se mantiene compacta y respetando el safe area del notch
 */
import { useLocation, useNavigate } from 'react-router-dom'
import { Wallet, Home, Receipt, Users, Settings } from 'lucide-react'

const ENLACES_NAV = [
  { ruta: '/', icono: Home, etiqueta: 'Inicio' },
  { ruta: '/personal', icono: Receipt, etiqueta: 'Personal' },
  { ruta: '/grupos', icono: Users, etiqueta: 'Grupos' },
  { ruta: '/ajustes', icono: Settings, etiqueta: 'Ajustes' },
]

export function Cabecera() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <header
      className="safe-area-top sticky top-0 z-50 backdrop-blur-lg border-b transition-colors"
      style={{
        backgroundColor: 'var(--color-nav-bg)',
        borderColor: 'var(--color-border)',
      }}
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between px-4 sm:px-6 h-14">
        {/* Logo y Nombre */}
        <div
          onClick={() => navigate('/')}
          className="flex items-center gap-2.5 cursor-pointer select-none"
        >
          <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs">
            <Wallet size={18} />
          </div>
          <div>
            <span className="text-base font-extrabold tracking-tight" style={{ color: 'var(--color-text-primary)' }}>
              SplitWallet
            </span>
            <span className="hidden sm:inline-block ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              PWA & Desktop
            </span>
          </div>
        </div>

        {/* Navegación para pantallas de escritorio (sm y superiores) */}
        <nav className="hidden md:flex items-center gap-1">
          {ENLACES_NAV.map((item) => {
            const activo = location.pathname === item.ruta
            const Icono = item.icono

            return (
              <button
                key={item.ruta}
                onClick={() => navigate(item.ruta)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  activo
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icono size={16} />
                {item.etiqueta}
              </button>
            )
          })}
        </nav>
      </div>
    </header>
  )
}
