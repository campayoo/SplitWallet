/**
 * FotoTicket — añadir, ver y quitar la foto del ticket de un gasto.
 * Funciona en modo "borrador": la foto se guarda cuando se guarda el gasto.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Camera, X, Trash2, Maximize2 } from 'lucide-react'
import { comprimir } from '../../lib/adjuntos'

export type EstadoFoto = { tipo: 'sin-cambios' } | { tipo: 'nueva'; blob: Blob } | { tipo: 'quitar' }

interface Props {
  actual?: Blob // foto ya guardada (al editar)
  estado: EstadoFoto
  onCambiar: (e: EstadoFoto) => void
}

export function FotoTicket({ actual, estado, onCambiar }: Props) {
  const entrada = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [grande, setGrande] = useState(false)
  const [procesando, setProcesando] = useState(false)

  const blob = estado.tipo === 'nueva' ? estado.blob : estado.tipo === 'quitar' ? undefined : actual

  useEffect(() => {
    if (!blob) return setUrl(null)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])

  const elegir = async (archivo?: File) => {
    if (!archivo) return
    setProcesando(true)
    onCambiar({ tipo: 'nueva', blob: await comprimir(archivo) })
    setProcesando(false)
    if (entrada.current) entrada.current.value = ''
  }

  return (
    <>
      <input ref={entrada} type="file" accept="image/*" capture="environment" hidden onChange={(e) => elegir(e.target.files?.[0])} />
      {url ? (
        <div className="card p-2 flex items-center gap-3">
          <button type="button" onClick={() => setGrande(true)} className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0" aria-label="Ver la foto del ticket">
            <img src={url} alt="" className="w-full h-full object-cover" />
            <span className="absolute inset-0 grid place-items-center bg-black/25 text-white">
              <Maximize2 size={16} />
            </span>
          </button>
          <span className="flex-1 text-[15px] font-semibold">Foto del ticket</span>
          <button type="button" onClick={() => entrada.current?.click()} className="text-[15px] font-semibold px-3 min-h-10 rounded-xl" style={{ background: 'var(--surface-2)' }}>
            Cambiar
          </button>
          <button type="button" onClick={() => onCambiar({ tipo: 'quitar' })} aria-label="Quitar la foto" className="grid place-items-center w-10 h-10 rounded-xl" style={{ color: 'var(--out)' }}>
            <Trash2 size={18} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => entrada.current?.click()}
          className="w-full flex items-center justify-center gap-2 min-h-12 rounded-2xl text-[15px] font-semibold"
          style={{ border: '1.5px dashed var(--line)', color: 'var(--muted)' }}
        >
          <Camera size={19} /> {procesando ? 'Preparando la foto…' : 'Añadir foto del ticket'}
        </button>
      )}

      {grande &&
        url &&
        createPortal(
          <div className="fixed inset-0 z-[95] bg-black/90 grid place-items-center p-4 anim-fade" onClick={() => setGrande(false)} role="dialog" aria-label="Foto del ticket">
            <img src={url} alt="Foto del ticket" className="max-w-full max-h-full rounded-xl object-contain" />
            <button className="absolute top-4 right-4 safe-top grid place-items-center w-11 h-11 rounded-full bg-white/15 text-white" aria-label="Cerrar">
              <X size={22} />
            </button>
          </div>,
          document.body,
        )}
    </>
  )
}
