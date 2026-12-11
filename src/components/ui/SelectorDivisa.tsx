/**
 * SelectorDivisa — elegir en qué moneda se pagó y con qué cambio.
 * Si no es la moneda principal, pide el cambio al BCE y permite corregirlo a mano.
 */
import { useEffect, useRef, useState } from 'react'
import { RefreshCw, Globe } from 'lucide-react'
import { DIVISAS, cambioGuardado, pedirCambio, recordarCambioManual, simbolo } from '../../lib/divisas'
import { useAjustes } from '../../lib/ajustes'
import { dinero, leerTasa, redondear } from '../../lib/dinero'

interface Props {
  divisa: string
  tasa: string // como texto, para poder editarlo
  onCambiar: (divisa: string, tasa: string) => void
  importe: number // en la divisa elegida, para enseñar la conversión
}

export function SelectorDivisa({ divisa, tasa, onCambiar, importe }: Props) {
  const { moneda } = useAjustes()
  const [estado, setEstado] = useState<'ok' | 'cargando' | 'sin-conexion' | 'manual'>('ok')
  const [fecha, setFecha] = useState('')
  const manual = useRef(false)
  const extranjera = divisa !== moneda

  // Al elegir otra divisa: usar el guardado al momento y pedir el actual
  useEffect(() => {
    if (!extranjera) return
    let vivo = true
    const guardado = cambioGuardado(divisa)
    if (guardado && !tasa) onCambiar(divisa, String(guardado.tasa).replace('.', ','))
    setFecha(guardado?.fecha ?? '')
    setEstado('cargando')
    pedirCambio(divisa).then((c) => {
      if (!vivo) return
      if (c) {
        setEstado('ok')
        setFecha(c.fecha)
        if (!tasa || !manual.current) onCambiar(divisa, String(redondear4(c.tasa)).replace('.', ','))
      } else setEstado(guardado ? 'ok' : 'sin-conexion')
    })
    return () => {
      vivo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [divisa, extranjera])

  const tasaNum = leerTasa(tasa)
  const convertido = extranjera && tasaNum > 0 && importe > 0 ? redondear(importe * tasaNum) : null

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Globe size={18} style={{ color: 'var(--muted)' }} aria-hidden />
        <label className="text-[15px] font-semibold flex-1" style={{ color: 'var(--muted)' }} htmlFor="divisa">
          Pagado en
        </label>
        <select
          id="divisa"
          className="field !w-auto !py-2 font-semibold"
          value={divisa}
          onChange={(e) => {
            setEstado('ok')
            manual.current = false
            onCambiar(e.target.value, e.target.value === moneda ? '1' : '')
          }}
        >
          {DIVISAS.map((d) => (
            <option key={d.codigo} value={d.codigo}>
              {d.codigo} · {d.nombre}
            </option>
          ))}
        </select>
      </div>

      {extranjera && (
        <div className="card p-3 space-y-2 anim-fade">
          <div className="flex items-center gap-2 text-[15px]">
            <span className="shrink-0">1 {simbolo(divisa)} =</span>
            <input
              className="field num !py-1.5 !w-28 text-right font-bold"
              inputMode="decimal"
              aria-label="Tipo de cambio"
              value={tasa}
              onChange={(e) => {
                setEstado('manual')
                manual.current = true
                onCambiar(divisa, e.target.value)
                const n = leerTasa(e.target.value)
                if (n > 0) recordarCambioManual(divisa, n)
              }}
            />
            <span className="shrink-0">{simbolo(moneda)}</span>
            <button
              type="button"
              aria-label="Actualizar cambio"
              className="ml-auto grid place-items-center w-9 h-9 rounded-full"
              style={{ background: 'var(--surface-2)' }}
              onClick={async () => {
                setEstado('cargando')
                const c = await pedirCambio(divisa)
                if (c) {
                  onCambiar(divisa, String(redondear4(c.tasa)).replace('.', ','))
                  setFecha(c.fecha)
                  setEstado('ok')
                } else setEstado('sin-conexion')
              }}
            >
              <RefreshCw size={16} className={estado === 'cargando' ? 'animate-spin' : ''} />
            </button>
          </div>
          <p className="text-[13.5px]" style={{ color: estado === 'sin-conexion' ? 'var(--warn)' : 'var(--faint)' }}>
            {estado === 'cargando'
              ? 'Buscando el cambio de hoy…'
              : estado === 'sin-conexion'
                ? 'Sin conexión: escribe el cambio que te aplicó el banco.'
                : estado === 'manual' || fecha === 'manual'
                  ? 'Cambio escrito a mano.'
                  : fecha
                    ? `Cambio oficial del BCE del ${new Date(fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}.`
                    : ''}
          </p>
          {convertido !== null && (
            <p className="text-[15px] font-semibold">
              Se apuntarán <span className="num">{dinero(convertido)}</span>
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function redondear4(n: number): number {
  return Math.round(n * 10000) / 10000
}
