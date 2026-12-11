/**
 * VistaCalendario — calendario de gastos del mes.
 * Cada día se colorea según cuánto gastaste (más intenso = más gasto).
 * Al tocar un día se ven sus movimientos y se puede añadir uno en esa fecha.
 */
import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, CalendarCheck } from 'lucide-react'
import { db } from '../../../db'
import { Boton, Importe, Vacio } from '../../../components/ui'
import { Deslizable } from '../../../components/ui/Deslizable'
import { abrirHoja } from '../../../lib/acciones'
import { aIsoLocal, claveMes, fechaRelativa, hoyIso } from '../../../lib/fechas'
import { dinero, redondear } from '../../../lib/dinero'
import { useAjustes } from '../../../lib/ajustes'
import { FilaMovimiento } from './FilaMovimiento'
import { borrarConDeshacer } from '../services/transactionService'
import type { Category, Transaction } from '../../../types'

const CABECERA = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

/** 1234 -> "1,2k"; 42.5 -> "43" (para que quepa en la celda) */
function compacto(n: number): string {
  if (n >= 1000) return `${(n / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })}k`
  return String(Math.round(n))
}

export function VistaCalendario({ mes }: { mes: Date }) {
  const { ocultarImportes } = useAjustes()
  const clave = claveMes(mes)
  const movimientos = useLiveQuery(() => db.transactions.where('date').startsWith(clave).toArray(), [clave]) ?? []
  const categorias = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const mapaCat = useMemo(() => new Map<string, Category>(categorias.map((c) => [c.id, c])), [categorias])

  const hoy = hoyIso()
  const [elegido, setElegido] = useState<string | null>(null)
  const diaElegido = elegido && elegido.startsWith(clave) ? elegido : hoy.startsWith(clave) ? hoy : `${clave}-01`

  const porDia = useMemo(() => {
    const m = new Map<string, { gastos: number; ingresos: number; lista: Transaction[] }>()
    for (const t of movimientos) {
      const d = m.get(t.date) ?? { gastos: 0, ingresos: 0, lista: [] }
      if (t.type === 'gasto') d.gastos += t.amount
      else d.ingresos += t.amount
      d.lista.push(t)
      m.set(t.date, d)
    }
    return m
  }, [movimientos])

  const dias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate()
  const hueco = (new Date(mes.getFullYear(), mes.getMonth(), 1).getDay() + 6) % 7 // lunes primero
  const maximo = Math.max(1, ...[...porDia.values()].map((d) => d.gastos))

  // Resumen del mes
  const ultimoDiaContado = hoy.startsWith(clave) ? new Date().getDate() : clave < hoy.slice(0, 7) ? dias : 0
  let sinGastar = 0
  let masCaro: { fecha: string; v: number } | null = null
  for (let d = 1; d <= dias; d++) {
    const iso = aIsoLocal(new Date(mes.getFullYear(), mes.getMonth(), d))
    const g = porDia.get(iso)?.gastos ?? 0
    if (d <= ultimoDiaContado && g === 0) sinGastar++
    if (g > 0 && (!masCaro || g > masCaro.v)) masCaro = { fecha: iso, v: g }
  }

  const seleccion = porDia.get(diaElegido)
  const listaDia = [...(seleccion?.lista ?? [])].sort((a, b) => b.createdAt - a.createdAt)

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
            Días sin gastar
          </p>
          <p className="num text-2xl font-extrabold">
            {sinGastar}
            <span className="text-base font-semibold" style={{ color: 'var(--faint)' }}>
              {' '}
              de {ultimoDiaContado}
            </span>
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
            Día más caro
          </p>
          {masCaro ? (
            <button onClick={() => setElegido(masCaro!.fecha)} className="text-left">
              <Importe valor={masCaro.v} className="text-2xl font-extrabold block" />
              <span className="text-[14.5px] capitalize" style={{ color: 'var(--muted)' }}>
                {fechaRelativa(masCaro.fecha)}
              </span>
            </button>
          ) : (
            <p className="text-2xl font-extrabold">—</p>
          )}
        </div>
      </div>

      {/* Calendario */}
      <div className="card p-3">
        <div className="grid grid-cols-7 mb-1">
          {CABECERA.map((c, i) => (
            <span key={c} className="text-center text-[13.5px] font-bold py-1.5" style={{ color: i > 4 ? 'var(--out)' : 'var(--faint)' }}>
              {c}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1" role="grid" aria-label="Calendario de gastos">
          {Array.from({ length: hueco }, (_, i) => (
            <span key={`h${i}`} />
          ))}
          {Array.from({ length: dias }, (_, i) => {
            const iso = aIsoLocal(new Date(mes.getFullYear(), mes.getMonth(), i + 1))
            const d = porDia.get(iso)
            const g = d?.gastos ?? 0
            const intensidad = g > 0 ? 0.14 + (g / maximo) * 0.66 : 0
            const activo = iso === diaElegido
            const esHoy = iso === hoy
            const futuro = iso > hoy
            return (
              <button
                key={iso}
                role="gridcell"
                aria-selected={activo}
                aria-label={`${i + 1}: ${g > 0 ? `gastaste ${dinero(g)}` : 'sin gastos'}${d && d.ingresos > 0 ? `, ingresos ${dinero(d.ingresos)}` : ''}`}
                onClick={() => setElegido(iso)}
                className="relative aspect-square rounded-xl flex flex-col items-center justify-center gap-0.5 transition active:scale-95"
                style={{
                  background: g > 0 ? `color-mix(in srgb, var(--out) ${Math.round(intensidad * 100)}%, var(--surface))` : 'var(--surface-2)',
                  color: intensidad > 0.5 ? '#fff' : futuro ? 'var(--faint)' : 'var(--text)',
                  outline: activo ? '2.5px solid var(--accent-bg)' : esHoy ? '1.5px dashed var(--muted)' : 'none',
                  outlineOffset: activo ? 1 : -2,
                  opacity: futuro ? 0.55 : 1,
                }}
              >
                <span className="text-[15px] font-bold leading-none">{i + 1}</span>
                {g > 0 && !ocultarImportes && <span className="num text-[10.5px] font-semibold leading-none opacity-90">{compacto(g)}</span>}
                {d && d.ingresos > 0 && <i className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full" style={{ background: 'var(--color-mint)' }} aria-hidden />}
              </button>
            )
          })}
        </div>
        <div className="flex items-center justify-between gap-3 mt-3 px-1 text-[13.5px]" style={{ color: 'var(--muted)' }}>
          <span className="flex items-center gap-1.5">
            <i className="w-2 h-2 rounded-full" style={{ background: 'var(--color-mint)' }} /> Ingreso
          </span>
          <span className="flex items-center gap-1.5">
            Menos
            {[0.14, 0.35, 0.55, 0.8].map((v) => (
              <i key={v} className="w-3.5 h-3.5 rounded" style={{ background: `color-mix(in srgb, var(--out) ${v * 100}%, var(--surface))` }} />
            ))}
            Más
          </span>
        </div>
      </div>

      {/* Día elegido */}
      <section>
        <div className="flex items-end justify-between gap-2 mb-2.5 px-1">
          <div>
            <h3 className="text-[17px] font-bold capitalize">{fechaRelativa(diaElegido)}</h3>
            {seleccion && (
              <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
                {seleccion.gastos > 0 && <>Gastos <Importe valor={redondear(seleccion.gastos)} className="font-semibold" /></>}
                {seleccion.gastos > 0 && seleccion.ingresos > 0 && ', '}
                {seleccion.ingresos > 0 && <>ingresos <Importe valor={redondear(seleccion.ingresos)} tono="in" className="font-semibold" /></>}
              </p>
            )}
          </div>
          <Boton variante="secundario" className="min-h-10 text-[15px]" onClick={() => abrirHoja({ tipo: 'movimiento', movimiento: 'gasto', fecha: diaElegido })}>
            <Plus size={17} /> Añadir
          </Boton>
        </div>
        {listaDia.length === 0 ? (
          <Vacio icono={<CalendarCheck size={26} />} titulo="Nada apuntado este día" texto={diaElegido > hoy ? 'Puedes adelantar un gasto que ya sabes que tendrás.' : '¡Un día sin gastos!'} />
        ) : (
          <div className="card p-1.5">
            {listaDia.map((t) => (
              <Deslizable key={t.id} onEliminar={() => borrarConDeshacer(t)}>
                <FilaMovimiento movimiento={t} categoria={mapaCat.get(t.categoryId)} onClick={() => abrirHoja({ tipo: 'movimiento', movimiento: t.type, editar: t })} />
              </Deslizable>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
