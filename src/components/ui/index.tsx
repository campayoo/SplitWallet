/**
 * Piezas de interfaz reutilizables.
 */
import type { ReactNode, ButtonHTMLAttributes } from 'react'
import { useAjustes } from '../../lib/ajustes'
import { dinero } from '../../lib/dinero'

export { Sheet } from './Sheet'

// ---------- Botón ----------
type Variante = 'primario' | 'secundario' | 'peligro' | 'fantasma'

const ESTILOS: Record<Variante, React.CSSProperties> = {
  primario: { background: 'var(--color-ink)', color: '#fff' },
  secundario: { background: 'var(--surface-2)', color: 'var(--text)' },
  peligro: { background: 'color-mix(in srgb, var(--out) 14%, transparent)', color: 'var(--out)' },
  fantasma: { background: 'transparent', color: 'var(--muted)' },
}

export function Boton({
  variante = 'primario',
  bloque,
  className = '',
  style,
  children,
  ...resto
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; bloque?: boolean }) {
  return (
    <button
      {...resto}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl px-4 min-h-12 text-[15px] font-semibold transition active:scale-[.98] disabled:opacity-45 disabled:active:scale-100 ${
        variante === 'primario' ? 'dark:!bg-[var(--color-mint)] dark:!text-[#06261c]' : ''
      } ${bloque ? 'w-full' : ''} ${className}`}
      style={{ ...ESTILOS[variante], ...style }}
    >
      {children}
    </button>
  )
}

// ---------- Selector segmentado ----------
export function Segmentado<T extends string>({
  opciones,
  valor,
  onCambiar,
  etiqueta,
}: {
  opciones: { valor: T; texto: string; icono?: ReactNode }[]
  valor: T
  onCambiar: (v: T) => void
  etiqueta: string
}) {
  return (
    <div role="tablist" aria-label={etiqueta} className="flex p-1 rounded-2xl gap-1" style={{ background: 'var(--surface-2)' }}>
      {opciones.map((o) => {
        const activa = o.valor === valor
        return (
          <button
            key={o.valor}
            type="button"
            role="tab"
            aria-selected={activa}
            onClick={() => onCambiar(o.valor)}
            className="flex-1 flex items-center justify-center gap-1.5 min-h-10 rounded-xl text-[15px] font-semibold transition"
            style={{
              background: activa ? 'var(--surface)' : 'transparent',
              color: activa ? 'var(--text)' : 'var(--muted)',
              boxShadow: activa ? '0 1px 3px rgba(0,0,0,.08)' : undefined,
            }}
          >
            {o.icono}
            {o.texto}
          </button>
        )
      })}
    </div>
  )
}

// ---------- Importe ----------
/** Muestra un importe con el formato de la moneda elegida. Respeta "ocultar importes". */
export function Importe({
  valor,
  tono,
  signo,
  className = '',
}: {
  valor: number
  tono?: 'in' | 'out' | 'auto'
  signo?: boolean
  className?: string
}) {
  const { ocultarImportes } = useAjustes()
  const color =
    tono === 'in' ? 'var(--in)' : tono === 'out' ? 'var(--out)' : tono === 'auto' ? (valor >= 0 ? 'var(--in)' : 'var(--out)') : undefined
  return (
    <span className={`num ${className}`} style={color ? { color } : undefined}>
      {ocultarImportes ? '•••,•• €' : dinero(valor, { signo })}
    </span>
  )
}

// ---------- Título de sección ----------
export function TituloSeccion({ children, accion }: { children: ReactNode; accion?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-2 mb-2.5 px-1">
      <h3 className="text-[17px] font-bold">{children}</h3>
      {accion}
    </div>
  )
}

export function Enlace({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="text-[15px] font-semibold min-h-9 px-1" style={{ color: 'var(--in)' }}>
      {children}
    </button>
  )
}

// ---------- Vacío ----------
export function Vacio({ icono, titulo, texto, accion }: { icono: ReactNode; titulo: string; texto: string; accion?: ReactNode }) {
  return (
    <div className="card px-6 py-9 text-center flex flex-col items-center gap-2.5">
      <div className="grid place-items-center w-14 h-14 rounded-2xl" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
        {icono}
      </div>
      <p className="font-bold text-[17px]">{titulo}</p>
      <p className="text-[15px] max-w-xs" style={{ color: 'var(--muted)' }}>
        {texto}
      </p>
      {accion && <div className="pt-2">{accion}</div>}
    </div>
  )
}

// ---------- Barra de progreso ----------
export function Progreso({ valor, color, alto = 8 }: { valor: number; color: string; alto?: number }) {
  return (
    <div className="w-full rounded-full overflow-hidden" style={{ height: alto, background: 'var(--surface-2)' }}>
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${Math.max(0, Math.min(100, valor))}%`, background: color }}
      />
    </div>
  )
}

// ---------- Etiqueta de campo ----------
export function Campo({ etiqueta, children, ayuda }: { etiqueta: string; children: ReactNode; ayuda?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-[15px] font-semibold" style={{ color: 'var(--muted)' }}>
        {etiqueta}
      </span>
      {children}
      {ayuda && (
        <span className="block text-[13.5px]" style={{ color: 'var(--faint)' }}>
          {ayuda}
        </span>
      )}
    </label>
  )
}

// ---------- Avatar con iniciales ----------
const COLORES_AVATAR = ['#14B88A', '#F2545B', '#6366F1', '#F5B82E', '#0EA5E9', '#A855F7', '#EC4899', '#84CC16']

export function colorDe(texto: string): string {
  let h = 0
  for (const c of texto) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return COLORES_AVATAR[h % COLORES_AVATAR.length]
}

export function Avatar({ nombre, tam = 36, borde, foto }: { nombre: string; tam?: number; borde?: string; foto?: string | null }) {
  const iniciales = nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
  const estilo = { width: tam, height: tam, boxShadow: borde ? `0 0 0 2px ${borde}` : undefined }
  if (foto) {
    return <img src={foto} alt="" aria-hidden loading="lazy" decoding="async" referrerPolicy="no-referrer" className="inline-block rounded-full object-cover shrink-0" style={{ ...estilo, background: 'var(--surface-2)' }} />
  }
  return (
    <span className="inline-grid place-items-center rounded-full font-bold shrink-0 text-white" style={{ ...estilo, fontSize: tam * 0.38, background: colorDe(nombre) }} aria-hidden>
      {iniciales || '?'}
    </span>
  )
}

// ---------- Chip "Editando" ----------
export function ChipEditando() {
  return (
    <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13.5px] font-bold" style={{ background: 'color-mix(in srgb, var(--color-sun) 22%, transparent)', color: 'var(--warn)' }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--color-sun)' }} />
      Editando
    </span>
  )
}
