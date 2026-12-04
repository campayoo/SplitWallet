/**
 * Avisos (toasts) con opción de deshacer y diálogo de confirmación.
 * Se usan desde cualquier sitio: avisar('Gasto guardado') / await confirmar({...})
 */
import { useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Boton } from './index'
import { vibrar } from '../../lib/efectos'

// ---------- Toasts ----------
interface Aviso {
  id: number
  texto: string
  deshacer?: () => void
}

let avisos: Aviso[] = []
const oyentes = new Set<() => void>()
const emitir = () => oyentes.forEach((f) => f())
const suscribir = (f: () => void) => {
  oyentes.add(f)
  return () => oyentes.delete(f)
}

export function avisar(texto: string, deshacer?: () => void): void {
  vibrar()
  const id = Date.now() + Math.random()
  avisos = [...avisos.slice(-1), { id, texto, deshacer }]
  emitir()
  setTimeout(() => {
    avisos = avisos.filter((a) => a.id !== id)
    emitir()
  }, deshacer ? 5000 : 2600)
}

export function Avisos() {
  const lista = useSyncExternalStore(suscribir, () => avisos)
  return createPortal(
    <div className="fixed left-0 right-0 z-[80] pointer-events-none bottom-[calc(96px+env(safe-area-inset-bottom))] md:bottom-8" aria-live="polite">
      {lista.map((a) => (
        <div
          key={a.id}
          className="anim-toast pointer-events-auto absolute left-1/2 -translate-x-1/2 bottom-0 flex items-center gap-4 pl-4 pr-2 min-h-12 rounded-2xl text-[15px] font-medium whitespace-nowrap"
          style={{ background: '#16193a', color: '#fff', boxShadow: '0 10px 30px rgba(0,0,0,.3)' }}
        >
          <span className="py-3">{a.texto}</span>
          {a.deshacer ? (
            <button
              className="font-bold px-3 min-h-10 rounded-xl"
              style={{ color: '#3fd9a8' }}
              onClick={() => {
                a.deshacer?.()
                avisos = avisos.filter((x) => x.id !== a.id)
                emitir()
              }}
            >
              Deshacer
            </button>
          ) : (
            <span className="w-2" />
          )}
        </div>
      ))}
    </div>,
    document.body,
  )
}

// ---------- Confirmación ----------
interface Peticion {
  titulo: string
  texto: string
  confirmar: string
  peligro?: boolean
  resolver: (ok: boolean) => void
}

let peticion: Peticion | null = null
const oyentesC = new Set<() => void>()

export function confirmar(opciones: Omit<Peticion, 'resolver'>): Promise<boolean> {
  return new Promise((resolver) => {
    peticion = { ...opciones, resolver }
    oyentesC.forEach((f) => f())
  })
}

function cerrar(ok: boolean) {
  peticion?.resolver(ok)
  peticion = null
  oyentesC.forEach((f) => f())
}

export function Confirmaciones() {
  const p = useSyncExternalStore(
    (f) => {
      oyentesC.add(f)
      return () => oyentesC.delete(f)
    },
    () => peticion,
  )
  if (!p) return null
  return createPortal(
    <div className="fixed inset-0 z-[90] grid place-items-center p-6">
      <div className="absolute inset-0 bg-[#0b0d20]/55 anim-fade" onClick={() => cerrar(false)} />
      <div role="alertdialog" aria-label={p.titulo} className="relative w-full max-w-sm rounded-3xl p-6 space-y-4 anim-fade" style={{ background: 'var(--bg)' }}>
        <h2 className="text-xl font-bold">{p.titulo}</h2>
        <p className="text-[15px]" style={{ color: 'var(--muted)' }}>
          {p.texto}
        </p>
        <div className="flex gap-2 pt-1">
          <Boton variante="secundario" bloque onClick={() => cerrar(false)}>
            Cancelar
          </Boton>
          <Boton
            bloque
            autoFocus
            onClick={() => cerrar(true)}
            style={p.peligro ? { background: 'var(--out)', color: '#fff' } : undefined}
          >
            {p.confirmar}
          </Boton>
        </div>
      </div>
    </div>,
    document.body,
  )
}
