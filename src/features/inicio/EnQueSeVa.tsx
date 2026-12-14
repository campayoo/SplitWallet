/**
 * EnQueSeVa — anillo con las categorías en las que más se gasta este mes.
 */
import { useMemo } from 'react'
import { Enlace, Importe } from '../../components/ui'
import { redondear } from '../../lib/dinero'
import type { Category, Transaction } from '../../types'

const R = 15.9155 // radio para que la circunferencia mida 100

export function EnQueSeVa({ movimientos, categorias, onVer, titulo = 'En qué se va' }: { movimientos: Transaction[]; categorias: Map<string, Category>; onVer?: () => void; titulo?: string }) {
  const trozos = useMemo(() => {
    const suma = new Map<string, number>()
    for (const t of movimientos) if (t.type === 'gasto') suma.set(t.categoryId, (suma.get(t.categoryId) ?? 0) + t.amount)
    const total = [...suma.values()].reduce((a, b) => a + b, 0)
    const orden = [...suma].sort((a, b) => b[1] - a[1])
    const top = orden.slice(0, 4).map(([id, v]) => ({ id, nombre: categorias.get(id)?.name ?? 'Otros', color: categorias.get(id)?.color ?? '#64748B', valor: redondear(v) }))
    const resto = orden.slice(4).reduce((s, [, v]) => s + v, 0)
    if (resto > 0) top.push({ id: 'otros', nombre: 'El resto', color: '#94A3B8', valor: redondear(resto) })
    return { total, top }
  }, [movimientos, categorias])

  let acumulado = 0
  return (
    <section className="card p-4">
      <div className="flex items-baseline justify-between mb-3">
        <h2 className="text-[17px] font-extrabold">{titulo}</h2>
        {onVer && <Enlace onClick={onVer}>Estadísticas</Enlace>}
      </div>
      {trozos.total <= 0 ? (
        <p className="text-[15px] py-3" style={{ color: 'var(--muted)' }}>
          Aún no hay gastos este mes.
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-5">
          <div className="relative shrink-0 w-[116px] h-[116px]">
            <svg viewBox="0 0 42 42" className="w-full h-full -rotate-90" aria-hidden>
              <circle cx="21" cy="21" r={R} fill="none" stroke="var(--surface-2)" strokeWidth="6" />
              {trozos.top.map((t) => {
                const pct = (t.valor / trozos.total) * 100
                const arco = <circle key={t.id} cx="21" cy="21" r={R} fill="none" stroke={t.color} strokeWidth="6" strokeDasharray={`${Math.max(0, pct - 0.8)} ${100 - Math.max(0, pct - 0.8)}`} strokeDashoffset={-acumulado} />
                acumulado += pct
                return arco
              })}
            </svg>
            <span className="absolute inset-0 grid place-items-center text-center">
              <span>
                <Importe valor={trozos.total} className="block text-[14px] font-extrabold leading-tight" />
                <span className="text-[11.5px]" style={{ color: 'var(--faint)' }}>
                  este mes
                </span>
              </span>
            </span>
          </div>
          <ul className="flex-1 min-w-[180px] space-y-2 text-[14.5px]">
            {trozos.top.map((t) => (
              <li key={t.id} className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: t.color }} />
                <span className="flex-1 truncate" style={{ color: 'var(--muted)' }}>
                  {t.nombre}
                </span>
                <Importe valor={t.valor} className="font-bold" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
