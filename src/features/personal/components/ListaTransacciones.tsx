/**
 * ListaTransacciones.tsx
 * Lista de movimientos con filtros interactivos:
 * - Búsqueda por concepto / texto
 * - Filtro por tipo: Todos / Gastos / Ingresos
 * - Agrupación visual por fechas
 * - Exportación a archivo CSV con formato legible en Excel / Numbers
 */
import { useState, useMemo } from 'react'
import { Search, Download, Inbox } from 'lucide-react'
import { ItemTransaccion } from './ItemTransaccion'
import type { Transaction, Category, TransactionType } from '../../../types'

interface ListaTransaccionesProps {
  transacciones: Transaction[]
  categorias: Category[]
  onEditar: (transaccion: Transaction) => void
  onEliminar: (id: string) => void
}

export function ListaTransacciones({
  transacciones,
  categorias,
  onEditar,
  onEliminar,
}: ListaTransaccionesProps) {
  const [busqueda, setBusqueda] = useState('')
  const [filtroTipo, setFiltroTipo] = useState<'todos' | TransactionType>('todos')
  const [filtroCategoria, setFiltroCategoria] = useState<string>('todas')

  // Mapeo rápido de ID de categoría a objeto categoría
  const mapaCategorias = useMemo(() => {
    const mapa = new Map<string, Category>()
    categorias.forEach((c) => mapa.set(c.id, c))
    return mapa
  }, [categorias])

  // Filtrado de transacciones
  const transaccionesFiltradas = useMemo(() => {
    return transacciones.filter((t) => {
      // 1. Filtro por tipo (gasto vs ingreso)
      if (filtroTipo !== 'todos' && t.type !== filtroTipo) {
        return false
      }

      // 2. Filtro por categoría
      if (filtroCategoria !== 'todas' && t.categoryId !== filtroCategoria) {
        return false
      }

      // 3. Filtro por texto de búsqueda
      if (busqueda.trim()) {
        const query = busqueda.toLowerCase()
        const cat = mapaCategorias.get(t.categoryId)
        const coincideNota = t.note?.toLowerCase().includes(query)
        const coincideCat = cat?.name.toLowerCase().includes(query)
        if (!coincideNota && !coincideCat) return false
      }

      return true
    })
  }, [transacciones, filtroTipo, filtroCategoria, busqueda, mapaCategorias])

  // Agrupar transacciones por fecha (de más reciente a más antigua)
  const transaccionesPorFecha = useMemo(() => {
    const grupos: Record<string, Transaction[]> = {}
    // Ordenar de más reciente a más antiguo
    const ordenadas = [...transaccionesFiltradas].sort((a, b) => {
      return new Date(b.date).getTime() - new Date(a.date).getTime() || b.createdAt - a.createdAt
    })

    ordenadas.forEach((t) => {
      if (!grupos[t.date]) grupos[t.date] = []
      grupos[t.date].push(t)
    })

    return grupos
  }, [transaccionesFiltradas])

  // Función para exportar a CSV
  const exportarACSV = () => {
    if (transaccionesFiltradas.length === 0) return

    // Cabeceras en español
    const cabeceras = ['Fecha', 'Tipo', 'Categoría', 'Concepto / Nota', 'Método de Pago', 'Importe (€)']
    
    const filas = transaccionesFiltradas.map((t) => {
      const cat = mapaCategorias.get(t.categoryId)?.name || 'Sin categoría'
      const tipo = t.type === 'ingreso' ? 'Ingreso' : 'Gasto'
      const notaLimpia = (t.note || '').replace(/"/g, '""')
      const importeSigno = t.type === 'ingreso' ? t.amount : -t.amount

      return `"${t.date}","${tipo}","${cat}","${notaLimpia}","${t.paymentMethod}","${importeSigno.toFixed(2)}"`
    })

    // BOM UTF-8 para que Excel abra los acentos en español correctamente
    const contenidoCSV = '\uFEFF' + [cabeceras.join(','), ...filas].join('\r\n')
    const blob = new Blob([contenidoCSV], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = `SplitWallet_Movimientos_${new Date().toISOString().split('T')[0]}.csv`
    enlace.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-3">
      {/* Barra de Filtros y Búsqueda */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          {/* Buscador */}
          <div
            className="flex-1 flex items-center gap-2 px-3 py-2 rounded-2xl border text-sm"
            style={{
              backgroundColor: 'var(--color-bg-card)',
              borderColor: 'var(--color-border)',
            }}
          >
            <Search size={16} style={{ color: 'var(--color-text-tertiary)' }} />
            <input
              type="text"
              placeholder="Buscar por concepto o categoría..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full bg-transparent outline-hidden text-sm"
              style={{ color: 'var(--color-text-primary)' }}
            />
          </div>

          {/* Botón de Exportar a CSV */}
          <button
            onClick={exportarACSV}
            disabled={transaccionesFiltradas.length === 0}
            className="p-2.5 rounded-2xl border transition-all active:scale-95 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--color-bg-card)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-primary)',
            }}
            title="Exportar a CSV"
            aria-label="Exportar a CSV"
          >
            <Download size={18} />
          </button>
        </div>

        {/* Chips de filtro rápido por Tipo */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs">
          <button
            onClick={() => setFiltroTipo('todos')}
            className={`px-3 py-1.5 rounded-xl font-medium transition-all ${
              filtroTipo === 'todos' ? 'bg-indigo-600 text-white' : 'border'
            }`}
            style={
              filtroTipo !== 'todos'
                ? {
                    backgroundColor: 'var(--color-bg-card)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-secondary)',
                  }
                : undefined
            }
          >
            Todos ({transacciones.length})
          </button>
          <button
            onClick={() => setFiltroTipo('gasto')}
            className={`px-3 py-1.5 rounded-xl font-medium transition-all ${
              filtroTipo === 'gasto' ? 'bg-rose-500 text-white' : 'border'
            }`}
            style={
              filtroTipo !== 'gasto'
                ? {
                    backgroundColor: 'var(--color-bg-card)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-secondary)',
                  }
                : undefined
            }
          >
            Gastos
          </button>
          <button
            onClick={() => setFiltroTipo('ingreso')}
            className={`px-3 py-1.5 rounded-xl font-medium transition-all ${
              filtroTipo === 'ingreso' ? 'bg-emerald-500 text-white' : 'border'
            }`}
            style={
              filtroTipo !== 'ingreso'
                ? {
                    backgroundColor: 'var(--color-bg-card)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-secondary)',
                  }
                : undefined
            }
          >
            Ingresos
          </button>

          {/* Filtro por Categoría Dropdown */}
          <select
            value={filtroCategoria}
            onChange={(e) => setFiltroCategoria(e.target.value)}
            className="px-2 py-1 rounded-xl border text-xs outline-hidden"
            style={{
              backgroundColor: 'var(--color-bg-card)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-secondary)',
            }}
          >
            <option value="todas">Todas las categorías</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lista Agrupada por Fechas */}
      {Object.keys(transaccionesPorFecha).length === 0 ? (
        <div
          className="rounded-3xl p-8 text-center space-y-2 border"
          style={{
            backgroundColor: 'var(--color-bg-card)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400">
            <Inbox size={24} />
          </div>
          <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>
            No hay movimientos
          </p>
          <p className="text-xs max-w-xs mx-auto" style={{ color: 'var(--color-text-tertiary)' }}>
            {busqueda || filtroTipo !== 'todos' || filtroCategoria !== 'todas'
              ? 'No coincide ningún movimiento con los filtros actuales.'
              : 'Pulsa el botón flotante (+) para registrar tu primer gasto o ingreso.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(transaccionesPorFecha).map(([fecha, lista]) => {
            const fechaObj = new Date(fecha + 'T00:00:00')
            const fechaTexto = fechaObj.toLocaleDateString('es-ES', {
              weekday: 'short',
              day: 'numeric',
              month: 'long',
            })

            return (
              <div key={fecha} className="space-y-1.5">
                <span
                  className="text-xs font-semibold uppercase tracking-wider px-1 block capitalize"
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  {fechaTexto}
                </span>

                <div className="space-y-2">
                  {lista.map((t) => (
                    <ItemTransaccion
                      key={t.id}
                      transaccion={t}
                      categoria={mapaCategorias.get(t.categoryId)}
                      onEditar={onEditar}
                      onEliminar={onEliminar}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
