/**
 * VistaMovimientos — lista del mes agrupada por día, con buscador,
 * filtros (tipo, categoría, método de pago) y exportación a CSV.
 */
import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Search, Download, SlidersHorizontal, Inbox, X } from 'lucide-react'
import { db } from '../../../db'
import { Importe, Vacio, Boton } from '../../../components/ui'
import { avisar } from '../../../components/ui/feedback'
import { abrirHoja } from '../../../lib/acciones'
import { claveMes, fechaRelativa, nombreMes } from '../../../lib/fechas'
import { redondear } from '../../../lib/dinero'
import { calcularResumen, borrarConDeshacer } from '../services/transactionService'
import { Deslizable } from '../../../components/ui/Deslizable'
import { FilaMovimiento } from './FilaMovimiento'
import type { Category, PaymentMethod, Transaction, TransactionType } from '../../../types'

const METODOS: { id: PaymentMethod | 'todos'; texto: string }[] = [
  { id: 'todos', texto: 'Cualquier pago' },
  { id: 'tarjeta', texto: 'Tarjeta' },
  { id: 'efectivo', texto: 'Efectivo' },
  { id: 'bizum', texto: 'Bizum' },
  { id: 'transferencia', texto: 'Transferencia' },
  { id: 'otro', texto: 'Otro' },
]

export function VistaMovimientos({ mes }: { mes: Date }) {
  const prefijo = claveMes(mes)
  const [busqueda, setBusqueda] = useState('')
  const [tipo, setTipo] = useState<'todos' | TransactionType>('todos')
  const [categoria, setCategoria] = useState('todas')
  const [metodo, setMetodo] = useState<PaymentMethod | 'todos'>('todos')
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false)
  const [enTodo, setEnTodo] = useState(false) // buscar en todos los meses

  const categorias = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const movimientos =
    useLiveQuery(
      () => (enTodo && busqueda ? db.transactions.toArray() : db.transactions.where('date').startsWith(prefijo).toArray()),
      [prefijo, enTodo, busqueda !== ''],
    ) ?? []

  const mapaCat = useMemo(() => new Map<string, Category>(categorias.map((c) => [c.id, c])), [categorias])

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return movimientos
      .filter((t) => tipo === 'todos' || t.type === tipo)
      .filter((t) => categoria === 'todas' || t.categoryId === categoria)
      .filter((t) => metodo === 'todos' || t.paymentMethod === metodo)
      .filter((t) => !q || t.note?.toLowerCase().includes(q) || mapaCat.get(t.categoryId)?.name.toLowerCase().includes(q) || String(t.amount).includes(q.replace(',', '.')))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  }, [movimientos, tipo, categoria, metodo, busqueda, mapaCat])

  const porDia = useMemo(() => {
    const grupos: { fecha: string; items: Transaction[]; neto: number }[] = []
    for (const t of filtrados) {
      let g = grupos[grupos.length - 1]
      if (!g || g.fecha !== t.date) {
        g = { fecha: t.date, items: [], neto: 0 }
        grupos.push(g)
      }
      g.items.push(t)
      g.neto = redondear(g.neto + (t.type === 'ingreso' ? t.amount : -t.amount))
    }
    return grupos
  }, [filtrados])

  const resumen = useMemo(() => calcularResumen(filtrados), [filtrados])
  const hayFiltros = tipo !== 'todos' || categoria !== 'todas' || metodo !== 'todos'

  const exportar = () => {
    const filas = [['Fecha', 'Tipo', 'Categoría', 'Concepto', 'Método de pago', 'Importe']]
    for (const t of filtrados) {
      filas.push([t.date, t.type === 'gasto' ? 'Gasto' : 'Ingreso', mapaCat.get(t.categoryId)?.name ?? '', t.note ?? '', t.paymentMethod, (t.type === 'gasto' ? -t.amount : t.amount).toFixed(2).replace('.', ',')])
    }
    // ; y BOM para que Excel en español lo abra bien
    const csv = '﻿' + filas.map((f) => f.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `SplitWallet ${prefijo}.csv`
    a.click()
    URL.revokeObjectURL(url)
    avisar('CSV descargado')
  }

  return (
    <div className="space-y-5">
      {/* Resumen del mes */}
      <div className="card grid grid-cols-3 divide-x" style={{ borderColor: 'var(--line)' }}>
        {[
          { t: 'Ingresos', v: resumen.totalIncome, tono: 'in' as const },
          { t: 'Gastos', v: resumen.totalExpense, tono: 'out' as const },
          { t: 'Balance', v: resumen.balance, tono: 'auto' as const },
        ].map((x) => (
          <div key={x.t} className="px-3 py-3.5 text-center" style={{ borderColor: 'var(--line)' }}>
            <p className="text-[13px]" style={{ color: 'var(--muted)' }}>
              {x.t}
            </p>
            <Importe valor={x.v} tono={x.tono} className="text-[17px] font-extrabold" />
          </div>
        ))}
      </div>

      {/* Buscador y filtros */}
      <div className="space-y-2.5">
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Buscar movimientos</span>
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--faint)' }} />
            <input className="field !pl-10" placeholder="Buscar" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            {busqueda && (
              <button aria-label="Borrar búsqueda" onClick={() => setBusqueda('')} className="absolute right-2 top-1/2 -translate-y-1/2 grid place-items-center w-8 h-8" style={{ color: 'var(--faint)' }}>
                <X size={16} />
              </button>
            )}
          </label>
          <button
            onClick={() => setFiltrosAbiertos(!filtrosAbiertos)}
            aria-expanded={filtrosAbiertos}
            aria-label="Filtros"
            className="relative grid place-items-center w-12 rounded-[14px] shrink-0"
            style={{ background: filtrosAbiertos || hayFiltros ? 'var(--accent-bg)' : 'var(--surface)', color: filtrosAbiertos || hayFiltros ? 'var(--accent-fg)' : 'var(--muted)', border: '1px solid var(--line)' }}
          >
            <SlidersHorizontal size={19} />
          </button>
          <button onClick={exportar} aria-label="Exportar CSV" title="Exportar CSV" className="grid place-items-center w-12 rounded-[14px] shrink-0" style={{ background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--muted)' }}>
            <Download size={19} />
          </button>
        </div>

        {busqueda && (
          <label className="flex items-center gap-2 text-sm px-1" style={{ color: 'var(--muted)' }}>
            <input type="checkbox" checked={enTodo} onChange={(e) => setEnTodo(e.target.checked)} className="w-4 h-4 accent-[#14b88a]" />
            Buscar en todos los meses
          </label>
        )}

        {filtrosAbiertos && (
          <div className="card p-3 grid gap-2 sm:grid-cols-3 anim-fade">
            <select className="field" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} aria-label="Tipo">
              <option value="todos">Gastos e ingresos</option>
              <option value="gasto">Solo gastos</option>
              <option value="ingreso">Solo ingresos</option>
            </select>
            <select className="field" value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Categoría">
              <option value="todas">Todas las categorías</option>
              {categorias
                .filter((c) => tipo === 'todos' || c.type === tipo)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            <select className="field" value={metodo} onChange={(e) => setMetodo(e.target.value as typeof metodo)} aria-label="Método de pago">
              {METODOS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.texto}
                </option>
              ))}
            </select>
            {hayFiltros && (
              <Boton
                variante="fantasma"
                className="sm:col-span-3 min-h-10"
                onClick={() => {
                  setTipo('todos')
                  setCategoria('todas')
                  setMetodo('todos')
                }}
              >
                Quitar filtros
              </Boton>
            )}
          </div>
        )}
      </div>

      {/* Lista por días */}
      {porDia.length === 0 ? (
        <Vacio
          icono={<Inbox size={26} />}
          titulo={busqueda || hayFiltros ? 'Nada coincide con la búsqueda' : `Sin movimientos en ${nombreMes(mes, false).toLowerCase()}`}
          texto={busqueda || hayFiltros ? 'Prueba con otras palabras o quita algún filtro.' : 'Apunta tus gastos e ingresos para ver aquí en qué se va el dinero.'}
          accion={!busqueda && !hayFiltros && <Boton onClick={() => abrirHoja({ tipo: 'movimiento', movimiento: 'gasto' })}>Añadir gasto</Boton>}
        />
      ) : (
        <div className="space-y-4">
          {porDia.map((dia) => (
            <section key={dia.fecha}>
              <div className="flex justify-between px-2 mb-1.5 text-[13px] font-semibold" style={{ color: 'var(--muted)' }}>
                <h4 className="capitalize">{fechaRelativa(dia.fecha)}</h4>
                <Importe valor={dia.neto} signo />
              </div>
              <div className="card p-1.5">
                {dia.items.map((t) => (
                  <Deslizable key={t.id} onEliminar={() => borrarConDeshacer(t)}>
                    <FilaMovimiento movimiento={t} categoria={mapaCat.get(t.categoryId)} onClick={() => abrirHoja({ tipo: 'movimiento', movimiento: t.type, editar: t })} />
                  </Deslizable>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
