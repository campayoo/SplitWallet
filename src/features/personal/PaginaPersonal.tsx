/**
 * PaginaPersonal.tsx — Adaptada con layout multi-columna en escritorio
 */
import { useState, useMemo, useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { PieChart, List, Tags } from 'lucide-react'
import { db, inicializarDatosDefecto } from '../../db'
import { ResumenBalance } from './components/ResumenBalance'
import { BarraPresupuesto } from './components/BarraPresupuesto'
import { GraficaEstadisticas } from './components/GraficaEstadisticas'
import { ListaTransacciones } from './components/ListaTransacciones'
import { FormularioTransaccionModal } from './components/FormularioTransaccionModal'
import { ModalGestionCategorias } from './components/ModalGestionCategorias'
import { BotonFlotanteAccion } from '../../components/common/BotonFlotanteAccion'
import {
  crearTransaccion,
  actualizarTransaccion,
  eliminarTransaccion,
  calcularResumen,
} from './services/transactionService'
import {
  calcularEstadisticasCategorias,
  compararConMesAnterior,
} from './services/budgetService'
import type { Transaction } from '../../types'

export function PaginaPersonal() {
  const [mesActual, setMesActual] = useState(new Date())
  const [pestanaMovil, setPestanaMovil] = useState<'movimientos' | 'estadisticas'>('movimientos')
  const [modalTransaccionAbierto, setModalTransaccionAbierto] = useState(false)
  const [modalCategoriasAbierto, setModalCategoriasAbierto] = useState(false)
  const [transaccionAEditar, setTransaccionAEditar] = useState<Transaction | null>(null)

  useEffect(() => {
    inicializarDatosDefecto()
  }, [])

  const categorias = useLiveQuery(async () => {
    return await db.categories.toArray()
  }, []) || []

  const todasLasTransacciones = useLiveQuery(async () => {
    return await db.transactions.toArray()
  }, []) || []

  const todosLosPresupuestos = useLiveQuery(async () => {
    return await db.budgets.toArray()
  }, []) || []

  const prefijoMesActual = useMemo(() => {
    const ano = mesActual.getFullYear()
    const mes = String(mesActual.getMonth() + 1).padStart(2, '0')
    return `${ano}-${mes}`
  }, [mesActual])

  const prefijoMesAnterior = useMemo(() => {
    const d = new Date(mesActual)
    d.setMonth(d.getMonth() - 1)
    const ano = d.getFullYear()
    const mes = String(d.getMonth() + 1).padStart(2, '0')
    return `${ano}-${mes}`
  }, [mesActual])

  const transaccionesDelMes = useMemo(() => {
    return todasLasTransacciones.filter((t) => t.date.startsWith(prefijoMesActual))
  }, [todasLasTransacciones, prefijoMesActual])

  const transaccionesMesAnterior = useMemo(() => {
    return todasLasTransacciones.filter((t) => t.date.startsWith(prefijoMesAnterior))
  }, [todasLasTransacciones, prefijoMesAnterior])

  const presupuestoActual = useMemo(() => {
    return todosLosPresupuestos.find((b) => b.monthYear === prefijoMesActual && !b.categoryId)
  }, [todosLosPresupuestos, prefijoMesActual])

  const resumen = useMemo(() => {
    return calcularResumen(transaccionesDelMes)
  }, [transaccionesDelMes])

  const resumenAnterior = useMemo(() => {
    return calcularResumen(transaccionesMesAnterior)
  }, [transaccionesMesAnterior])

  const { stats, totalGastos } = useMemo(() => {
    return calcularEstadisticasCategorias(transaccionesDelMes, categorias)
  }, [transaccionesDelMes, categorias])

  const comparacion = useMemo(() => {
    return compararConMesAnterior(totalGastos, resumenAnterior.totalExpense)
  }, [totalGastos, resumenAnterior.totalExpense])

  const handleAbrirNuevo = () => {
    setTransaccionAEditar(null)
    setModalTransaccionAbierto(true)
  }

  const handleAbrirEditar = (transaccion: Transaction) => {
    setTransaccionAEditar(transaccion)
    setModalTransaccionAbierto(true)
  }

  const handleGuardarTransaccion = async (datos: Omit<Transaction, 'id' | 'createdAt'>) => {
    if (transaccionAEditar && transaccionAEditar.id) {
      await actualizarTransaccion(transaccionAEditar.id, datos)
    } else {
      await crearTransaccion(datos)
    }
  }

  return (
    <div className="px-4 py-4 sm:px-6 sm:py-6 space-y-6">
      {/* 1. Fila Superior: Balance + Presupuesto (en 2 columnas en pantallas medianas/grandes) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ResumenBalance
          resumen={resumen}
          mesActual={mesActual}
          onCambiarMes={setMesActual}
        />

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Control Presupuestario
            </h3>
            <button
              onClick={() => setModalCategoriasAbierto(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all active:scale-95 shadow-xs"
              style={{
                backgroundColor: 'var(--color-bg-card)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-secondary)',
              }}
            >
              <Tags size={14} />
              Gestionar Categorías
            </button>
          </div>

          <BarraPresupuesto
            presupuesto={presupuestoActual}
            totalGastos={totalGastos}
            mesAno={prefijoMesActual}
          />
        </div>
      </div>

      {/* 2. Selector de vista para móviles / Tablets pequeñas */}
      <div className="lg:hidden flex items-center justify-between gap-2 pt-1">
        <div
          className="flex p-1 rounded-2xl border w-full justify-center"
          style={{
            backgroundColor: 'var(--color-bg-secondary)',
            borderColor: 'var(--color-border)',
          }}
        >
          <button
            onClick={() => setPestanaMovil('movimientos')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${
              pestanaMovil === 'movimientos'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <List size={14} />
            Movimientos ({transaccionesDelMes.length})
          </button>
          <button
            onClick={() => setPestanaMovil('estadisticas')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${
              pestanaMovil === 'estadisticas'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <PieChart size={14} />
            Estadísticas & Gráficas
          </button>
        </div>
      </div>

      {/* 3. Contenido Principal:
             - En MÓVIL: conmutado por pestaña
             - En ESCRITORIO (lg): Dos columnas lado a lado (Movimientos a la izquierda, Gráficas a la derecha) */}
      <div className="hidden lg:grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between pb-1">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              Movimientos del Mes ({transaccionesDelMes.length})
            </h3>
          </div>
          <ListaTransacciones
            transacciones={transaccionesDelMes}
            categorias={categorias}
            onEditar={handleAbrirEditar}
            onEliminar={eliminarTransaccion}
          />
        </div>

        <div className="lg:col-span-5 sticky top-20 space-y-4">
          <div className="flex items-center justify-between pb-1">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              Análisis y Gráficas
            </h3>
          </div>
          <GraficaEstadisticas
            stats={stats}
            totalGastos={totalGastos}
            comparacionMesAnterior={comparacion}
          />
        </div>
      </div>

      {/* Versión móvil del contenido conmutado */}
      <div className="lg:hidden">
        {pestanaMovil === 'movimientos' ? (
          <ListaTransacciones
            transacciones={transaccionesDelMes}
            categorias={categorias}
            onEditar={handleAbrirEditar}
            onEliminar={eliminarTransaccion}
          />
        ) : (
          <GraficaEstadisticas
            stats={stats}
            totalGastos={totalGastos}
            comparacionMesAnterior={comparacion}
          />
        )}
      </div>

      {/* Botón Flotante para nuevo movimiento */}
      <BotonFlotanteAccion onClick={handleAbrirNuevo} />

      {/* Modales */}
      <FormularioTransaccionModal
        abierto={modalTransaccionAbierto}
        transaccionEditar={transaccionAEditar}
        categorias={categorias}
        onCerrar={() => {
          setModalTransaccionAbierto(false)
          setTransaccionAEditar(null)
        }}
        onGuardar={handleGuardarTransaccion}
      />

      <ModalGestionCategorias
        abierto={modalCategoriasAbierto}
        categorias={categorias}
        onCerrar={() => setModalCategoriasAbierto(false)}
      />
    </div>
  )
}
