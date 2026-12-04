/**
 * Pequeños efectos que hacen que la app se sienta nativa:
 * - vibrar(): respuesta háptica al guardar (Android; en iPhone no hace nada)
 * - useContador(): anima un número hasta su nuevo valor
 * - useTituloCompacto(): título pequeño arriba cuando el grande sale de la pantalla
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

const reducirMovimiento = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function vibrar(ms = 12): void {
  try {
    navigator.vibrate?.(ms)
  } catch {
    // Sin soporte: no pasa nada
  }
}

/** Devuelve un número que va de su valor anterior al nuevo en ~0,6 s */
export function useContador(objetivo: number, duracion = 650): number {
  const [valor, setValor] = useState(reducirMovimiento() ? objetivo : 0)
  const desde = useRef(valor)
  useEffect(() => {
    if (reducirMovimiento()) {
      setValor(objetivo)
      return
    }
    const inicio = performance.now()
    const origen = desde.current
    let frame = 0
    const paso = (t: number) => {
      const p = Math.min(1, (t - inicio) / duracion)
      const suave = 1 - Math.pow(1 - p, 3)
      const v = origen + (objetivo - origen) * suave
      desde.current = v
      setValor(v)
      if (p < 1) frame = requestAnimationFrame(paso)
    }
    frame = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(frame)
  }, [objetivo, duracion])
  return valor
}

// ---------- Título compacto ----------
let titulo: { texto: string; visible: boolean } = { texto: '', visible: false }
const oyentes = new Set<() => void>()

export function fijarTituloCompacto(texto: string, visible: boolean): void {
  if (titulo.texto === texto && titulo.visible === visible) return
  titulo = { texto, visible }
  oyentes.forEach((f) => f())
}

export function useTituloCompactoEstado() {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => titulo,
  )
}

/** Observa un elemento (el título grande) y muestra el compacto cuando deja de verse */
export function useTituloCompacto(texto: string) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(([e]) => fijarTituloCompacto(texto, !e.isIntersecting), {
      root: document.getElementById('contenido'),
      threshold: 0,
      rootMargin: '-8px 0px 0px 0px',
    })
    obs.observe(el)
    return () => {
      obs.disconnect()
      fijarTituloCompacto('', false)
    }
  }, [texto])
  return ref
}
