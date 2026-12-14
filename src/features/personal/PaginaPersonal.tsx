/**
 * PaginaPersonal — finanzas personales, organizadas en vistas:
 * Movimientos · Análisis · Presupuestos · Recurrentes · Huchas
 * La vista activa y el mes se guardan en la URL (?vista=...&mes=YYYY-MM)
 * para que el botón Atrás del móvil funcione como se espera.
 */
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ArrowDownLeft, Plus } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db'
import { Hero, Hoja, CifraGrande, PastillaHero } from '../../components/ui/Hero'
import { useAjustes } from '../../lib/ajustes'
import { dinero } from '../../lib/dinero'
import { useContador, useTituloCompacto } from '../../lib/efectos'
import { abrirHoja } from '../../lib/acciones'
import { calcularResumen } from './services/transactionService'
import { claveMes, nombreMes, sumarMeses } from '../../lib/fechas'
import { VistaMovimientos } from './components/VistaMovimientos'
import { VistaAnalisis } from './components/VistaAnalisis'
import { VistaCalendario } from './components/VistaCalendario'
import { VistaPresupuestos } from './components/VistaPresupuestos'
import { VistaRecurrentes } from './components/VistaRecurrentes'
import { VistaHuchas } from './components/VistaHuchas'
import { EnQueSeVa } from '../inicio/EnQueSeVa'
import { Importe } from '../../components/ui'
import type { Category } from '../../types'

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
  const refTitulo = useTituloCompacto('Personal')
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

  const esMesActual = claveMes(mes) === claveMes(new Date())
  const { ocultarImportes } = useAjustes()
  const clave = claveMes(mes)
  const delMes = useLiveQuery(() => db.transactions.where('date').startsWith(clave).toArray(), [clave]) ?? []
  const resumen = calcularResumen(delMes)
  const cifra = useContador(resumen.totalExpense)
  const categorias = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const mapaCat = useMemo(() => new Map<string, Category>(categorias.map((c) => [c.id, c])), [categorias])

  return (
    <div>
      <Hero luces={['#2EE6A6', '#7C5CFF', '#F2545B']}>
        <div className="flex items-center justify-between gap-3 px-4 md:px-6">
          <h1 ref={refTitulo} className="text-[26px] font-extrabold tracking-tight">Personal</h1>
          <div className="flex items-center gap-1 rounded-full p-1" style={{ background: 'var(--h-chip)' }}>
            <button aria-label="Mes anterior" onClick={() => cambiar({ mes: claveMes(sumarMeses(mes, -1)) })} className="grid place-items-center w-9 h-9 rounded-full">
              <ChevronLeft size={20} />
            </button>
            <button onClick={() => cambiar({ mes: claveMes(new Date()) })} className="text-[15px] font-bold min-w-[92px] text-center" title="Volver al mes actual">
              {nombreMes(mes, !esMesActual && mes.getFullYear() !== new Date().getFullYear())}
            </button>
            <button aria-label="Mes siguiente" onClick={() => cambiar({ mes: claveMes(sumarMeses(mes, 1)) })} className="grid place-items-center w-9 h-9 rounded-full">
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
        <div className="text-center mt-6 px-4">
          <p className="text-[15px] font-semibold text-[color:var(--h-muted)]">Gastado en {nombreMes(mes, false).toLowerCase()}</p>
          <div className="mt-2 mb-3.5">
            <CifraGrande valor={cifra} tam={50} />
          </div>
          <div className="flex justify-center gap-2 flex-wrap">
            <PastillaHero>
              <ArrowDownLeft size={14} /> Ingresos {ocultarImportes ? '•••' : dinero(resumen.totalIncome)}
            </PastillaHero>
            <PastillaHero>Balance {ocultarImportes ? '•••' : dinero(resumen.balance, { signo: true })}</PastillaHero>
          </div>
        </div>
      </Hero>

      <Hoja>
        <nav aria-label="Vistas" className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
          {VISTAS.map((v) => {
            const activa = v.id === vista
            return (
              <button
                key={v.id}
                onClick={() => cambiar({ vista: v.id })}
                aria-current={activa ? 'page' : undefined}
                className="px-4 min-h-10 rounded-full text-[15px] font-bold whitespace-nowrap transition"
                style={{ background: activa ? 'var(--accent-bg)' : 'var(--surface)', color: activa ? 'var(--accent-fg)' : 'var(--muted)' }}
              >
                {v.texto}
              </button>
            )
          })}
        </nav>

      {vista === 'movimientos' && (
        <div className="lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-5 lg:items-start">
          <div className="min-w-0">
            <VistaMovimientos mes={mes} />
          </div>
          {/* En ordenador: resumen del mes al lado de la lista */}
          <aside className="hidden lg:flex flex-col gap-5 sticky top-6">
            <EnQueSeVa movimientos={delMes} categorias={mapaCat} titulo={`En qué se va en ${nombreMes(mes, false).toLowerCase()}`} onVer={() => cambiar({ vista: 'analisis' })} />
            <div className="card p-4 grid grid-cols-3 gap-2 text-center">
              {[
                { t: 'Gastos', v: resumen.totalExpense, tono: undefined },
                { t: 'Ingresos', v: resumen.totalIncome, tono: 'in' as const },
                { t: 'Balance', v: resumen.balance, tono: resumen.balance >= 0 ? ('in' as const) : ('out' as const) },
              ].map((x) => (
                <div key={x.t} className="rounded-2xl p-2.5" style={{ background: 'var(--surface-2)' }}>
                  <p className="text-[13px] font-semibold" style={{ color: 'var(--muted)' }}>
                    {x.t}
                  </p>
                  <Importe valor={x.v} tono={x.tono} className="font-extrabold text-[15.5px]" />
                </div>
              ))}
            </div>
            <p className="text-[13.5px] px-1" style={{ color: 'var(--faint)' }}>
              Atajos: <b>N</b> para añadir · <b>Ctrl K</b> para buscar
            </p>
          </aside>
        </div>
      )}
      {vista === 'calendario' && <VistaCalendario mes={mes} />}
      {vista === 'analisis' && <VistaAnalisis mes={mes} />}
      {vista === 'presupuestos' && <VistaPresupuestos mes={mes} />}
      {vista === 'recurrentes' && <VistaRecurrentes />}
      {vista === 'metas' && <VistaHuchas />}
      </Hoja>

      {/* Botón para añadir rápido */}
      <button
        onClick={() => abrirHoja({ tipo: 'menu' })}
        aria-label="Añadir"
        className="md:hidden fixed right-4 z-40 grid place-items-center w-14 h-14 rounded-full transition active:scale-90"
        style={{ bottom: 'calc(72px + max(calc(env(safe-area-inset-bottom) - 16px), 2px))', background: 'var(--color-mint)', color: '#06261c', boxShadow: '0 12px 28px -8px rgba(46,230,166,.6)' }}
      >
        <Plus size={26} strokeWidth={2.6} />
      </button>
    </div>
  )
}
