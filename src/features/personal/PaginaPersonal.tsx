/**
 * PaginaPersonal — finanzas personales, organizadas en vistas:
 * Movimientos · Análisis · Presupuestos · Recurrentes · Huchas
 * La vista activa y el mes se guardan en la URL (?vista=...&mes=YYYY-MM)
 * para que el botón Atrás del móvil funcione como se espera.
 */
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { CabeceraPagina } from '../../components/layout/AppLayout'
import { claveMes, nombreMes, sumarMeses } from '../../lib/fechas'
import { VistaMovimientos } from './components/VistaMovimientos'
import { VistaAnalisis } from './components/VistaAnalisis'
import { VistaCalendario } from './components/VistaCalendario'
import { VistaPresupuestos } from './components/VistaPresupuestos'
import { VistaRecurrentes } from './components/VistaRecurrentes'
import { VistaHuchas } from './components/VistaHuchas'

const VISTAS = [
  { id: 'movimientos', texto: 'Movimientos' },
  { id: 'calendario', texto: 'Calendario' },
  { id: 'analisis', texto: 'Estadísticas' },
  { id: 'presupuestos', texto: 'Presupuestos' },
  { id: 'recurrentes', texto: 'Recurrentes' },
  { id: 'metas', texto: 'Huchas' },
] as const

type Vista = (typeof VISTAS)[number]['id']

export function PaginaPersonal() {
  const [params, setParams] = useSearchParams()
  const vista = (VISTAS.find((v) => v.id === params.get('vista'))?.id ?? 'movimientos') as Vista

  const mes = useMemo(() => {
    const p = params.get('mes')
    if (p && /^\d{4}-\d{2}$/.test(p)) {
      const [a, m] = p.split('-').map(Number)
      return new Date(a, m - 1, 1)
    }
    return new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  }, [params])

  const cambiar = (cambios: Record<string, string>) => {
    const n = new URLSearchParams(params)
    Object.entries(cambios).forEach(([k, v]) => n.set(k, v))
    setParams(n, { replace: true })
  }

  const usaMes = vista === 'movimientos' || vista === 'calendario' || vista === 'analisis' || vista === 'presupuestos'
  const esMesActual = claveMes(mes) === claveMes(new Date())

  return (
    <div className="space-y-5">
      <CabeceraPagina
        titulo="Personal"
        accion={
          usaMes && (
            <div className="flex items-center gap-1 rounded-full p-1" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
              <button aria-label="Mes anterior" onClick={() => cambiar({ mes: claveMes(sumarMeses(mes, -1)) })} className="grid place-items-center w-9 h-9 rounded-full">
                <ChevronLeft size={20} />
              </button>
              <button onClick={() => cambiar({ mes: claveMes(new Date()) })} className="text-sm font-bold min-w-[92px] text-center" title="Volver al mes actual">
                {nombreMes(mes, !esMesActual && mes.getFullYear() !== new Date().getFullYear())}
              </button>
              <button aria-label="Mes siguiente" onClick={() => cambiar({ mes: claveMes(sumarMeses(mes, 1)) })} className="grid place-items-center w-9 h-9 rounded-full">
                <ChevronRight size={20} />
              </button>
            </div>
          )
        }
      />

      <nav aria-label="Vistas" className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {VISTAS.map((v) => {
          const activa = v.id === vista
          return (
            <button
              key={v.id}
              onClick={() => cambiar({ vista: v.id })}
              aria-current={activa ? 'page' : undefined}
              className="px-4 min-h-10 rounded-full text-sm font-semibold whitespace-nowrap transition"
              style={{
                background: activa ? 'var(--accent-bg)' : 'var(--surface)',
                color: activa ? 'var(--accent-fg)' : 'var(--muted)',
                border: `1px solid ${activa ? 'var(--accent-bg)' : 'var(--line)'}`,
              }}
            >
              {v.texto}
            </button>
          )
        })}
      </nav>

      {vista === 'movimientos' && <VistaMovimientos mes={mes} />}
      {vista === 'calendario' && <VistaCalendario mes={mes} />}
      {vista === 'analisis' && <VistaAnalisis mes={mes} />}
      {vista === 'presupuestos' && <VistaPresupuestos mes={mes} />}
      {vista === 'recurrentes' && <VistaRecurrentes />}
      {vista === 'metas' && <VistaHuchas />}
    </div>
  )
}
