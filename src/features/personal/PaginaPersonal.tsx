/**
 * PaginaPersonal.tsx
 * Pantalla principal de Finanzas Personales.
 * Incluye:
 * - Resumen y selector de mes
 * - Presupuesto mensual con barra interactiva y avisos
 * - Pestañas entre "Movimientos" y "Estadísticas & Gráficas"
 * - Gestión de Categorías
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
  const [pestanaActiva, setPestanaActiva] = useState<'movimientos' | 'estadisticas'>('movimientos')
  const [modalTransaccionAbierto, setModalTransaccionAbierto] = useState(false)
  const [modalCategoriasAbierto, setModalCategoriasAbierto] = useState(false)
  const [transaccionAEditar, setTransaccionAEditar] = useState<Transaction | null>(null)

  useEffect(() => {
    inicializarDatosDefecto()
  }, [])

  // Consultas reactivas con useLiveQuery
  const categorias = useLiveQuery(async () => {
    return await db.categories.toArray()
  }, []) || []

  const todasLasTransacciones = useLiveQuery(async () => {
    return await db.transactions.toArray()
  }, []) || []

  const todosLosPresupuestos = useLiveQuery(async () => {
    return await db.budgets.toArray()
  }, []) || []

  // Formato "YYYY-MM" para mes actual y anterior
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

  // Transacciones del mes actual y del anterior
  const transaccionesDelMes = useMemo(() => {
    return todasLasTransacciones.filter((t) => t.date.startsWith(prefijoMesActual))
  }, [todasLasTransacciones, prefijoMesActual])

  const transaccionesMesAnterior = useMemo(() => {
    return todasLasTransacciones.filter((t) => t.date.startsWith(prefijoMesAnterior))
  }, [todasLasTransacciones, prefijoMesAnterior])

  // Presupuesto global del mes
  const presupuestoActual = useMemo(() => {
    return todosLosPresupuestos.find((b) => b.monthYear === prefijoMesActual && !b.categoryId)
  }, [todosLosPresupuestos, prefijoMesActual])

  // Resumen financiero
  const resumen = useMemo(() => {
    return calcularResumen(transaccionesDelMes)
  }, [transaccionesDelMes])

  const resumenAnterior = useMemo(() => {
    return calcularResumen(transaccionesMesAnterior)
  }, [transaccionesMesAnterior])

  // Estadísticas para gráficas
  const { stats, totalGastos } = useMemo(() => {
    return calcularEstadisticasCategorias(transaccionesDelMes, categorias)
  }, [transaccionesDelMes, categorias])

  const comparacion = useMemo(() => {
    return compararConMesAnterior(totalGastos, resumenAnterior.totalExpense)
  }, [totalGastos, resumenAnterior.totalExpense])

  // Handlers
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
    <div className="px-4 py-4 space-y-4">
      {/* 1. Tarjeta de Balance y Navegación de Meses */}
      <ResumenBalance
        resumen={resumen}
        mesActual={mesActual}
        onCambiarMes={setMesActual}
      />

      {/* 2. Barra de Presupuesto con Alertas */}
      <BarraPresupuesto
        presupuesto={presupuestoActual}
        totalGastos={totalGastos}
        mesAno={prefijoMesActual}
      />

      {/* 3. Barra de Conmutación de Pestañas y Gestión de Categorías */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <div
          className="flex p-1 rounded-2xl border"
          style={{
            backgroundColor: 'var(--color-bg-secondary)',
            borderColor: 'var(--color-border)',
          }}
        >
          <button
            onClick={() => setPestanaActiva('movimientos')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              pestanaActiva === 'movimientos'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <List size={14} />
            Movimientos
          </button>
          <button
            onClick={() => setPestanaActiva('estadisticas')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              pestanaActiva === 'estadisticas'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <PieChart size={14} />
            Estadísticas
          </button>
        </div>

        <button
          onClick={() => setModalCategoriasAbierto(true)}
          className="flex items-center gap-1 px-3 py-2 rounded-2xl border text-xs font-semibold transition-all active:scale-95"
          style={{
            backgroundColor: 'var(--color-bg-card)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-secondary)',
          }}
        >
          <Tags size={14} />
          Categorías
        </button>
      </div>

      {/* 4. Contenido según pestaña activa */}
      {pestanaActiva === 'movimientos' ? (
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

      {/* 5. Botón Flotante para nuevo movimiento */}
      <BotonFlotanteAccion onClick={handleAbrirNuevo} />

      {/* 6. Modal Formulario Transacción */}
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

      {/* 7. Modal Gestión Categorías */}
      <ModalGestionCategorias
        abierto={modalCategoriasAbierto}
        categorias={categorias}
        onCerrar={() => setModalCategoriasAbierto(false)}
      />
    </div>
  )
}
