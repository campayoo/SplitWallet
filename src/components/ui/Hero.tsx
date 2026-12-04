/**
 * Piezas del estilo de la app:
 * - Hero: cabecera oscura (o del color del grupo) con luces que se mueven despacio
 * - Hoja: contenido que se superpone a la cabecera con esquinas redondeadas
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
      className={`hero -mx-4 sm:-mx-6 md:mx-0 md:mt-8 md:rounded-[28px] pb-10 md:pb-8 pt-[calc(env(safe-area-inset-top)+14px)] md:pt-6 ${className}`}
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
  return <div className={`hoja -mx-4 px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0 space-y-4 ${className}`}>{children}</div>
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
    <button onClick={onClick} className="flex flex-col items-center gap-1.5 text-[12.5px] font-bold text-white transition active:scale-95 min-w-[64px]">
      <span
        className="grid place-items-center w-[52px] h-[52px] rounded-full"
        style={destacado ? { background: 'var(--color-mint)', color: '#06261c' } : { background: 'rgba(255,255,255,.16)', backdropFilter: 'blur(8px)' }}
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
    <Tag onClick={onClick} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-bold" style={{ background: 'rgba(255,255,255,.16)', backdropFilter: 'blur(8px)' }}>
      {children}
    </Tag>
  )
}

/** Degradado de la cabecera de un grupo a partir de su color */
export function degradadoGrupo(color: string): string {
  return `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 45%, #2ee6a6))`
}
