/**
 * PaginaInforme — informe mensual listo para guardar en PDF.
 * Sin librerías: es una página pensada para imprimir. "Guardar PDF" abre el diálogo
 * de impresión del sistema, donde se elige "Guardar como PDF" (Android, iPhone y PC).
 */
import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { db } from '../../db'
import { Boton } from '../../components/ui'
import { Logo } from '../../components/layout/BarraNavegacion'
import { useAjustes } from '../../lib/ajustes'
import { claveMes, nombreMes, sumarMeses, desdeIso } from '../../lib/fechas'
import { dinero, redondear } from '../../lib/dinero'
import { enDivisa } from '../../lib/divisas'
import { calcularResumen } from '../personal/services/transactionService'
import { calcularEstadisticasCategorias, compararConMesAnterior } from '../personal/services/budgetService'
import { porSemana } from '../personal/services/statsService'
import { calcularSaldos } from '../groups/services/groupService'

const METODOS: Record<string, string> = { tarjeta: 'Tarjeta', efectivo: 'Efectivo', bizum: 'Bizum', transferencia: 'Transferencia', otro: 'Otro' }

export function PaginaInforme() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { nombre } = useAjustes()

  const mes = useMemo(() => {
    const p = params.get('mes')
    if (p && /^\d{4}-\d{2}$/.test(p)) return new Date(Number(p.slice(0, 4)), Number(p.slice(5)) - 1, 1)
    return new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  }, [params])
  const clave = claveMes(mes)
  const claveAnterior = claveMes(sumarMeses(mes, -1))

  const movimientos = useLiveQuery(() => db.transactions.where('date').between(`${claveAnterior}-01`, `${clave}-32`).toArray(), [clave, claveAnterior]) ?? []
  const categorias = useLiveQuery(() => db.categories.toArray(), []) ?? []
  const presupuestos = useLiveQuery(() => db.budgets.where('monthYear').equals(clave).toArray(), [clave]) ?? []
  const grupos = useLiveQuery(() => db.groups.filter((g) => !g.archived).toArray(), []) ?? []
  const gastosGrupo = useLiveQuery(() => db.groupExpenses.toArray(), []) ?? []

  const delMes = useMemo(() => movimientos.filter((t) => t.date.startsWith(clave)).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt), [movimientos, clave])
  const r = calcularResumen(delMes)
  const rAnterior = calcularResumen(movimientos.filter((t) => t.date.startsWith(claveAnterior)))
  const comp = compararConMesAnterior(r.totalExpense, rAnterior.totalExpense)
  const { stats } = calcularEstadisticasCategorias(delMes, categorias)
  const global = presupuestos.find((b) => !b.categoryId)
  const ahorro = r.totalIncome > 0 ? Math.round((r.balance / r.totalIncome) * 100) : null
  const top = [...delMes].filter((t) => t.type === 'gasto').sort((a, b) => b.amount - a.amount).slice(0, 5)
  const nombreCat = (id: string) => categorias.find((c) => c.id === id)?.name ?? 'Otros'

  // Semanas que tocan el mes
  const finMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0)
  const semanas = porSemana(delMes, finMes, 6).filter((s) => s.gastos > 0 || desdeIso(s.clave) >= sumarMeses(mes, 0))
  const maxSemana = Math.max(1, ...semanas.map((s) => s.gastos))

  const saldosGrupos = grupos
    .map((g) => ({ g, saldo: calcularSaldos(g.members, gastosGrupo.filter((e) => e.groupId === g.id)).get(g.meId) ?? 0 }))
    .filter((x) => Math.abs(x.saldo) >= 0.01)

  const cambiarMes = (n: number) => setParams({ mes: claveMes(sumarMeses(mes, n)) }, { replace: true })

  return (
    <div className="pt-4 md:pt-8 space-y-4 informe-pagina">
      {/* Barra de herramientas (no sale en el PDF) */}
      <div className="no-imprimir flex flex-wrap items-center justify-between gap-3">
        <button onClick={() => navigate(-1)} className="flex items-center gap-0.5 min-h-11 pr-3 font-semibold -ml-1.5" style={{ color: 'var(--muted)' }}>
          <ChevronLeft size={24} /> Volver
        </button>
        <div className="flex items-center gap-1 rounded-full p-1" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
          <button aria-label="Mes anterior" onClick={() => cambiarMes(-1)} className="grid place-items-center w-9 h-9 rounded-full">
            <ChevronLeft size={20} />
          </button>
          <span className="text-[15px] font-bold min-w-[120px] text-center">{nombreMes(mes)}</span>
          <button aria-label="Mes siguiente" onClick={() => cambiarMes(1)} className="grid place-items-center w-9 h-9 rounded-full">
            <ChevronRight size={20} />
          </button>
        </div>
        <Boton onClick={() => window.print()} className="min-h-11">
          <Download size={18} /> Guardar PDF
        </Boton>
      </div>
      <p className="no-imprimir text-[14.5px] -mt-1" style={{ color: 'var(--muted)' }}>
        En la ventana que se abre, elige <b>Guardar como PDF</b> como impresora.
      </p>

      {/* El informe */}
      <article className="informe">
        <header className="flex items-center justify-between gap-4 pb-5 border-b-2 border-[#16193a]">
          <div className="flex items-center gap-3">
            <Logo tam={44} />
            <div>
              <p className="text-[13.5px] text-[#5d6385]">SplitWallet{nombre ? `, informe de ${nombre}` : ''}</p>
              <h1 className="text-[20px] sm:text-[26px] font-extrabold leading-tight">Informe de {nombreMes(mes).toLowerCase()}</h1>
            </div>
          </div>
          <p className="text-[12.5px] text-right text-[#5d6385]">
            Generado el
            <br />
            {new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </header>

        <section className="grid grid-cols-4 gap-3 py-5">
          <Cifra titulo="Ingresos" valor={dinero(r.totalIncome)} color="#0b9670" />
          <Cifra titulo="Gastos" valor={dinero(r.totalExpense)} color="#e0434b" />
          <Cifra titulo="Balance" valor={dinero(r.balance)} color={r.balance >= 0 ? '#0b9670' : '#e0434b'} />
          <Cifra titulo="Ahorro" valor={ahorro === null ? '—' : `${ahorro} %`} nota="de lo ingresado" />
        </section>

        <p className="text-[14.5px] text-[#3a3f63] pb-4">
          {rAnterior.totalExpense === 0
            ? `En ${nombreMes(sumarMeses(mes, -1), false).toLowerCase()} no apuntaste gastos.`
            : comp.diferencia === 0
            ? 'Has gastado lo mismo que el mes anterior.'
            : `Has gastado un ${comp.porcentajeVariacion.toLocaleString('es-ES')} % ${comp.haAumentado ? 'más' : 'menos'} que en ${nombreMes(sumarMeses(mes, -1), false).toLowerCase()} (${dinero(rAnterior.totalExpense)}).`}
          {global && ` Tu presupuesto era de ${dinero(global.limitAmount)}: ${r.totalExpense > global.limitAmount ? `te pasaste ${dinero(r.totalExpense - global.limitAmount)}` : `te sobraron ${dinero(global.limitAmount - r.totalExpense)}`}.`}
        </p>

        <div className="grid grid-cols-2 gap-6 informe-bloque">
          <section>
            <h2 className="informe-h2">Gastos por categoría</h2>
            {stats.length === 0 ? (
              <p className="text-[14.5px] text-[#5d6385]">Sin gastos este mes.</p>
            ) : (
              <table className="informe-tabla">
                <tbody>
                  {stats.map((s) => {
                    const limite = presupuestos.find((b) => b.categoryId === s.categoryId)?.limitAmount
                    return (
                      <tr key={s.categoryId}>
                        <td>
                          <span className="inline-block w-2.5 h-2.5 rounded-full mr-2 align-middle" style={{ background: s.color }} />
                          {s.categoryName}
                          {limite && <span className={`ml-1 text-[10px] ${s.total > limite ? 'text-[#e0434b] font-bold' : 'text-[#8e93b0]'}`}>/ {dinero(limite, { decimales: 0 })}</span>}
                        </td>
                        <td className="text-right whitespace-nowrap">{dinero(s.total)}</td>
                        <td className="text-right w-12 text-[#8e93b0]">{Math.round(s.percentage)} %</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </section>
          <section>
            <h2 className="informe-h2">Por semanas</h2>
            <div className="space-y-2">
              {semanas.map((s) => (
                <div key={s.clave} className="grid grid-cols-[92px_1fr_70px] items-center gap-2 text-[13.5px]">
                  <span className="text-[#5d6385]">Del {s.etiqueta}</span>
                  <span className="h-2.5 rounded-full bg-[#e9ecf3] overflow-hidden">
                    <span className="block h-full rounded-full bg-[#f2545b]" style={{ width: `${(s.gastos / maxSemana) * 100}%` }} />
                  </span>
                  <span className="text-right font-semibold">{dinero(s.gastos)}</span>
                </div>
              ))}
            </div>
            {top.length > 0 && (
              <>
                <h2 className="informe-h2 mt-5">Los 5 gastos más grandes</h2>
                <ol className="space-y-1 text-[14px]">
                  {top.map((t) => (
                    <li key={t.id} className="flex justify-between gap-3">
                      <span className="truncate">{t.note || nombreCat(t.categoryId)}</span>
                      <b className="whitespace-nowrap">{dinero(t.amount)}</b>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>
        </div>

        {saldosGrupos.length > 0 && (
          <section className="pt-6 informe-bloque">
            <h2 className="informe-h2">Cuentas pendientes en grupos</h2>
            <table className="informe-tabla">
              <tbody>
                {saldosGrupos.map(({ g, saldo }) => (
                  <tr key={g.id}>
                    <td>
                      {g.emoji} {g.name}
                    </td>
                    <td className={`text-right font-semibold ${saldo > 0 ? 'text-[#0b9670]' : 'text-[#e0434b]'}`}>{saldo > 0 ? `Te deben ${dinero(saldo)}` : `Debes ${dinero(-saldo)}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <section className="pt-6">
          <h2 className="informe-h2">Todos los movimientos ({delMes.length})</h2>
          <table className="informe-tabla informe-movs">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Concepto</th>
                <th>Categoría</th>
                <th>Pago</th>
                <th className="text-right">Importe</th>
              </tr>
            </thead>
            <tbody>
              {delMes.map((t) => (
                <tr key={t.id}>
                  <td className="whitespace-nowrap">{desdeIso(t.date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })}</td>
                  <td>
                    {t.note || '—'}
                    {t.original && <span className="text-[10px] text-[#8e93b0]"> ({enDivisa(t.original.amount, t.original.currency)})</span>}
                  </td>
                  <td>{nombreCat(t.categoryId)}</td>
                  <td>{METODOS[t.paymentMethod]}</td>
                  <td className={`text-right whitespace-nowrap font-semibold ${t.type === 'ingreso' ? 'text-[#0b9670]' : ''}`}>
                    {t.type === 'ingreso' ? '+' : '−'}
                    {dinero(t.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4}>Balance del mes</td>
                <td className="text-right">{dinero(redondear(r.balance))}</td>
              </tr>
            </tfoot>
          </table>
        </section>

        <footer className="pt-6 text-[10px] text-[#8e93b0] text-center">Informe generado con SplitWallet. Los datos salen solo de este dispositivo.</footer>
      </article>
    </div>
  )
}

function Cifra({ titulo, valor, color = '#16193a', nota }: { titulo: string; valor: string; color?: string; nota?: string }) {
  return (
    <div className="rounded-xl p-3 bg-[#f2f4f8]">
      <p className="text-[12.5px] text-[#5d6385]">{titulo}</p>
      <p className="num text-[18px] font-extrabold" style={{ color }}>
        {valor}
      </p>
      {nota && <p className="text-[10px] text-[#8e93b0]">{nota}</p>}
    </div>
  )
}
