/**
 * ResumenMes — tarjeta con lo gastado en el grupo en un mes y cuánto ha puesto cada uno.
 */
import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Avatar } from '../../../components/ui'
import { dinero, redondear } from '../../../lib/dinero'
import { claveMes, nombreMes, sumarMeses } from '../../../lib/fechas'
import { useAjustes } from '../../../lib/ajustes'
import { useFotos } from '../../../lib/perfil'
import type { Group, GroupExpense } from '../../../types'

const COLORES = ['#2EE6A6', '#7AA7FF', '#F5B82E', '#F472B6', '#A78BFA', '#FB923C', '#67E8F9']

export function ResumenMes({ grupo, gastos }: { grupo: Group; gastos: GroupExpense[] }) {
  const [mes, setMes] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const { ocultarImportes } = useAjustes()
  const foto = useFotos()
  const clave = claveMes(mes)
  const esActual = clave === claveMes(new Date())
  const fmt = (n: number) => (ocultarImportes ? '•••' : dinero(n))

  const datos = useMemo(() => {
    const delMes = gastos.filter((g) => !g.isSettlement && g.date.startsWith(clave))
    const total = redondear(delMes.reduce((s, g) => s + g.amount, 0))
    const puesto = new Map<string, number>()
    for (const g of delMes) puesto.set(g.paidBy, (puesto.get(g.paidBy) ?? 0) + g.amount)
    const miParte = redondear(delMes.reduce((s, g) => s + (g.shares.find((x) => x.memberId === grupo.meId)?.amount ?? 0), 0))
    const filas = grupo.members
      .map((m, i) => ({ m, valor: redondear(puesto.get(m.id) ?? 0), color: COLORES[i % COLORES.length] }))
      .sort((a, b) => b.valor - a.valor)
    return { total, miParte, filas, n: delMes.length }
  }, [gastos, clave, grupo])

  return (
    <section className="rounded-[22px] p-4 anim-hero" style={{ background: 'var(--ticket)', color: 'var(--ticket-text)' }} aria-label="Resumen del mes">
      <div className="flex items-center justify-between">
        <button onClick={() => setMes(sumarMeses(mes, -1))} aria-label="Mes anterior" className="grid place-items-center w-9 h-9 rounded-full" style={{ background: 'rgba(255,255,255,.08)' }}>
          <ChevronLeft size={18} />
        </button>
        <p className="text-[15px] font-semibold" style={{ color: 'var(--ticket-muted)' }}>
          {nombreMes(mes)}
        </p>
        <button onClick={() => setMes(sumarMeses(mes, 1))} disabled={esActual} aria-label="Mes siguiente" className="grid place-items-center w-9 h-9 rounded-full disabled:opacity-30" style={{ background: 'rgba(255,255,255,.08)' }}>
          <ChevronRight size={18} />
        </button>
      </div>
      <p className="num text-center text-[34px] font-extrabold tracking-tight mt-1">{fmt(datos.total)}</p>
      <p className="text-center text-[14px]" style={{ color: 'var(--ticket-muted)' }}>
        {datos.n === 0 ? 'Sin gastos este mes' : `${datos.n} ${datos.n === 1 ? 'gasto' : 'gastos'} · tu parte ${fmt(datos.miParte)}`}
      </p>
      {datos.total > 0 && (
        <div className="mt-4 space-y-2.5">
          {datos.filas
            .filter((f) => f.valor > 0)
            .map((f) => (
              <div key={f.m.id} className="flex items-center gap-2.5">
                <Avatar nombre={f.m.name} foto={foto(f.m, grupo.meId)} tam={26} />
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between gap-2 text-[14px]">
                    <span className="truncate">{f.m.id === grupo.meId ? 'Tú pusiste' : f.m.name}</span>
                    <b className="num">{fmt(f.valor)}</b>
                  </div>
                  <div className="h-[7px] rounded-full mt-1 overflow-hidden" style={{ background: 'rgba(255,255,255,.1)' }}>
                    <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${(f.valor / datos.total) * 100}%`, background: f.color }} />
                  </div>
                </div>
              </div>
            ))}
        </div>
      )}
    </section>
  )
}
