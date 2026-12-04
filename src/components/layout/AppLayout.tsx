/**
 * AppLayout — estructura de la app
 * - Móvil: contenido a pantalla completa + barra inferior con botón "+" central
 * - Escritorio (md+): barra lateral fija a la izquierda
 */
import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { BarraNavegacion, BarraLateral } from './BarraNavegacion'

export function AppLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return (
    <div className="h-full flex">
      <BarraLateral />
      <main
        key={pathname}
        id="contenido"
        className="flex-1 scroll-area safe-top pb-[calc(104px+env(safe-area-inset-bottom))] md:pb-10"
      >
        <div className="max-w-3xl xl:max-w-5xl mx-auto w-full px-4 sm:px-6 md:px-10">{children}</div>
      </main>
      <BarraNavegacion />
    </div>
  )
}

/** Cabecera grande de cada pantalla (estilo iOS) */
export function CabeceraPagina({ titulo, subtitulo, accion }: { titulo: string; subtitulo?: ReactNode; accion?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 pt-5 md:pt-10 pb-4">
      <div className="min-w-0">
        {subtitulo && (
          <p className="text-sm font-medium mb-0.5" style={{ color: 'var(--muted)' }}>
            {subtitulo}
          </p>
        )}
        <h1 className="text-[32px] md:text-4xl font-extrabold leading-tight truncate">{titulo}</h1>
      </div>
      {accion && <div className="shrink-0 pb-1">{accion}</div>}
    </header>
  )
}
