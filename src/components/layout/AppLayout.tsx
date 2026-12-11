/**
 * AppLayout — estructura de la app
 * - Móvil: la página entera hace scroll (como una app nativa) + barra inferior
 * - Escritorio (md+): barra lateral fija a la izquierda
 * - Al hacer scroll, el título grande se convierte en una barra compacta (estilo iOS)
 */
import { useEffect, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { BarraNavegacion, BarraLateral } from './BarraNavegacion'
import { useTituloCompacto, useTituloCompactoEstado } from '../../lib/efectos'

export function AppLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  // la página entera hace scroll: al cambiar de pantalla se vuelve arriba
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }) }, [pathname])
  return (
    <div className="min-h-dvh flex">
      <BarraLateral />
      <BarraCompacta />
      <main key={pathname} id="contenido" className="flex-1 min-w-0 pb-[calc(110px+env(safe-area-inset-bottom))] md:pb-10">
        <div className="max-w-3xl xl:max-w-5xl mx-auto w-full px-4 sm:px-6 md:px-10 anim-pagina">{children}</div>
      </main>
      <BarraNavegacion />
    </div>
  )
}

function BarraCompacta() {
  const { texto, visible } = useTituloCompactoEstado()
  return (
    <div
      aria-hidden
      className="fixed top-0 left-0 right-0 md:left-60 lg:left-64 z-40 safe-top backdrop-blur-xl border-b transition-[opacity,transform] duration-200 pointer-events-none"
      style={{
        background: 'var(--nav)',
        borderColor: 'var(--line)',
        opacity: visible ? 1 : 0,
        transform: visible ? 'none' : 'translateY(-6px)',
      }}
    >
      <p className="h-12 grid place-items-center font-bold text-[16px]">{texto}</p>
    </div>
  )
}

/** Cabecera grande de cada pantalla (estilo iOS) */
export function CabeceraPagina({ titulo, subtitulo, accion }: { titulo: string; subtitulo?: ReactNode; accion?: ReactNode }) {
  const ref = useTituloCompacto(titulo)
  return (
    <header className="flex items-end justify-between gap-3 pt-[calc(env(safe-area-inset-top)+20px)] md:pt-10 pb-4">
      <div className="min-w-0">
        {subtitulo && (
          <p className="text-[15px] font-medium mb-0.5" style={{ color: 'var(--muted)' }}>
            {subtitulo}
          </p>
        )}
        <h1 ref={ref} className="text-[32px] md:text-4xl font-extrabold leading-tight truncate">
          {titulo}
        </h1>
      </div>
      {accion && <div className="shrink-0 pb-1">{accion}</div>}
    </header>
  )
}
