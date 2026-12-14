/**
 * PaginaInicio — resumen del día a día
 * - Cabecera oscura con luces: se desliza entre Personal, Grupos y Huchas
 * - Botones de acción: Añadir, Ingreso, Dividir y Más
 * - Hoja con el ritmo de gasto del mes, últimos movimientos, grupos y próximos cargos
 */
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { usePerfil } from '../../lib/perfil'
import { EnQueSeVa } from './EnQueSeVa'
import { useAmigos } from '../../lib/amigos'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Eye, EyeOff, Plus, ArrowDownLeft, Split, MoreHorizontal, Search, CalendarDays, PiggyBank, ChartColumn, FileText, Download, X, ChevronDown } from 'lucide-react'
import { db } from '../../db'
import { Importe, Enlace, Progreso, Boton, Sheet } from '../../components/ui'
import { Hero, Hoja, CifraGrande, BotonAccion, PastillaHero, degradadoGrupo } from '../../components/ui/Hero'
import { abrirHoja } from '../../lib/acciones'
import { guardarAjustes, useAjustes } from '../../lib/ajustes'
import { claveMes, diasRestantesMes, fechaRelativa, nombreMes, hoyIso } from '../../lib/fechas'
import { dinero, redondear } from '../../lib/dinero'
import { esIOS, estaInstalada, instalar, usePuedeInstalar } from '../../lib/instalar'
import { calcularResumen, borrarConDeshacer } from '../personal/services/transactionService'
import { calcularSaldos } from '../groups/services/groupService'
import { FilaMovimiento } from '../personal/components/FilaMovimiento'
import { ChipCategoria } from '../../components/common/IconoCategoria'
import { Deslizable } from '../../components/ui/Deslizable'
import { useContador } from '../../lib/efectos'
import { RitmoGasto } from './RitmoGasto'
import type { Category, Transaction } from '../../types'

const BOTON_HERO = { background: 'var(--h-chip)', color: 'var(--h-fg)' }

export function PaginaInicio() {
  const perfil = usePerfil()
  const solicitudes = useAmigos().lista.filter((r) => r.tipo === 'recibida').length
  const navigate = useNavigate()
  const { nombre, ocultarImportes } = useAjustes()
  const ahora = new Date()
  const mes = claveMes(ahora)
  const [diapositiva, setDiapositiva] = useState(0)
  const [verMas, setVerMas] = useState(false)
  const carrusel = useRef<HTMLDivElement>(null)

  const movimientosCrudos = useLiveQuery(() => db.transactions.toArray(), [])
  const movimientos = useMemo(() => movimientosCrudos ?? [], [movimientosCrudos])
  const categorias = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const presupuesto = useLiveQuery(() => db.budgets.where('monthYear').equals(mes).filter((b) => !b.categoryId).first(), [mes])
  const gruposCrudos = useLiveQuery(() => db.groups.filter((g) => !g.archived).toArray(), [])
  const grupos = useMemo(() => gruposCrudos ?? [], [gruposCrudos])
  const gastosGrupo = useLiveQuery(() => db.groupExpenses.toArray(), []) ?? []
  const recurrentes = useLiveQuery(() => db.recurring.filter((r) => r.active).sortBy('nextDate'), []) ?? []
  const metas = useLiveQuery(() => db.goals.orderBy('createdAt').toArray(), []) ?? []

  const mapaCat = useMemo(() => new Map<string, Category>(categorias.map((c) => [c.id, c])), [categorias])
  const delMes = useMemo(() => movimientos.filter((t) => t.date.startsWith(mes)), [movimientos, mes])
  const resumen = useMemo(() => calcularResumen(delMes), [delMes])
  const ultimos = useMemo(() => [...movimientos].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 6), [movimientos])
  const ultimosPorDia = useMemo(() => {
    const m: [string, Transaction[]][] = []
    for (const t of ultimos) {
      const g = m[m.length - 1]
      if (g && g[0] === t.date) g[1].push(t)
      else m.push([t.date, [t]])
    }
    return m
  }, [ultimos])

  const saldosGrupos = useMemo(
    () =>
      grupos
        .map((g) => ({ grupo: g, saldo: calcularSaldos(g.members, gastosGrupo.filter((e) => e.groupId === g.id)).get(g.meId) ?? 0 }))
        .sort((a, b) => Math.abs(b.saldo) - Math.abs(a.saldo)),
    [grupos, gastosGrupo],
  )
  const meDeben = redondear(saldosGrupos.reduce((s, x) => s + Math.max(0, x.saldo), 0))
  const debo = redondear(saldosGrupos.reduce((s, x) => s + Math.max(0, -x.saldo), 0))
  const ahorrado = redondear(metas.reduce((s, m) => s + m.saved, 0))
  const objetivo = metas.reduce((s, m) => s + m.target, 0)

  const limite = presupuesto?.limitAmount ?? 0
  const quedan = redondear(limite - resumen.totalExpense)
  const dias = diasRestantesMes(ahora)
  const proximos = recurrentes.slice(0, 3)
  const cargado = movimientosCrudos !== undefined && gruposCrudos !== undefined
  const vacio = cargado && movimientos.length === 0 && grupos.length === 0

  const cifraPersonal = useContador(limite > 0 ? quedan : resumen.balance)
  const cifraGrupos = useContador(meDeben)
  const cifraHuchas = useContador(ahorrado)

  const irA = (i: number) => carrusel.current?.scrollTo({ left: i * carrusel.current.clientWidth, behavior: 'smooth' })

  const saludo = ahora.getHours() < 6 ? 'Buenas noches' : ahora.getHours() < 14 ? 'Buenos días' : ahora.getHours() < 21 ? 'Buenas tardes' : 'Buenas noches'
  const hoyLargo = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(ahora)

  return (
    <div>
      {/* Saludo (solo en ordenador) */}
      <header className="hidden lg:flex items-end justify-between pt-8 -mb-3">
        <div>
          <p className="text-[15px] font-medium first-letter:uppercase" style={{ color: 'var(--muted)' }}>
            {hoyLargo}
          </p>
          <h1 className="text-[32px] font-extrabold tracking-tight leading-tight">
            {saludo}
            {nombre ? `, ${nombre.split(' ')[0]}` : ''} 👋
          </h1>
        </div>
      </header>
      <Hero>
        {/* Barra superior */}
        <div className="flex items-center gap-2.5 px-4 md:px-6">
          <button onClick={() => navigate('/perfil')} aria-label="Tu perfil" className="lg:hidden relative grid place-items-center w-10 h-10 rounded-full bg-[var(--h-btn-bg)] text-[color:var(--h-btn-fg)] font-extrabold shrink-0 overflow-visible">
            {perfil.foto ? <img src={perfil.foto} alt="" referrerPolicy="no-referrer" className="w-10 h-10 rounded-full object-cover" /> : (nombre || 'S').trim()[0]?.toUpperCase()}
            {solicitudes > 0 && <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full" style={{ background: 'var(--out)', boxShadow: '0 0 0 2px var(--bg)' }} aria-label={`${solicitudes} solicitudes de amistad`} />}
          </button>
          <button onClick={() => navigate('/personal?buscar=1')} className="flex-1 flex items-center gap-2 h-10 px-4 rounded-full text-[15px] text-[color:var(--h-muted)]" style={BOTON_HERO}>
            <Search size={17} /> <span className="flex-1 text-left">Buscar</span>
            <kbd className="hidden lg:inline px-1.5 rounded-md text-[12px] font-bold" style={{ background: 'var(--h-chip)' }}>
              Ctrl K
            </kbd>
          </button>
          <button onClick={() => guardarAjustes({ ocultarImportes: !ocultarImportes })} aria-label={ocultarImportes ? 'Mostrar importes' : 'Ocultar importes'} className="grid place-items-center w-10 h-10 rounded-full shrink-0" style={BOTON_HERO}>
            {ocultarImportes ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
          <button onClick={() => navigate('/personal?vista=calendario')} aria-label="Calendario de gastos" className="grid place-items-center w-10 h-10 rounded-full shrink-0" style={BOTON_HERO}>
            <CalendarDays size={18} />
          </button>
        </div>

        <div className="lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-4 lg:pr-6">
        <div className="min-w-0">
        {/* Carrusel: Personal / Grupos / Huchas */}
        <div
          ref={carrusel}
          className="carrusel mt-7"
          onScroll={(e) => {
            const el = e.currentTarget
            setDiapositiva(Math.round(el.scrollLeft / el.clientWidth))
          }}
          aria-roledescription="carrusel"
        >
          <Diapositiva
            etiqueta={`Personal · ${nombreMes(ahora, false)}`}
            onEtiqueta={() => navigate('/personal')}
            cifra={<CifraGrande valor={cifraPersonal} style={{ color: limite > 0 && quedan < 0 ? 'var(--h-out)' : 'var(--h-fg)' }} />}
            pie={
              <PastillaHero onClick={() => navigate('/personal?vista=presupuestos')}>
                {limite > 0
                  ? quedan >= 0
                    ? `Te quedan de ${dinero(limite, { decimales: 0 })} · ${dinero(quedan / dias, { decimales: 0 })} al día`
                    : `Te has pasado del presupuesto de ${dinero(limite, { decimales: 0 })}`
                  : 'Balance del mes · Fija un presupuesto'}
              </PastillaHero>
            }
          />
          <Diapositiva
            etiqueta="En tus grupos te deben"
            onEtiqueta={() => navigate('/grupos')}
            cifra={<CifraGrande valor={cifraGrupos} />}
            pie={<PastillaHero onClick={() => navigate(grupos.length ? '/grupos' : '/grupos?nuevo=1')}>{grupos.length ? (debo > 0 ? `Tú debes ${dinero(debo)}` : 'No debes nada a nadie') : 'Crea tu primer grupo'}</PastillaHero>}
          />
          <Diapositiva
            etiqueta="Ahorrado en huchas"
            onEtiqueta={() => navigate('/personal?vista=metas')}
            cifra={<CifraGrande valor={cifraHuchas} />}
            pie={
              <PastillaHero onClick={() => navigate('/personal?vista=metas')}>
                {metas.length ? `${metas.length} ${metas.length === 1 ? 'hucha' : 'huchas'} · ${objetivo ? Math.round((ahorrado / objetivo) * 100) : 0} % del objetivo` : 'Crea una hucha'}
              </PastillaHero>
            }
          />
        </div>
        <div className="flex justify-center gap-1.5 mt-4" role="tablist" aria-label="Resúmenes">
          {[0, 1, 2].map((i) => (
            <button
              key={i}
              role="tab"
              aria-selected={diapositiva === i}
              aria-label={['Personal', 'Grupos', 'Huchas'][i]}
              onClick={() => irA(i)}
              className="h-1.5 rounded-full transition-all"
              style={{ width: diapositiva === i ? 18 : 6, background: diapositiva === i ? 'var(--h-fg)' : 'var(--h-dot)' }}
            />
          ))}
        </div>

        </div>

        {/* Acciones en ordenador: botones anchos */}
        <div className="hidden lg:grid grid-cols-2 gap-3 mt-7">
          {[
            { icono: <Plus size={20} strokeWidth={2.6} />, texto: 'Gasto', destacado: true, accion: () => abrirHoja({ tipo: 'movimiento', movimiento: 'gasto' }) },
            { icono: <ArrowDownLeft size={20} />, texto: 'Ingreso', accion: () => abrirHoja({ tipo: 'movimiento', movimiento: 'ingreso' }) },
            { icono: <Split size={20} />, texto: 'Dividir', accion: () => abrirHoja({ tipo: 'gastoGrupo' }) },
            { icono: <MoreHorizontal size={20} />, texto: 'Más', accion: () => setVerMas(true) },
          ].map((b) => (
            <button key={b.texto} onClick={b.accion} className="flex items-center gap-3 p-3 rounded-2xl text-left font-bold text-[15.5px] transition hover:brightness-110 active:scale-[.98]" style={{ background: 'var(--h-chip)', color: 'var(--h-fg)' }}>
              <span className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={b.destacado ? { background: 'var(--color-mint)', color: '#06261c' } : { background: 'var(--h-btn-bg)', color: 'var(--h-btn-fg)' }}>
                {b.icono}
              </span>
              {b.texto}
            </button>
          ))}
        </div>
        </div>

        {/* Acciones */}
        <div className="lg:hidden flex justify-around mt-6 px-4 max-w-md mx-auto">
          <BotonAccion destacado icono={<Plus size={24} strokeWidth={2.6} />} texto="Añadir" onClick={() => abrirHoja({ tipo: 'movimiento', movimiento: 'gasto' })} />
          <BotonAccion icono={<ArrowDownLeft size={22} />} texto="Ingreso" onClick={() => abrirHoja({ tipo: 'movimiento', movimiento: 'ingreso' })} />
          <BotonAccion icono={<Split size={22} />} texto="Dividir" onClick={() => abrirHoja({ tipo: 'gastoGrupo' })} />
          <BotonAccion icono={<MoreHorizontal size={22} />} texto="Más" onClick={() => setVerMas(true)} />
        </div>
      </Hero>

      <Hoja className="!space-y-0 flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-5 lg:items-start">
        <div className="contents lg:flex lg:flex-col lg:gap-5">
        <div className="order-0 lg:order-none empty:hidden"><AvisoInstalar /></div>

        {vacio && (
          <div className="card p-5 space-y-3 order-1 lg:order-none">
            <p className="font-extrabold text-[18px]">Bienvenido a SplitWallet</p>
            <p className="text-[15px]" style={{ color: 'var(--muted)' }}>
              Pulsa <b>Añadir</b> cada vez que pagues algo. Si compartes gastos con amigos o compañeros de piso, crea un grupo y la app calculará quién debe a quién.
            </p>
            <Boton variante="secundario" onClick={() => navigate('/ajustes')} className="min-h-10 text-[15px]">
              Probar con datos de ejemplo
            </Boton>
          </div>
        )}

        {/* Últimos movimientos */}
        {ultimos.length > 0 && (
          <section className="card px-2 pt-3 pb-1.5 order-3 lg:order-none">
            <div className="flex items-baseline justify-between px-2 mb-1">
              <h2 className="text-[17px] font-extrabold">Movimientos</h2>
              <Enlace onClick={() => navigate('/personal')}>Ver todo</Enlace>
            </div>
            {ultimosPorDia.map(([fecha, lista]) => (
              <div key={fecha}>
                <p className="px-2 pt-2 text-[14.5px] font-bold capitalize" style={{ color: 'var(--muted)' }}>
                  {fechaRelativa(fecha)}
                </p>
                {lista.map((t) => (
                  <Deslizable key={t.id} onEliminar={() => borrarConDeshacer(t)}>
                    <FilaMovimiento movimiento={t} categoria={mapaCat.get(t.categoryId)} onClick={() => abrirHoja({ tipo: 'movimiento', movimiento: t.type, editar: t })} />
                  </Deslizable>
                ))}
              </div>
            ))}
          </section>
        )}
        </div>

        <div className="contents lg:flex lg:flex-col lg:gap-5">
        {/* Ritmo del mes */}
        {cargado && !vacio && (
          <section className="card p-4 order-2 lg:order-none">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[17px] font-extrabold">{nombreMes(ahora, false)}</h2>
              <Enlace onClick={() => navigate('/personal?vista=analisis')}>Estadísticas</Enlace>
            </div>
            <div className="flex items-end gap-4 mt-1">
              <div className="shrink-0">
                <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
                  Gastado
                </p>
                <Importe valor={resumen.totalExpense} className="text-[24px] font-extrabold tracking-tight" />
                <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
                  Ingresos <Importe valor={resumen.totalIncome} tono="in" className="font-semibold" />
                </p>
              </div>
              <div className="flex-1 min-w-0">
                <RitmoGasto movimientos={delMes} limite={limite} fecha={ahora} claro />
              </div>
            </div>
          </section>
        )}

        {/* En qué se va (categorías) */}
        {cargado && delMes.some((t) => t.type === 'gasto') && (
          <div className="order-4 lg:order-none">
            <EnQueSeVa movimientos={delMes} categorias={mapaCat} onVer={() => navigate('/personal?vista=analisis')} />
          </div>
        )}

        {/* Grupos */}
        {saldosGrupos.length > 0 && (
          <section className="order-5 lg:order-none">
            <div className="flex items-baseline justify-between px-1 mb-2.5">
              <h2 className="text-[17px] font-extrabold">Grupos</h2>
              <Enlace onClick={() => navigate('/grupos')}>Ver todos</Enlace>
            </div>
            <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {saldosGrupos.map(({ grupo, saldo }) => (
                <button key={grupo.id} onClick={() => navigate(`/grupos/${grupo.id}`)} className="card overflow-hidden text-left w-[190px] lg:w-auto shrink-0 transition active:scale-[.98] lg:flex lg:items-stretch lg:hover:brightness-[.99]">
                  <span className="relative block h-16 lg:h-auto lg:w-[46%] lg:py-3 px-3.5 pt-3 text-white overflow-hidden" style={{ background: degradadoGrupo(grupo.color) }}>
                    <span className="absolute -right-2 -bottom-4 text-[56px] opacity-30" aria-hidden>
                      {grupo.emoji}
                    </span>
                    <span className="relative font-extrabold text-[15px] leading-tight line-clamp-2">{grupo.name}</span>
                  </span>
                  <span className="block px-3.5 py-3 lg:flex-1 lg:text-right">
                    <span className="block text-[13.5px]" style={{ color: 'var(--muted)' }}>
                      {Math.abs(saldo) < 0.01 ? 'Estáis en paz' : saldo > 0 ? 'Te deben' : 'Debes'}
                    </span>
                    <Importe valor={Math.abs(saldo)} tono={Math.abs(saldo) < 0.01 ? undefined : saldo > 0 ? 'in' : 'out'} className="text-[18px] font-extrabold" />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Próximos cargos */}
        {proximos.length > 0 && (
          <section className="card px-2 pt-3 pb-1.5 order-6 lg:order-none">
            <div className="flex items-baseline justify-between px-2 mb-1">
              <h2 className="text-[17px] font-extrabold">Próximos cargos</h2>
              <Enlace onClick={() => navigate('/personal?vista=recurrentes')}>Gestionar</Enlace>
            </div>
            {proximos.map((r) => {
              const cat = mapaCat.get(r.categoryId)
              return (
                <div key={r.id} className="flex items-center gap-3 px-3 py-2.5">
                  <ChipCategoria icono={cat?.icon ?? 'Repeat'} color={cat?.color ?? '#64748B'} tam={42} />
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold truncate">{r.note || cat?.name}</span>
                    <span className="block text-[14.5px] capitalize" style={{ color: r.nextDate === hoyIso() ? 'var(--warn)' : 'var(--muted)' }}>
                      {fechaRelativa(r.nextDate)}
                    </span>
                  </span>
                  <Importe valor={r.type === 'ingreso' ? r.amount : -r.amount} tono={r.type === 'ingreso' ? 'in' : undefined} signo className="font-bold" />
                </div>
              )
            })}
          </section>
        )}

        {/* Huchas */}
        {metas.length > 0 && (
          <section className="card p-4 space-y-3 order-7 lg:order-none">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[17px] font-extrabold">Huchas</h2>
              <Enlace onClick={() => navigate('/personal?vista=metas')}>Ver huchas</Enlace>
            </div>
            {metas.slice(0, 3).map((m) => (
              <div key={m.id} className="flex items-center gap-3">
                <span className="grid place-items-center w-10 h-10 rounded-full text-xl shrink-0" style={{ background: `${m.color}22` }}>
                  {m.emoji}
                </span>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex justify-between gap-2 text-[15px]">
                    <span className="font-semibold truncate">{m.name}</span>
                    <span className="shrink-0" style={{ color: 'var(--muted)' }}>
                      <Importe valor={m.saved} className="font-semibold" /> / {dinero(m.target, { decimales: 0 })}
                    </span>
                  </div>
                  <Progreso valor={(m.saved / m.target) * 100} color={m.color} alto={6} />
                </div>
              </div>
            ))}
          </section>
        )}
        </div>
      </Hoja>

      {/* Hoja "Más" */}
      <Sheet abierto={verMas} onCerrar={() => setVerMas(false)} titulo="Más acciones">
        <div className="grid grid-cols-2 gap-2.5 pb-2">
          {[
            { icono: <PiggyBank size={22} />, texto: 'Meter en una hucha', ir: '/personal?vista=metas' },
            { icono: <CalendarDays size={22} />, texto: 'Calendario de gastos', ir: '/personal?vista=calendario' },
            { icono: <ChartColumn size={22} />, texto: 'Estadísticas', ir: '/personal?vista=analisis' },
            { icono: <FileText size={22} />, texto: 'Informe en PDF', ir: '/informe' },
          ].map((o) => (
            <button
              key={o.texto}
              onClick={() => {
                setVerMas(false)
                navigate(o.ir)
              }}
              className="card p-4 flex flex-col items-start gap-3 text-left font-bold transition active:scale-[.98]"
              style={{ background: 'var(--surface)' }}
            >
              <span className="grid place-items-center w-11 h-11 rounded-full" style={{ background: 'var(--surface-2)' }}>
                {o.icono}
              </span>
              {o.texto}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}

function Diapositiva({ etiqueta, onEtiqueta, cifra, pie }: { etiqueta: string; onEtiqueta: () => void; cifra: ReactNode; pie: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center px-6">
      <button onClick={onEtiqueta} className="flex items-center gap-1 text-[15px] font-semibold text-[color:var(--h-muted)]">
        {etiqueta} <ChevronDown size={15} />
      </button>
      <div className="mt-2 mb-3.5">{cifra}</div>
      {pie}
    </div>
  )
}

/** Banner para instalar la app (se puede cerrar) */
function AvisoInstalar() {
  const puede = usePuedeInstalar()
  const [cerrado, setCerrado] = useState(() => localStorage.getItem('splitwallet:aviso-instalar') === '1')
  if (cerrado || estaInstalada() || location.protocol === 'file:' || (!puede && !esIOS())) return null
  const cerrar = () => {
    localStorage.setItem('splitwallet:aviso-instalar', '1')
    setCerrado(true)
  }
  return (
    <div className="card p-4 flex gap-3.5 items-center">
      <span className="grid place-items-center w-11 h-11 rounded-full shrink-0" style={{ background: 'color-mix(in srgb, var(--color-mint) 22%, transparent)', color: 'var(--in)' }}>
        <Download size={20} />
      </span>
      <div className="flex-1">
        <p className="font-bold">Instala SplitWallet</p>
        <p className="text-[15px]" style={{ color: 'var(--muted)' }}>
          {puede ? 'Pantalla completa y sin conexión.' : 'En Safari: Compartir → Añadir a pantalla de inicio.'}
        </p>
      </div>
      {puede && (
        <button onClick={() => instalar()} className="px-4 min-h-10 rounded-full font-bold text-[15px] text-white" style={{ background: 'var(--color-ink)' }}>
          Instalar
        </button>
      )}
      <button onClick={cerrar} aria-label="Cerrar aviso" className="grid place-items-center w-8 h-8 rounded-full" style={{ color: 'var(--faint)' }}>
        <X size={18} />
      </button>
    </div>
  )
}
