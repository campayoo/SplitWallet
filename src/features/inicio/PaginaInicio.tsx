/**
 * PaginaInicio.tsx — Pantalla principal de SplitWallet
 * 
 * Muestra:
 * - Resumen en tiempo real del mes actual (balance, ingresos, gastos)
 * - Acceso rápido a registrar movimientos
 * - Últimos movimientos recientes (IndexedDB con useLiveQuery)
 * - Detección de PWA en iOS con guía de instalación si está en navegador
 */
import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Wallet,
  Download,
  Smartphone,
  TrendingUp,
  Users,
  PiggyBank,
  PlusCircle,
  ArrowRight,
  ArrowUpRight,
  ArrowDownLeft,
} from 'lucide-react'
import { db, inicializarDatosDefecto } from '../../db'
import { formatearMoneda, calcularResumen, formatearFechaRelativa } from '../personal/services/transactionService'
import { IconoCategoria } from '../../components/common/IconoCategoria'
import type { Category } from '../../types'

function usaEstaPWAInstalada(): boolean | null {
  const [instalada, setInstalada] = useState<boolean | null>(null)

  useEffect(() => {
    const esStandaloneIOS =
      'standalone' in window.navigator &&
      (window.navigator as Navigator & { standalone: boolean }).standalone === true
    const esStandaloneAndroid = window.matchMedia('(display-mode: standalone)').matches
    setInstalada(esStandaloneIOS || esStandaloneAndroid)
  }, [])

  return instalada
}

export function PaginaInicio() {
  const navigate = useNavigate()
  const esPWA = usaEstaPWAInstalada()

  useEffect(() => {
    inicializarDatosDefecto()
  }, [])

  // Consultas reactivas a la base de datos local
  const transacciones = useLiveQuery(async () => {
    return await db.transactions.toArray()
  }, []) || []

  const categorias = useLiveQuery(async () => {
    return await db.categories.toArray()
  }, []) || []

  const mapaCategorias = useMemo(() => {
    const m = new Map<string, Category>()
    categorias.forEach((c) => m.set(c.id, c))
    return m
  }, [categorias])

  // Filtrar movimientos del mes actual
  const anoMesActual = useMemo(() => {
    const ahora = new Date()
    return `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}`
  }, [])

  const transaccionesDelMes = useMemo(() => {
    return transacciones.filter((t) => t.date.startsWith(anoMesActual))
  }, [transacciones, anoMesActual])

  const resumen = useMemo(() => {
    return calcularResumen(transaccionesDelMes)
  }, [transaccionesDelMes])

  // Últimos 4 movimientos ordenados
  const ultimosMovimientos = useMemo(() => {
    return [...transacciones]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime() || b.createdAt - a.createdAt)
      .slice(0, 4)
  }, [transacciones])

  return (
    <div className="px-4 py-5 space-y-6">
      {/* === 1. TARJETA DE SALUDO Y BALANCE DEL MES === */}
      <section
        className="rounded-3xl p-5 border shadow-sm space-y-4"
        style={{
          background: 'linear-gradient(135deg, #4f46e5 0%, #312e81 100%)',
          borderColor: 'rgba(255, 255, 255, 0.1)',
          color: '#ffffff',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center backdrop-blur-xs">
              <Wallet size={22} className="text-white" />
            </div>
            <div>
              <span className="text-xs text-indigo-200 block font-medium">SplitWallet</span>
              <h2 className="text-base font-bold text-white">Mi Resumen Mensual</h2>
            </div>
          </div>

          <button
            onClick={() => navigate('/personal')}
            className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 transition-all text-white backdrop-blur-xs"
          >
            Ver todo
            <ArrowRight size={14} />
          </button>
        </div>

        <div>
          <span className="text-xs text-indigo-200 uppercase tracking-wider block">Balance Neto</span>
          <div className="text-3xl font-black tracking-tight mt-0.5">
            {formatearMoneda(resumen.balance)}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-indigo-400/30">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center">
              <ArrowUpRight size={16} className="text-emerald-300" />
            </div>
            <div>
              <span className="text-[10px] text-indigo-200 uppercase block">Ingresos</span>
              <span className="text-xs font-bold text-emerald-300">
                +{formatearMoneda(resumen.totalIncome)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-rose-500/20 flex items-center justify-center">
              <ArrowDownLeft size={16} className="text-rose-300" />
            </div>
            <div>
              <span className="text-[10px] text-indigo-200 uppercase block">Gastos</span>
              <span className="text-xs font-bold text-rose-300">
                -{formatearMoneda(resumen.totalExpense)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* === 2. ACCESO DIRECTO RÁPIDO === */}
      <section>
        <button
          onClick={() => navigate('/personal')}
          className="w-full flex items-center justify-between p-4 rounded-2xl border transition-all active:scale-98 shadow-xs"
          style={{
            backgroundColor: 'var(--color-bg-card)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <PlusCircle size={22} />
            </div>
            <div className="text-left">
              <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
                Registrar Gasto o Ingreso
              </h3>
              <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                Gestiona tus cuentas del día a día
              </p>
            </div>
          </div>
          <ArrowRight size={18} style={{ color: 'var(--color-text-tertiary)' }} />
        </button>
      </section>

      {/* === 3. ÚLTIMOS MOVIMIENTOS RECIENTES === */}
      {ultimosMovimientos.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-tertiary)' }}>
              Movimientos Recientes
            </h3>
            <button
              onClick={() => navigate('/personal')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400"
            >
              Ver más
            </button>
          </div>

          <div className="space-y-2">
            {ultimosMovimientos.map((t) => {
              const cat = mapaCategorias.get(t.categoryId)
              const color = cat?.color || '#6366f1'
              const icono = cat?.icon || 'CircleDollarSign'
              const esIngreso = t.type === 'ingreso'

              return (
                <div
                  key={t.id}
                  onClick={() => navigate('/personal')}
                  className="flex items-center justify-between p-3 rounded-2xl border transition-all active:scale-98 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-bg-card)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${color}20` }}
                    >
                      <IconoCategoria nombre={icono} size={20} color={color} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--color-text-primary)' }}>
                        {t.note || cat?.name || 'Movimiento'}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
                        {formatearFechaRelativa(t.date)} · {cat?.name}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-sm font-bold shrink-0 ml-2 ${
                      esIngreso ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  >
                    {esIngreso ? '+' : '-'}
                    {formatearMoneda(t.amount)}
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* === 4. TARJETAS DE CARACTERÍSTICAS === */}
      <section className="grid grid-cols-2 gap-3">
        <div
          onClick={() => navigate('/personal')}
          className="rounded-2xl p-4 space-y-2 cursor-pointer transition-all active:scale-95 border"
          style={{ backgroundColor: 'var(--color-bg-card)', borderColor: 'var(--color-border)' }}
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
            <PiggyBank size={22} />
          </div>
          <h4 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
            Gastos Personales
          </h4>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            Control con categorías y método de pago
          </p>
        </div>

        <div
          onClick={() => navigate('/grupos')}
          className="rounded-2xl p-4 space-y-2 cursor-pointer transition-all active:scale-95 border"
          style={{ backgroundColor: 'var(--color-bg-card)', borderColor: 'var(--color-border)' }}
        >
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-500">
            <Users size={22} />
          </div>
          <h4 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
            Grupos & Viajes
          </h4>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            Divide cuentas con amigos (Fase 5)
          </p>
        </div>

        <div
          className="rounded-2xl p-4 space-y-2 border"
          style={{ backgroundColor: 'var(--color-bg-card)', borderColor: 'var(--color-border)' }}
        >
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
            <TrendingUp size={22} />
          </div>
          <h4 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
            Estadísticas
          </h4>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            Gráficas y presupuestos (Fase 3)
          </p>
        </div>

        <div
          className="rounded-2xl p-4 space-y-2 border"
          style={{ backgroundColor: 'var(--color-bg-card)', borderColor: 'var(--color-border)' }}
        >
          <div className="w-9 h-9 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-500">
            <Smartphone size={22} />
          </div>
          <h4 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
            100% Offline
          </h4>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            Almacenamiento local con IndexedDB
          </p>
        </div>
      </section>

      {/* === 5. GUÍA DE INSTALACIÓN PWA (si está en navegador) === */}
      {esPWA === false && (
        <section
          className="rounded-2xl p-4 space-y-3 border"
          style={{
            backgroundColor: 'var(--color-bg-card)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="flex items-center gap-2">
            <Download size={20} className="text-indigo-500" />
            <h3 className="font-semibold text-sm" style={{ color: 'var(--color-text-primary)' }}>
              Instalar en tu iPhone
            </h3>
          </div>

          <div className="space-y-2">
            <PasoInstalacion numero={1} texto="Pulsa Compartir en Safari" icono="↑" />
            <PasoInstalacion numero={2} texto='Selecciona "Añadir a pantalla de inicio"' icono="+" />
            <PasoInstalacion numero={3} texto='Pulsa "Añadir" arriba a la derecha' icono="✓" />
          </div>
        </section>
      )}
    </div>
  )
}

function PasoInstalacion({ numero, texto, icono }: { numero: number; texto: string; icono: string }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold text-white shrink-0"
        style={{ backgroundColor: '#6366f1' }}
      >
        {numero}
      </span>
      <p className="text-xs flex-1" style={{ color: 'var(--color-text-secondary)' }}>
        {texto}
      </p>
      <span
        className="text-[11px] px-1.5 py-0.5 rounded font-mono font-bold shrink-0"
        style={{
          backgroundColor: 'var(--color-bg-tertiary)',
          color: '#6366f1',
        }}
      >
        {icono}
      </span>
    </div>
  )
}
