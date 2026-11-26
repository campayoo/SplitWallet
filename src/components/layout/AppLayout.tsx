/**
 * AppLayout.tsx — Layout responsivo adaptado para móvil y ordenador
 */
import type { ReactNode } from 'react'
import { BarraNavegacion } from './BarraNavegacion'
import { Cabecera } from './Cabecera'

interface AppLayoutProps {
  children: ReactNode
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="flex flex-col h-full" style={{ backgroundColor: 'var(--color-bg-primary)' }}>
      {/* Cabecera superior (adaptada tanto para móvil como escritorio) */}
      <Cabecera />

      {/* Contenedor principal con límite de ancho responsivo y centrado */}
      <main
        className="flex-1 overflow-y-auto pb-20 md:pb-8 scroll-container"
        style={{ backgroundColor: 'var(--color-bg-secondary)' }}
      >
        <div className="max-w-5xl mx-auto w-full">
          {children}
        </div>
      </main>

      {/* Barra inferior exclusiva de móviles (oculta en md:flex) */}
      <BarraNavegacion />
    </div>
  )
}
