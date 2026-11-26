/**
 * PaginaPersonal.tsx
 * Pantalla principal de Finanzas Personales.
 * 
 * Utiliza useLiveQuery de dexie-react-hooks para suscripción reactiva:
 * Cada vez que se crea, edita o elimina una transacción en IndexedDB,
 * la pantalla se actualiza en tiempo real sin recargar la página.
 */
import { useState, useMemo, useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, inicializarDatosDefecto } from '../../db'
import { ResumenBalance } from './components/ResumenBalance'
import { ListaTransacciones } from './components/ListaTransacciones'
import { FormularioTransaccionModal } from './components/FormularioTransaccionModal'
import { BotonFlotanteAccion } from '../../components/common/BotonFlotanteAccion'
import {
  crearTransaccion,
  actualizarTransaccion,
  eliminarTransaccion,
  calcularResumen,
} from './services/transactionService'
import type { Transaction } from '../../types'

export function PaginaPersonal() {
  const [mesActual, setMesActual] = useState(new Date())
  const [modalAbierto, setModalAbierto] = useState(false)
  const [transaccionAEditar, setTransaccionAEditar] = useState<Transaction | null>(null)

  // Asegurar que las categorías por defecto se inicializan en la primera carga
  useEffect(() => {
    inicializarDatosDefecto()
  }, [])

  // Consulta reactiva a IndexedDB para categorías
  const categorias = useLiveQuery(async () => {
    return await db.categories.toArray()
  }, []) || []

  // Consulta reactiva a IndexedDB para todas las transacciones
  const todasLasTransacciones = useLiveQuery(async () => {
    return await db.transactions.toArray()
  }, []) || []

  // Prefijo del mes actual en formato "YYYY-MM"
  const prefijoMes = useMemo(() => {
    const ano = mesActual.getFullYear()
    const mes = String(mesActual.getMonth() + 1).padStart(2, '0')
    return `${ano}-${mes}`
  }, [mesActual])

  // Transacciones correspondientes únicamente al mes seleccionado
  const transaccionesDelMes = useMemo(() => {
    return todasLasTransacciones.filter((t) => t.date.startsWith(prefijoMes))
  }, [todasLasTransacciones, prefijoMes])

  // Resumen financiero del mes (ingresos, gastos y balance)
  const resumen = useMemo(() => {
    return calcularResumen(transaccionesDelMes)
  }, [transaccionesDelMes])

  // Handlers para crear / editar
  const handleAbrirNuevo = () => {
    setTransaccionAEditar(null)
    setModalAbierto(true)
  }

  const handleAbrirEditar = (transaccion: Transaction) => {
    setTransaccionAEditar(transaccion)
    setModalAbierto(true)
  }

  const handleGuardarTransaccion = async (datos: Omit<Transaction, 'id' | 'createdAt'>) => {
    if (transaccionAEditar && transaccionAEditar.id) {
      await actualizarTransaccion(transaccionAEditar.id, datos)
    } else {
      await crearTransaccion(datos)
    }
  }

  const handleEliminarTransaccion = async (id: string) => {
    await eliminarTransaccion(id)
  }

  return (
    <div className="px-4 py-4 space-y-5">
      {/* 1. Tarjeta superior de Balance y Selector de Mes */}
      <ResumenBalance
        resumen={resumen}
        mesActual={mesActual}
        onCambiarMes={setMesActual}
      />

      {/* 2. Lista de Movimientos con Buscador y Filtros */}
      <ListaTransacciones
        transacciones={transaccionesDelMes}
        categorias={categorias}
        onEditar={handleAbrirEditar}
        onEliminar={handleEliminarTransaccion}
      />

      {/* 3. Botón Flotante para Añadir Movimiento */}
      <BotonFlotanteAccion onClick={handleAbrirNuevo} />

      {/* 4. Modal de Formulario (Bottom Sheet) */}
      <FormularioTransaccionModal
        abierto={modalAbierto}
        transaccionEditar={transaccionAEditar}
        categorias={categorias}
        onCerrar={() => {
          setModalAbierto(false)
          setTransaccionAEditar(null)
        }}
        onGuardar={handleGuardarTransaccion}
      />
    </div>
  )
}
