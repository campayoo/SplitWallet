/**
 * PaginaInicio.tsx — Diseño adaptativo para móvil y pantallas de escritorio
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

  const ultimosMovimientos = useMemo(() => {
    return [...transacciones]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime() || b.createdAt - a.createdAt)
      .slice(0, 5)
  }, [transacciones])

  return (
    <div className="px-4 py-5 sm:px-6 sm:py-8 space-y-6">
      {/* Grid de 2 columnas en Desktop para Balance y Acceso Rápido */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Tarjeta de Resumen Mensual */}
        <section
          className="lg:col-span-7 rounded-3xl p-6 border shadow-sm space-y-5 flex flex-col justify-between"
          style={{
            background: 'linear-gradient(135deg, #4f46e5 0%, #312e81 100%)',
            borderColor: 'rgba(255, 255, 255, 0.1)',
            color: '#ffffff',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center backdrop-blur-xs">
                <Wallet size={24} className="text-white" />
              </div>
              <div>
                <span className="text-xs text-indigo-200 block font-medium">SplitWallet</span>
                <h2 className="text-lg font-bold text-white">Resumen Mensual</h2>
              </div>
            </div>

            <button
              onClick={() => navigate('/personal')}
              className="flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 transition-all text-white backdrop-blur-xs shadow-xs"
            >
              Ver finanzas
              <ArrowRight size={14} />
            </button>
          </div>

          <div>
            <span className="text-xs text-indigo-200 uppercase tracking-wider block font-semibold">Balance Neto</span>
            <div className="text-4xl font-black tracking-tight mt-1">
              {formatearMoneda(resumen.balance)}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-indigo-400/30">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-emerald-500/20 flex items-center justify-center">
                <ArrowUpRight size={18} className="text-emerald-300" />
              </div>
              <div>
                <span className="text-[11px] text-indigo-200 uppercase block font-medium">Ingresos</span>
                <span className="text-sm font-bold text-emerald-300">
                  +{formatearMoneda(resumen.totalIncome)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-rose-500/20 flex items-center justify-center">
                <ArrowDownLeft size={18} className="text-rose-300" />
              </div>
              <div>
                <span className="text-[11px] text-indigo-200 uppercase block font-medium">Gastos</span>
                <span className="text-sm font-bold text-rose-300">
                  -{formatearMoneda(resumen.totalExpense)}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Acciones Rápidas y Banner PWA / Desktop */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-4">
          <button
            onClick={() => navigate('/personal')}
            className="w-full flex items-center justify-between p-5 rounded-3xl border transition-all hover:shadow-md active:scale-98"
            style={{
              backgroundColor: 'var(--color-bg-card)',
              borderColor: 'var(--color-border)',
            }}
          >
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <PlusCircle size={26} />
              </div>
              <div className="text-left">
                <h3 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
                  Registrar Movimiento
                </h3>
                <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                  Añade un nuevo gasto o ingreso
                </p>
              </div>
            </div>
            <ArrowRight size={20} style={{ color: 'var(--color-text-tertiary)' }} />
          </button>

          {/* Guía PWA si es móvil / aviso en desktop */}
          {esPWA === false ? (
            <div
              className="rounded-3xl p-4 border space-y-2.5"
              style={{
                backgroundColor: 'var(--color-bg-card)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="flex items-center gap-2">
                <Download size={18} className="text-indigo-500" />
                <h4 className="font-bold text-xs" style={{ color: 'var(--color-text-primary)' }}>
                  Disponible como PWA en tu iPhone
                </h4>
              </div>
              <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                En Safari pulsa <strong>Compartir</strong> &gt; <strong>Añadir a pantalla de inicio</strong> para disfrutarla a pantalla completa.
              </p>
            </div>
          ) : (
            <div
              className="rounded-3xl p-4 border"
              style={{
                backgroundColor: 'var(--color-bg-card)',
                borderColor: 'var(--color-border)',
              }}
            >
              <p className="text-xs text-emerald-500 font-semibold">
                ✅ Modo PWA activo y sincronizado localmente con IndexedDB.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Movimientos Recientes */}
      {ultimosMovimientos.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-tertiary)' }}>
              Últimos Movimientos
            </h3>
            <button
              onClick={() => navigate('/personal')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400"
            >
              Ver todos en Personal
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ultimosMovimientos.map((t) => {
              const cat = mapaCategorias.get(t.categoryId)
              const color = cat?.color || '#6366f1'
              const icono = cat?.icon || 'CircleDot'
              const esIngreso = t.type === 'ingreso'

              return (
                <div
                  key={t.id}
                  onClick={() => navigate('/personal')}
                  className="flex items-center justify-between p-3.5 rounded-2xl border transition-all hover:shadow-xs active:scale-98 cursor-pointer"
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

      {/* Módulos Principales de la Aplicación */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div
          onClick={() => navigate('/personal')}
          className="rounded-3xl p-5 space-y-2.5 cursor-pointer transition-all hover:shadow-md active:scale-95 border"
          style={{ backgroundColor: 'var(--color-bg-card)', borderColor: 'var(--color-border)' }}
        >
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
            <PiggyBank size={24} />
          </div>
          <h4 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
            Personal
          </h4>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            Ingresos, gastos y presupuestos
          </p>
        </div>

        <div
          onClick={() => navigate('/grupos')}
          className="rounded-3xl p-5 space-y-2.5 cursor-pointer transition-all hover:shadow-md active:scale-95 border"
          style={{ backgroundColor: 'var(--color-bg-card)', borderColor: 'var(--color-border)' }}
        >
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-500">
            <Users size={24} />
          </div>
          <h4 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
            Grupos
          </h4>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            Viajes y cuentas compartidas
          </p>
        </div>

        <div
          onClick={() => navigate('/personal')}
          className="rounded-3xl p-5 space-y-2.5 cursor-pointer transition-all hover:shadow-md active:scale-95 border"
          style={{ backgroundColor: 'var(--color-bg-card)', borderColor: 'var(--color-border)' }}
        >
          <div className="w-10 h-10 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-500">
            <TrendingUp size={24} />
          </div>
          <h4 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
            Estadísticas
          </h4>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            Gráficos circulares y comparativas
          </p>
        </div>

        <div
          className="rounded-3xl p-5 space-y-2.5 border"
          style={{ backgroundColor: 'var(--color-bg-card)', borderColor: 'var(--color-border)' }}
        >
          <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 flex items-center justify-center text-cyan-500">
            <Smartphone size={24} />
          </div>
          <h4 className="text-sm font-bold" style={{ color: 'var(--color-text-primary)' }}>
            Multiplataforma
          </h4>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            PWA iOS, Android y Navegador PC
          </p>
        </div>
      </section>
    </div>
  )
}
