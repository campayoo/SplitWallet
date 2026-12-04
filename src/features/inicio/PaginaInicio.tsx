/**
 * PaginaInicio — resumen del día a día
 * 1. Ticket del mes: cuánto queda del presupuesto (o el balance si no hay)
 * 2. Accesos rápidos para apuntar algo en dos toques
 * 3. Saldo en grupos: quién te debe y a quién debes
 * 4. Próximos cargos recurrentes, últimos movimientos y huchas
 */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Eye, EyeOff, ArrowDownLeft, ArrowUpRight, Users, PiggyBank, Download, X, Receipt } from 'lucide-react'
import { db } from '../../db'
import { CabeceraPagina } from '../../components/layout/AppLayout'
import { Importe, TituloSeccion, Enlace, Progreso, Boton } from '../../components/ui'
import { abrirHoja } from '../../lib/acciones'
import { guardarAjustes, useAjustes } from '../../lib/ajustes'
import { claveMes, diasRestantesMes, fechaRelativa, nombreMes, hoyIso } from '../../lib/fechas'
import { dinero, redondear } from '../../lib/dinero'
import { esIOS, estaInstalada, instalar, usePuedeInstalar } from '../../lib/instalar'
import { calcularResumen } from '../personal/services/transactionService'
import { calcularSaldos } from '../groups/services/groupService'
import { FilaMovimiento } from '../personal/components/FilaMovimiento'
import { ChipCategoria } from '../../components/common/IconoCategoria'
import { Deslizable } from '../../components/ui/Deslizable'
import { borrarConDeshacer } from '../personal/services/transactionService'
import { useContador } from '../../lib/efectos'
import { RitmoGasto } from './RitmoGasto'
import type { Category } from '../../types'

export function PaginaInicio() {
  const navigate = useNavigate()
  const { nombre, ocultarImportes } = useAjustes()
  const ahora = new Date()
  const mes = claveMes(ahora)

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
  const ultimos = useMemo(
    () => [...movimientos].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 5),
    [movimientos],
  )

  // Mi saldo en cada grupo
  const saldosGrupos = useMemo(
    () =>
      grupos
        .map((g) => ({
          grupo: g,
          saldo: calcularSaldos(g.members, gastosGrupo.filter((e) => e.groupId === g.id)).get(g.meId) ?? 0,
        }))
        .sort((a, b) => Math.abs(b.saldo) - Math.abs(a.saldo)),
    [grupos, gastosGrupo],
  )
  const meDeben = redondear(saldosGrupos.reduce((s, x) => s + Math.max(0, x.saldo), 0))
  const debo = redondear(saldosGrupos.reduce((s, x) => s + Math.max(0, -x.saldo), 0))

  const limite = presupuesto?.limitAmount ?? 0
  const quedan = redondear(limite - resumen.totalExpense)
  const dias = diasRestantesMes(ahora)
  const proximos = recurrentes.slice(0, 3)
  const cargado = movimientosCrudos !== undefined && gruposCrudos !== undefined
  const vacio = cargado && movimientos.length === 0 && grupos.length === 0
  const grande = useContador(limite > 0 ? Math.abs(quedan) : resumen.balance)

  const saludo = ahora.getHours() < 14 ? 'Buenos días' : ahora.getHours() < 21 ? 'Buenas tardes' : 'Buenas noches'
  const fechaLarga = ahora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="space-y-7">
      <CabeceraPagina
        subtitulo={fechaLarga.charAt(0).toUpperCase() + fechaLarga.slice(1)}
        titulo={nombre ? `${saludo}, ${nombre.split(' ')[0]}` : saludo}
        accion={
          <button
            onClick={() => guardarAjustes({ ocultarImportes: !ocultarImportes })}
            aria-label={ocultarImportes ? 'Mostrar importes' : 'Ocultar importes'}
            className="grid place-items-center w-11 h-11 rounded-full"
            style={{ background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--muted)' }}
          >
            {ocultarImportes ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        }
      />

      <div className="grid gap-7 xl:grid-cols-[1.15fr_1fr] xl:items-start">
        <div className="space-y-7">
          {/* 1. Ticket del mes */}
          <section className="ticket" aria-label={`Resumen de ${nombreMes(ahora)}`} style={{ boxShadow: 'var(--shadow)' }}>
            <div className="px-6 pt-5 pb-6 space-y-4">
              <div className="flex items-center justify-between text-sm" style={{ color: 'var(--ticket-muted)' }}>
                <span className="font-semibold">{nombreMes(ahora)}</span>
                <button onClick={() => navigate('/personal?vista=presupuestos')} className="font-semibold underline-offset-4 hover:underline min-h-8">
                  {limite > 0 ? `Presupuesto ${dinero(limite, { decimales: 0 })}` : 'Fijar presupuesto'}
                </button>
              </div>
              <div>
                <p className="text-[15px]" style={{ color: 'var(--ticket-muted)' }}>
                  {limite > 0 ? (quedan >= 0 ? 'Te quedan para gastar' : 'Te has pasado del presupuesto') : 'Balance del mes'}
                </p>
                <p
                  className="num text-[44px] leading-[1.05] font-extrabold mt-1"
                  style={{ color: limite > 0 && quedan < 0 ? '#ff8a8f' : '#5ff0c0' }}
                >
                  {ocultarImportes ? '•••,•• €' : dinero(grande)}
                </p>
                {(limite > 0 || resumen.totalExpense > 0) && (
                  <div className="mt-4 space-y-2">
                    <RitmoGasto movimientos={delMes} limite={limite} fecha={ahora} />
                    <div className="flex justify-between text-[13px]" style={{ color: 'var(--ticket-muted)' }}>
                      <span>Día 1</span>
                      {limite > 0 && quedan > 0 && !ocultarImportes ? (
                        <span>
                          Unos <b className="text-[var(--ticket-text)]">{dinero(quedan / dias, { decimales: 0 })}</b> al día durante {dias} {dias === 1 ? 'día' : 'días'}
                        </span>
                      ) : (
                        <span>Hoy</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="ticket-perforado mx-5" />
            <div className="grid grid-cols-2 items-center px-6 h-[78px]">
              <div className="flex items-center gap-2.5">
                <ArrowDownLeft size={18} style={{ color: '#5ff0c0' }} aria-hidden />
                <div>
                  <p className="text-[13px]" style={{ color: 'var(--ticket-muted)' }}>
                    Ingresos
                  </p>
                  <p className="num font-bold text-[17px]">{ocultarImportes ? '•••' : dinero(resumen.totalIncome)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <ArrowUpRight size={18} style={{ color: '#ff8a8f' }} aria-hidden />
                <div>
                  <p className="text-[13px]" style={{ color: 'var(--ticket-muted)' }}>
                    Gastos
                  </p>
                  <p className="num font-bold text-[17px]">{ocultarImportes ? '•••' : dinero(resumen.totalExpense)}</p>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Accesos rápidos */}
          <div className="grid grid-cols-4 gap-2">
            <Rapido icono={<ArrowUpRight size={22} />} texto="Gasto" color="var(--out)" onClick={() => abrirHoja({ tipo: 'movimiento', movimiento: 'gasto' })} />
            <Rapido icono={<ArrowDownLeft size={22} />} texto="Ingreso" color="var(--in)" onClick={() => abrirHoja({ tipo: 'movimiento', movimiento: 'ingreso' })} />
            <Rapido icono={<Users size={22} />} texto="En grupo" color="#6366F1" onClick={() => abrirHoja({ tipo: 'gastoGrupo' })} />
            <Rapido icono={<PiggyBank size={22} />} texto="Ahorrar" color="#C98A00" onClick={() => navigate('/personal?vista=metas')} />
          </div>

          <AvisoInstalar />

          {vacio && (
            <div className="card p-5 space-y-2">
              <p className="font-bold text-[17px]">Empieza por apuntar un gasto</p>
              <p className="text-[15px]" style={{ color: 'var(--muted)' }}>
                Pulsa el botón + cada vez que pagues algo. Si compartes gastos con amigos o compañeros de piso, crea un grupo y la app calculará quién debe a quién.
              </p>
            </div>
          )}

          {/* 3. Grupos */}
          {saldosGrupos.length > 0 && (
            <section>
              <TituloSeccion accion={<Enlace onClick={() => navigate('/grupos')}>Ver grupos</Enlace>}>En tus grupos</TituloSeccion>
              <div className="card overflow-hidden">
                <div className="grid grid-cols-2 border-b" style={{ borderColor: 'var(--line)' }}>
                  <div className="p-4">
                    <p className="text-[13px]" style={{ color: 'var(--muted)' }}>
                      Te deben
                    </p>
                    <Importe valor={meDeben} tono="in" className="text-2xl font-extrabold" />
                  </div>
                  <div className="p-4 border-l" style={{ borderColor: 'var(--line)' }}>
                    <p className="text-[13px]" style={{ color: 'var(--muted)' }}>
                      Debes
                    </p>
                    <Importe valor={debo} tono={debo > 0 ? 'out' : undefined} className="text-2xl font-extrabold" />
                  </div>
                </div>
                <div className="p-1.5">
                  {saldosGrupos.slice(0, 3).map(({ grupo, saldo }) => (
                    <button
                      key={grupo.id}
                      onClick={() => navigate(`/grupos/${grupo.id}`)}
                      className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-left active:bg-[var(--surface-2)]"
                    >
                      <span className="grid place-items-center w-10 h-10 rounded-xl text-xl shrink-0" style={{ background: `${grupo.color}22` }}>
                        {grupo.emoji}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-semibold truncate">{grupo.name}</span>
                        <span className="block text-[13px]" style={{ color: 'var(--muted)' }}>
                          {grupo.members.length} personas
                        </span>
                      </span>
                      <span className="text-right shrink-0">
                        <span className="block text-[12px]" style={{ color: 'var(--muted)' }}>
                          {Math.abs(saldo) < 0.01 ? 'En paz' : saldo > 0 ? 'Te deben' : 'Debes'}
                        </span>
                        {Math.abs(saldo) >= 0.01 && <Importe valor={Math.abs(saldo)} tono={saldo > 0 ? 'in' : 'out'} className="font-bold" />}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>

        <div className="space-y-7">
          {/* 4. Próximos cargos */}
          {proximos.length > 0 && (
            <section>
              <TituloSeccion accion={<Enlace onClick={() => navigate('/personal?vista=recurrentes')}>Gestionar</Enlace>}>Próximos cargos</TituloSeccion>
              <div className="card p-1.5">
                {proximos.map((r) => {
                  const cat = mapaCat.get(r.categoryId)
                  const hoy = r.nextDate === hoyIso()
                  return (
                    <div key={r.id} className="flex items-center gap-3 px-2.5 py-2.5">
                      <ChipCategoria icono={cat?.icon ?? 'Repeat'} color={cat?.color ?? '#64748B'} tam={38} />
                      <span className="flex-1 min-w-0">
                        <span className="block font-semibold truncate">{r.note || cat?.name}</span>
                        <span className="block text-[13px]" style={{ color: hoy ? 'var(--warn)' : 'var(--muted)' }}>
                          {fechaRelativa(r.nextDate)}
                        </span>
                      </span>
                      <Importe valor={r.type === 'ingreso' ? r.amount : -r.amount} tono={r.type === 'ingreso' ? 'in' : undefined} signo className="font-bold" />
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* 5. Últimos movimientos */}
          {ultimos.length > 0 && (
            <section>
              <TituloSeccion accion={<Enlace onClick={() => navigate('/personal')}>Ver todo</Enlace>}>Últimos movimientos</TituloSeccion>
              <div className="card p-1.5">
                {ultimos.map((t) => (
                  <Deslizable key={t.id} onEliminar={() => borrarConDeshacer(t)}>
                    <FilaMovimiento
                      movimiento={t}
                      categoria={mapaCat.get(t.categoryId)}
                      mostrarFecha={fechaRelativa(t.date)}
                      onClick={() => abrirHoja({ tipo: 'movimiento', movimiento: t.type, editar: t })}
                    />
                  </Deslizable>
                ))}
              </div>
            </section>
          )}

          {/* 6. Huchas */}
          {metas.length > 0 && (
            <section>
              <TituloSeccion accion={<Enlace onClick={() => navigate('/personal?vista=metas')}>Ver huchas</Enlace>}>Tus huchas</TituloSeccion>
              <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                {metas.map((m) => {
                  const pct = m.target > 0 ? (m.saved / m.target) * 100 : 0
                  return (
                    <button
                      key={m.id}
                      onClick={() => navigate('/personal?vista=metas')}
                      className="card p-4 min-w-[168px] text-left space-y-3 shrink-0"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-2xl" aria-hidden>
                          {m.emoji}
                        </span>
                        <span className="num text-sm font-bold" style={{ color: 'var(--muted)' }}>
                          {Math.round(pct)}%
                        </span>
                      </div>
                      <div>
                        <p className="font-semibold truncate">{m.name}</p>
                        <p className="text-[13px]" style={{ color: 'var(--muted)' }}>
                          <Importe valor={m.saved} /> de <Importe valor={m.target} />
                        </p>
                      </div>
                      <Progreso valor={pct} color={m.color} alto={6} />
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {ultimos.length === 0 && !vacio && (
            <div className="card p-5 flex items-center gap-3">
              <Receipt size={22} style={{ color: 'var(--muted)' }} />
              <p className="text-[15px]" style={{ color: 'var(--muted)' }}>
                Aún no has apuntado gastos personales.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Rapido({ icono, texto, color, onClick }: { icono: React.ReactNode; texto: string; color: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1.5 py-1 transition active:scale-95">
      <span className="grid place-items-center w-14 h-14 rounded-[18px]" style={{ background: 'var(--surface)', border: '1px solid var(--line)', color }}>
        {icono}
      </span>
      <span className="text-[13px] font-semibold" style={{ color: 'var(--muted)' }}>
        {texto}
      </span>
    </button>
  )
}

/** Banner para instalar la app (se puede cerrar) */
function AvisoInstalar() {
  const puede = usePuedeInstalar()
  const [cerrado, setCerrado] = useState(() => localStorage.getItem('splitwallet:aviso-instalar') === '1')
  if (cerrado || estaInstalada() || (!puede && !esIOS())) return null
  const cerrar = () => {
    localStorage.setItem('splitwallet:aviso-instalar', '1')
    setCerrado(true)
  }
  return (
    <div className="card p-4 flex gap-3.5 items-start">
      <span className="grid place-items-center w-10 h-10 rounded-xl shrink-0" style={{ background: 'color-mix(in srgb, var(--color-mint) 18%, transparent)', color: 'var(--in)' }}>
        <Download size={20} />
      </span>
      <div className="flex-1 space-y-2">
        <p className="font-bold">Instala SplitWallet en tu móvil</p>
        {puede ? (
          <>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              Se abre a pantalla completa y funciona sin conexión.
            </p>
            <Boton onClick={() => instalar()} className="min-h-10 text-sm">
              Instalar app
            </Boton>
          </>
        ) : (
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            En Safari, pulsa Compartir y luego «Añadir a pantalla de inicio».
          </p>
        )}
      </div>
      <button onClick={cerrar} aria-label="Cerrar aviso" className="grid place-items-center w-8 h-8 rounded-full" style={{ color: 'var(--faint)' }}>
        <X size={18} />
      </button>
    </div>
  )
}
