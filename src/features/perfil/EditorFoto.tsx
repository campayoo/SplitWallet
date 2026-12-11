/**
 * EditorFoto — elegir y encuadrar la foto de perfil.
 * Arrastra para mover, desliza para hacer zoom, gira de 90 en 90.
 * Se guarda como JPEG cuadrado de 480 px.
 */
import { useEffect, useRef, useState, type PointerEvent as PE } from 'react'
import { Camera, ImageIcon, RotateCw, Trash2 } from 'lucide-react'
import { Boton, Sheet } from '../../components/ui'
import { avisar } from '../../components/ui/feedback'

const VISOR = 260 // px del círculo
const SALIDA = 480

export function EditorFoto({ abierto, onCerrar, onGuardar, fotoGoogle, hayFoto }: { abierto: boolean; onCerrar: () => void; onGuardar: (foto: string | null) => Promise<void>; fotoGoogle?: string; hayFoto: boolean }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [zoom, setZoom] = useState(1)
  const [giro, setGiro] = useState(0)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [ocupado, setOcupado] = useState(false)
  const arrastre = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const camara = useRef<HTMLInputElement>(null)
  const galeria = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!abierto) {
      setImg(null)
      setZoom(1)
      setGiro(0)
      setPos({ x: 0, y: 0 })
    }
  }, [abierto])

  const cargar = (src: string) => {
    const i = new Image()
    i.crossOrigin = 'anonymous'
    i.onload = () => {
      setImg(i)
      setZoom(1)
      setGiro(0)
      setPos({ x: 0, y: 0 })
    }
    i.onerror = () => avisar('No se ha podido abrir esa imagen')
    i.src = src
  }
  const elegido = (f?: File) => {
    if (!f) return
    if (!f.type.startsWith('image/')) return avisar('Elige una imagen')
    cargar(URL.createObjectURL(f))
  }

  // Tamaño de la imagen para que cubra el círculo con zoom 1
  const girada = giro % 180 !== 0
  const ancho = img ? (girada ? img.naturalHeight : img.naturalWidth) : 1
  const alto = img ? (girada ? img.naturalWidth : img.naturalHeight) : 1
  const escalaBase = VISOR / Math.min(ancho, alto)
  const escala = escalaBase * zoom
  // Límite para que no quede hueco dentro del círculo
  const limX = Math.max(0, (ancho * escala - VISOR) / 2)
  const limY = Math.max(0, (alto * escala - VISOR) / 2)
  const acotar = (p: { x: number; y: number }) => ({ x: Math.max(-limX, Math.min(limX, p.x)), y: Math.max(-limY, Math.min(limY, p.y)) })
  const p = acotar(pos)

  const bajar = (e: PE) => {
    ;(e.target as Element).setPointerCapture(e.pointerId)
    arrastre.current = { x: e.clientX, y: e.clientY, px: p.x, py: p.y }
  }
  const mover = (e: PE) => {
    const a = arrastre.current
    if (a) setPos(acotar({ x: a.px + e.clientX - a.x, y: a.py + e.clientY - a.y }))
  }

  const guardar = async () => {
    if (!img) return
    setOcupado(true)
    try {
      const c = document.createElement('canvas')
      c.width = c.height = SALIDA
      const ctx = c.getContext('2d')!
      const k = SALIDA / VISOR
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, SALIDA, SALIDA)
      ctx.translate(SALIDA / 2 + p.x * k, SALIDA / 2 + p.y * k)
      ctx.rotate((giro * Math.PI) / 180)
      const s = escala * k
      ctx.drawImage(img, (-img.naturalWidth * s) / 2, (-img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s)
      let datos: string
      try {
        datos = c.toDataURL('image/jpeg', 0.86)
      } catch {
        // Imagen de otro dominio sin permiso para recortarla (p. ej. Google): se usa tal cual
        if (img.src !== fotoGoogle) throw new Error('No se ha podido recortar esa imagen')
        datos = fotoGoogle
      }
      await onGuardar(datos)
      onCerrar()
    } catch (e) {
      avisar((e as Error).message || 'No se ha podido guardar la foto')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Sheet
      abierto={abierto}
      onCerrar={onCerrar}
      titulo="Foto de perfil"
      pie={
        <Boton bloque onClick={guardar} disabled={!img || ocupado}>
          {ocupado ? 'Guardando…' : 'Guardar foto'}
        </Boton>
      }
    >
      <div className="space-y-4">
        <div
          className="relative mx-auto overflow-hidden rounded-[22px] touch-none select-none"
          style={{ height: VISOR + 40, background: '#0b1026', cursor: img ? 'grab' : 'default' }}
          onPointerDown={img ? bajar : undefined}
          onPointerMove={mover}
          onPointerUp={() => (arrastre.current = null)}
          onPointerCancel={() => (arrastre.current = null)}
        >
          {img ? (
            <>
              <img
                src={img.src}
                alt=""
                draggable={false}
                className="absolute left-1/2 top-1/2 max-w-none pointer-events-none"
                style={{
                  width: img.naturalWidth * escala,
                  height: img.naturalHeight * escala,
                  transform: `translate(-50%,-50%) translate(${p.x}px,${p.y}px) rotate(${giro}deg)`,
                }}
              />
              {/* Fuera del círculo, oscurecido */}
              <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(circle at 50% 50%, transparent ${VISOR / 2 - 1}px, rgba(11,16,38,.72) ${VISOR / 2}px)` }} />
              <div className="absolute left-1/2 top-1/2 rounded-full pointer-events-none" style={{ width: VISOR, height: VISOR, transform: 'translate(-50%,-50%)', boxShadow: '0 0 0 2px #fff' }} />
            </>
          ) : (
            <div className="absolute inset-0 grid place-items-center text-center px-8">
              <p className="text-[15px]" style={{ color: '#a6abd0' }}>
                Haz una foto o elige una de tu galería
              </p>
            </div>
          )}
        </div>

        {img && (
          <>
            <div className="flex items-center gap-3">
              <span className="text-[18px] font-bold" style={{ color: 'var(--faint)' }} aria-hidden>
                −
              </span>
              <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" className="flex-1 accent-[var(--text)]" />
              <span className="text-[18px] font-bold" style={{ color: 'var(--faint)' }} aria-hidden>
                +
              </span>
              <button onClick={() => setGiro((giro + 90) % 360)} className="flex items-center gap-1 px-3 min-h-9 rounded-full text-[14px] font-bold" style={{ background: 'var(--surface-2)' }}>
                <RotateCw size={15} /> Girar
              </button>
            </div>
            <p className="text-center text-[13.5px]" style={{ color: 'var(--faint)' }}>
              Arrastra la foto para encuadrarla
            </p>
          </>
        )}

        <div className={`grid gap-2 ${fotoGoogle ? 'grid-cols-3' : 'grid-cols-2'}`}>
          <Boton variante="secundario" onClick={() => camara.current?.click()}>
            <Camera size={18} /> Cámara
          </Boton>
          <Boton variante="secundario" onClick={() => galeria.current?.click()}>
            <ImageIcon size={18} /> Galería
          </Boton>
          {fotoGoogle && (
            <Boton variante="secundario" onClick={() => cargar(fotoGoogle)}>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
                <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8Z" />
                <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23Z" />
                <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8Z" />
                <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4Z" />
              </svg>
              Google
            </Boton>
          )}
        </div>
        {hayFoto && (
          <button
            onClick={async () => {
              await onGuardar(null)
              onCerrar()
            }}
            className="w-full flex items-center justify-center gap-2 min-h-11 text-[15px] font-semibold"
            style={{ color: 'var(--out)' }}
          >
            <Trash2 size={17} /> Quitar foto y usar iniciales
          </button>
        )}
        <input ref={camara} type="file" accept="image/*" capture="user" hidden onChange={(e) => elegido(e.target.files?.[0])} />
        <input ref={galeria} type="file" accept="image/*" hidden onChange={(e) => elegido(e.target.files?.[0])} />
      </div>
    </Sheet>
  )
}
