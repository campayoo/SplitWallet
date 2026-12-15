/**
 * AvisoCookies — aviso informativo la primera vez que se abre la app.
 * No hay cookies ni rastreo: solo almacenamiento imprescindible, exento de consentimiento
 * (art. 22.2 LSSI), así que basta con informar y no hay nada que aceptar o rechazar.
 */
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Cookie } from 'lucide-react'

const CLAVE = 'splitwallet:aviso-cookies'

function visto(): boolean {
  try {
    return localStorage.getItem(CLAVE) === '1'
  } catch {
    return true
  }
}

export function AvisoCookies() {
  const [oculto, setOculto] = useState(visto)
  const { pathname } = useLocation()
  if (oculto || pathname === '/privacidad') return null
  const cerrar = () => {
    try {
      localStorage.setItem(CLAVE, '1')
    } catch {
      /* sin almacenamiento: se cierra solo para esta visita */
    }
    setOculto(true)
  }
  return (
    <aside
      role="region"
      aria-label="Aviso sobre cookies"
      className="fixed z-[45] left-3 right-3 bottom-[calc(84px+env(safe-area-inset-bottom))] md:left-auto md:right-6 md:bottom-6 md:w-[380px] card p-4 flex gap-3 items-start anim-pagina"
      style={{ boxShadow: '0 18px 40px -18px rgba(11,16,38,.45)' }}
    >
      <span className="grid place-items-center w-10 h-10 rounded-[12px] shrink-0" style={{ background: 'var(--surface-2)', color: 'var(--text)' }}>
        <Cookie size={20} />
      </span>
      <div className="flex-1 min-w-0 space-y-2.5">
        <p className="text-[14.5px] leading-snug" style={{ color: 'var(--muted)' }}>
          <b style={{ color: 'var(--text)' }}>Sin cookies ni rastreo.</b> SplitWallet solo guarda en tu navegador lo necesario para funcionar.{' '}
          <a href="/privacidad#cookies" className="underline font-semibold" style={{ color: 'var(--text)' }}>
            Qué se guarda
          </a>
        </p>
        <button onClick={cerrar} className="min-h-10 px-4 rounded-[12px] text-[14.5px] font-bold" style={{ background: 'var(--accent-bg)', color: 'var(--accent-fg)' }}>
          Entendido
        </button>
      </div>
    </aside>
  )
}
