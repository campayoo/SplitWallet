/**
 * BotonFlotanteAccion.tsx
 * Botón flotante redondo (FAB) para añadir rápidamente un nuevo movimiento.
 * Situado fijamente por encima de la barra de navegación inferior.
 */
import { Plus } from 'lucide-react'

interface BotonFlotanteAccionProps {
  onClick: () => void
  etiqueta?: string
}

export function BotonFlotanteAccion({ onClick, etiqueta = 'Nuevo movimiento' }: BotonFlotanteAccionProps) {
  return (
    <button
      onClick={onClick}
      aria-label={etiqueta}
      className="fixed right-5 bottom-20 z-40 w-14 h-14 rounded-full shadow-xl flex items-center justify-center text-white transition-all active:scale-90 hover:scale-105"
      style={{
        backgroundColor: '#6366f1',
        boxShadow: '0 8px 24px rgba(99, 102, 241, 0.4)',
      }}
    >
      <Plus size={28} strokeWidth={2.5} />
    </button>
  )
}
