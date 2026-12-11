/**
 * Sheet — hoja inferior en móvil, diálogo centrado en escritorio.
 * Cierra con Escape, tocando fuera o con el botón X.
 */
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

interface SheetProps {
  abierto: boolean
  onCerrar: () => void
  titulo: string
  children: ReactNode
  pie?: ReactNode // Zona fija inferior (botón principal)
  ancho?: 'normal' | 'ancho'
  acento?: string // Color de la franja superior (p. ej. al editar)
  etiqueta?: ReactNode // Chip junto al título (p. ej. "Editando")
}

export function Sheet({ abierto, onCerrar, titulo, children, pie, ancho = 'normal', acento, etiqueta }: SheetProps) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    const alPulsar = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    document.addEventListener('keydown', alPulsar)
    panel.current?.focus()
    // con la hoja abierta, la página de detrás no se mueve
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', alPulsar)
      document.body.style.overflow = antes
    }
  }, [abierto, onCerrar])

  if (!abierto) return null

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end md:items-center justify-center">
      <div className="absolute inset-0 bg-[#0b0d20]/55 backdrop-blur-[2px] anim-fade" onClick={onCerrar} />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={`relative w-full ${ancho === 'ancho' ? 'md:max-w-2xl' : 'md:max-w-lg'} max-h-[92dvh] flex flex-col rounded-t-[28px] md:rounded-[28px] anim-sheet outline-none overflow-hidden`}
        style={{ background: 'var(--bg)', boxShadow: '0 -10px 40px rgba(0,0,0,.25)' }}
      >
        {acento && <div className="absolute top-0 inset-x-0 h-1.5" style={{ background: acento }} aria-hidden />}
        <div className="md:hidden mx-auto mt-2.5 h-1.5 w-10 rounded-full" style={{ background: 'var(--line)' }} />
        <header className="flex items-center justify-between gap-3 px-5 pt-3 pb-2 md:pt-5">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-xl font-bold truncate">{titulo}</h2>
            {etiqueta}
          </div>
          <button
            onClick={onCerrar}
            aria-label="Cerrar"
            className="grid place-items-center w-9 h-9 rounded-full shrink-0"
            style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
          >
            <X size={18} />
          </button>
        </header>
        <div className="scroll-area px-5 pb-4 flex-1">{children}</div>
        {pie && (
          <div className="px-5 pt-2 pb-4 safe-bottom md:pb-5 border-t" style={{ borderColor: 'var(--line)' }}>
            {pie}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
