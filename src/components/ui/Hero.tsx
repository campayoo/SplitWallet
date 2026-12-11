/**
 * Piezas del estilo de la app:
 * - Hero: tarjeta de cabecera. Clara y muy legible por defecto; del color del grupo si se pasa «fondo»
 * - Hoja: contenido que va debajo de la cabecera
 * - CifraGrande: importe enorme con los céntimos más pequeños
 * - BotonAccion: botón redondo con texto debajo
 */
import type { CSSProperties, ReactNode } from 'react'
import { useAjustes } from '../../lib/ajustes'
import { obtenerAjustes } from '../../lib/ajustes'

export function Hero({
  children,
  fondo,
  luces = ['#2EE6A6', '#5B5BFF', '#2EE6A6'],
  className = '',
}: {
  children: ReactNode
  fondo?: string // color o degradado de fondo (por defecto, tinta)
  luces?: [string, string, string]
  className?: string
}) {
  return (
    <section
      className={`hero ${fondo ? 'color' : 'claro'} mt-[calc(env(safe-area-inset-top)+12px)] md:mt-8 pb-6 pt-4 md:pt-6 anim-hero ${className}`}
      style={{ ['--hero-fondo' as string]: fondo, ['--luz-1' as string]: luces[0], ['--luz-2' as string]: luces[1], ['--luz-3' as string]: luces[2] } as CSSProperties}
    >
      <div className="hero-luces" aria-hidden>
        <i />
        <i />
        <i />
      </div>
      {children}
    </section>
  )
}

export function Hoja({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`hoja space-y-4 entra ${className}`}>{children}</div>
}

/** 162,26 € -> "162" grande y ",26 €" pequeño */
export function CifraGrande({ valor, tam = 58, className = '', style }: { valor: number; tam?: number; className?: string; style?: CSSProperties }) {
  const { ocultarImportes, moneda } = useAjustes()
  if (ocultarImportes)
    return (
      <span className={`font-extrabold ${className}`} style={{ fontSize: tam, letterSpacing: '-0.04em', ...style }}>
        ••••
      </span>
    )
  const partes = new Intl.NumberFormat('es-ES', { style: 'currency', currency: moneda || obtenerAjustes().moneda }).formatToParts(valor)
  let entero = ''
  let resto = ''
  let enResto = false
  for (const p of partes) {
    if (p.type === 'decimal') enResto = true
    if (enResto || p.type === 'currency' || (p.type === 'literal' && entero)) {
      if (p.type === 'currency' && !enResto && !entero) entero += p.value
      else resto += p.value
    } else entero += p.value
  }
  return (
    <span className={`num font-extrabold leading-none whitespace-nowrap ${className}`} style={{ fontSize: tam, letterSpacing: '-0.045em', ...style }}>
      {entero}
      <span style={{ fontSize: tam * 0.54, letterSpacing: '-0.02em' }}>{resto}</span>
    </span>
  )
}

export function BotonAccion({ icono, texto, onClick, destacado }: { icono: ReactNode; texto: string; onClick: () => void; destacado?: boolean }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-2 text-[15px] font-bold transition active:scale-95 min-w-[68px]" style={{ color: 'var(--h-fg)' }}>
      <span
        className="grid place-items-center w-[54px] h-[54px] rounded-[18px] transition"
        style={destacado ? { background: 'var(--in)', color: '#fff' } : { background: 'var(--h-accion)', color: 'var(--h-accion-fg)' }}
      >
        {icono}
      </span>
      {texto}
    </button>
  )
}

/** Pastilla translúcida sobre la cabecera */
export function PastillaHero({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  const Tag = onClick ? 'button' : 'span'
  return (
    <Tag onClick={onClick} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[14.5px] font-bold" style={{ background: 'var(--h-chip)', color: 'var(--h-fg)' }}>
      {children}
    </Tag>
  )
}

/** Degradado de la cabecera de un grupo a partir de su color */
export function degradadoGrupo(color: string): string {
  return `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 45%, #2ee6a6))`
}
