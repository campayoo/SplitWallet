/**
 * Deslizable — fila que se desliza a la izquierda para mostrar "Eliminar"
 * (como en Mail o WhatsApp). Un toque normal sigue funcionando como clic.
 */
import { useRef, useState, type ReactNode } from 'react'
import { Trash2 } from 'lucide-react'

const ANCHO = 88

export function Deslizable({ children, onEliminar, etiqueta = 'Eliminar' }: { children: ReactNode; onEliminar: () => void; etiqueta?: string }) {
  const [x, setX] = useState(0)
  const [arrastrando, setArrastrando] = useState(false)
  const inicio = useRef<{ x: number; y: number; base: number; horizontal: boolean | null } | null>(null)
  const movido = useRef(false)

  const abajo = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    inicio.current = { x: e.clientX, y: e.clientY, base: x, horizontal: null }
    movido.current = false
  }

  const mover = (e: React.PointerEvent) => {
    const i = inicio.current
    if (!i) return
    const dx = e.clientX - i.x
    const dy = e.clientY - i.y
    if (i.horizontal === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      i.horizontal = Math.abs(dx) > Math.abs(dy)
      if (i.horizontal) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    }
    if (!i.horizontal) return
    movido.current = true
    setArrastrando(true)
    setX(Math.max(-ANCHO * 1.4, Math.min(0, i.base + dx)))
  }

  const arriba = () => {
    if (inicio.current?.horizontal) setX((v) => (v < -ANCHO / 2 ? -ANCHO : 0))
    inicio.current = null
    setArrastrando(false)
  }

  return (
    <div className="relative overflow-hidden rounded-2xl">
      <button
        onClick={() => {
          setX(0)
          onEliminar()
        }}
        tabIndex={x === 0 ? -1 : 0}
        aria-hidden={x === 0}
        className="absolute inset-y-0 right-0 flex flex-col items-center justify-center gap-1 text-white text-[13.5px] font-semibold"
        style={{ width: ANCHO, background: 'var(--out)' }}
      >
        <Trash2 size={20} />
        {etiqueta}
      </button>
      <div
        onPointerDown={abajo}
        onPointerMove={mover}
        onPointerUp={arriba}
        onPointerCancel={arriba}
        onClickCapture={(e) => {
          // Si se ha deslizado, el clic no abre la edición
          if (movido.current || x !== 0) {
            e.stopPropagation()
            e.preventDefault()
            if (!movido.current) setX(0)
          }
          movido.current = false
        }}
        className="relative touch-pan-y"
        style={{
          transform: `translateX(${x}px)`,
          transition: arrastrando ? 'none' : 'transform .25s cubic-bezier(.2,.9,.25,1)',
          background: 'var(--surface)',
        }}
      >
        {children}
      </div>
    </div>
  )
}
