/**
 * PaginaGrupo — detalle de un grupo
 * - Ticket con mi saldo, el total del grupo y lo que me ha costado a mí
 * - Gastos: historial por fecha (los pagos entre amigos aparecen como "🤝")
 * - Saldos: barras por persona y la lista mínima de pagos para quedar en paz
 */
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Plus, Share2, Pencil, Archive, Trash2, Download, Receipt, ArrowRight, CheckCircle2, ArchiveRestore, Paperclip } from 'lucide-react'
import { db } from '../../db'
import { Boton, Importe, Segmentado, Vacio, Avatar, TituloSeccion } from '../../components/ui'
import { avisar, confirmar } from '../../components/ui/feedback'
import { abrirHoja } from '../../lib/acciones'
import { dinero } from '../../lib/dinero'
import { enDivisa } from '../../lib/divisas'
import { fechaRelativa } from '../../lib/fechas'
import { useAjustes } from '../../lib/ajustes'
import { calcularSaldos, simplificarDeudas, totalGastado, miGastoReal, registrarPago, textoResumen, eliminarGrupo, actualizarGrupo } from './services/groupService'
import { FormularioGrupo } from './components/FormularioGrupo'
import type { GroupExpense, Settlement } from '../../types'

export function PaginaGrupo() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { ocultarImportes } = useAjustes()
  const grupo = useLiveQuery(() => db.groups.get(id), [id])
  const gastos = useLiveQuery(() => db.groupExpenses.where('groupId').equals(id).toArray(), [id]) ?? []
  const [vista, setVista] = useState<'gastos' | 'saldos'>('gastos')
  const [editar, setEditar] = useState(false)

  const nombres = useMemo(() => new Map((grupo?.members ?? []).map((m) => [m.id, m.id === grupo?.meId ? 'Tú' : m.name])), [grupo])
  const saldos = useMemo(() => (grupo ? calcularSaldos(grupo.members, gastos) : new Map<string, number>()), [grupo, gastos])
  const pagos = useMemo(() => simplificarDeudas(saldos), [saldos])
  const ordenados = useMemo(() => [...gastos].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [gastos])
  const porDia = useMemo(() => {
    const m = new Map<string, GroupExpense[]>()
    for (const g of ordenados) m.set(g.date, [...(m.get(g.date) ?? []), g])
    return [...m]
  }, [ordenados])

  if (grupo === undefined) return null
  if (grupo === null || !grupo) {
    return (
      <div className="pt-10">
        <Vacio icono={<Receipt size={26} />} titulo="Este grupo ya no existe" texto="Puede que se haya borrado." accion={<Boton onClick={() => navigate('/grupos')}>Ver grupos</Boton>} />
      </div>
    )
  }

  const miSaldo = saldos.get(grupo.meId) ?? 0
  const total = totalGastado(gastos)
  const miGasto = miGastoReal(gastos, grupo.meId)
  const maxAbs = Math.max(1, ...[...saldos.values()].map(Math.abs))

  const compartir = async () => {
    const texto = textoResumen(grupo, gastos, (n) => dinero(n))
    try {
      if (navigator.share) await navigator.share({ title: grupo.name, text: texto })
      else {
        await navigator.clipboard.writeText(texto)
        avisar('Resumen copiado. Pégalo en WhatsApp')
      }
    } catch {
      // El usuario canceló el menú de compartir
    }
  }

  const exportar = () => {
    const filas = [['Fecha', 'Concepto', 'Pagó', 'Importe', ...grupo.members.map((m) => m.name)]]
    for (const g of ordenados) {
      filas.push([g.date, g.description, nombres.get(g.paidBy) ?? '', g.amount.toFixed(2).replace('.', ','), ...grupo.members.map((m) => (g.shares.find((s) => s.memberId === m.id)?.amount ?? 0).toFixed(2).replace('.', ','))])
    }
    const csv = '﻿' + filas.map((f) => f.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `${grupo.name}.csv`
    a.click()
    avisar('CSV descargado')
  }

  const saldar = async (p: Settlement) => {
    const ok = await confirmar({
      titulo: 'Registrar pago',
      texto: `${nombres.get(p.from)} ${p.from === grupo.meId ? 'has pagado' : 'ha pagado'} ${dinero(p.amount)} a ${nombres.get(p.to) === 'Tú' ? 'ti' : nombres.get(p.to)}.`,
      confirmar: 'Marcar como pagado',
    })
    if (!ok) return
    await registrarPago(grupo.id, p, new Map(grupo.members.map((m) => [m.id, m.name])))
    avisar('Pago registrado')
  }

  const borrar = async () => {
    if (await confirmar({ titulo: `Borrar «${grupo.name}»`, texto: 'Se borrarán el grupo y todos sus gastos. No se puede deshacer.', confirmar: 'Borrar grupo', peligro: true })) {
      await eliminarGrupo(grupo.id)
      navigate('/grupos', { replace: true })
      avisar('Grupo borrado')
    }
  }

  return (
    <div className="space-y-6 pt-3 md:pt-8">
      {/* Barra superior */}
      <div className="flex items-center justify-between gap-2">
        <button onClick={() => navigate('/grupos')} className="flex items-center gap-0.5 min-h-11 pr-3 font-semibold -ml-1.5" style={{ color: 'var(--muted)' }}>
          <ChevronLeft size={24} /> Grupos
        </button>
        <div className="flex gap-1.5">
          <IconoAccion etiqueta="Compartir resumen" onClick={compartir}>
            <Share2 size={19} />
          </IconoAccion>
          <IconoAccion etiqueta="Editar grupo" onClick={() => setEditar(true)}>
            <Pencil size={19} />
          </IconoAccion>
        </div>
      </div>

      <div className="flex items-center gap-3.5">
        <span className="grid place-items-center w-14 h-14 rounded-2xl text-3xl shrink-0" style={{ background: `${grupo.color}26` }}>
          {grupo.emoji}
        </span>
        <div className="min-w-0">
          <h1 className="text-[28px] md:text-4xl font-extrabold leading-tight truncate">{grupo.name}</h1>
          <p className="text-sm truncate" style={{ color: 'var(--muted)' }}>
            {grupo.members.map((m) => (m.id === grupo.meId ? 'tú' : m.name)).join(', ')}
          </p>
        </div>
      </div>

      {/* Ticket con mi saldo */}
      <section className="ticket" style={{ boxShadow: 'var(--shadow)' }}>
        <div className="px-6 pt-5 pb-6">
          <p className="text-[15px]" style={{ color: 'var(--ticket-muted)' }}>
            {Math.abs(miSaldo) < 0.01 ? 'Estás en paz' : miSaldo > 0 ? 'Te deben' : 'Debes'}
          </p>
          <p className="num text-[44px] leading-[1.05] font-extrabold mt-1" style={{ color: Math.abs(miSaldo) < 0.01 ? 'var(--ticket-text)' : miSaldo > 0 ? '#5ff0c0' : '#ff8a8f' }}>
            {ocultarImportes ? '•••,•• €' : dinero(Math.abs(miSaldo))}
          </p>
          {pagos.length > 0 && (
            <div className="mt-4">
              <button
                onClick={() => setVista('saldos')}
                className="inline-flex items-center gap-2 px-4 min-h-10 rounded-full text-sm font-bold"
                style={{ background: 'rgba(255,255,255,.1)', color: 'var(--ticket-text)' }}
              >
                Ver cómo saldar <ArrowRight size={16} />
              </button>
            </div>
          )}
        </div>
        <div className="ticket-perforado mx-5" />
        <div className="grid grid-cols-2 items-center px-6 h-[78px]">
          <div>
            <p className="text-[13px]" style={{ color: 'var(--ticket-muted)' }}>
              Gasto del grupo
            </p>
            <p className="num font-bold text-[17px]">{ocultarImportes ? '•••' : dinero(total)}</p>
          </div>
          <div>
            <p className="text-[13px]" style={{ color: 'var(--ticket-muted)' }}>
              Lo que te ha costado
            </p>
            <p className="num font-bold text-[17px]">{ocultarImportes ? '•••' : dinero(miGasto)}</p>
          </div>
        </div>
      </section>

      <Boton bloque onClick={() => abrirHoja({ tipo: 'gastoGrupo', grupoId: grupo.id })} disabled={grupo.archived}>
        <Plus size={20} /> Añadir gasto
      </Boton>

      <Segmentado
        etiqueta="Vista del grupo"
        valor={vista}
        onCambiar={setVista}
        opciones={[
          { valor: 'gastos', texto: `Gastos (${gastos.filter((g) => !g.isSettlement).length})` },
          { valor: 'saldos', texto: 'Saldos' },
        ]}
      />

      {vista === 'gastos' &&
        (ordenados.length === 0 ? (
          <Vacio icono={<Receipt size={26} />} titulo="Sin gastos todavía" texto="Apunta el primero: quién pagó, cuánto y entre quiénes se reparte." />
        ) : (
          <div className="space-y-4">
            {porDia.map(([fecha, lista]) => (
              <section key={fecha}>
                <h4 className="px-2 mb-1.5 text-[13px] font-semibold capitalize" style={{ color: 'var(--muted)' }}>
                  {fechaRelativa(fecha)}
                </h4>
                <div className="card p-1.5">
                  {lista.map((g) => (
                    <FilaGasto
                      key={g.id}
                      gasto={g}
                      meId={grupo.meId}
                      nombres={nombres}
                      onClick={async () => {
                        if (!g.isSettlement) return abrirHoja({ tipo: 'gastoGrupo', grupoId: grupo.id, editar: g })
                        if (await confirmar({ titulo: 'Anular pago', texto: 'Se borrará este pago y los saldos volverán a como estaban.', confirmar: 'Anular pago', peligro: true })) {
                          await db.groupExpenses.delete(g.id)
                          avisar('Pago anulado', () => db.groupExpenses.put(g))
                        }
                      }}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ))}

      {vista === 'saldos' && (
        <div className="space-y-6">
          <div className="card p-4 space-y-3.5">
            {grupo.members.map((m) => {
              const s = saldos.get(m.id) ?? 0
              const ancho = (Math.abs(s) / maxAbs) * 50
              return (
                <div key={m.id} className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <Avatar nombre={m.name} tam={28} />
                    <span className="flex-1 font-semibold truncate">{m.id === grupo.meId ? `${m.name} (tú)` : m.name}</span>
                    <Importe valor={s} tono={Math.abs(s) < 0.01 ? undefined : 'auto'} signo className="font-bold" />
                  </div>
                  {/* Barra centrada: a la derecha le deben, a la izquierda debe */}
                  <div className="relative h-2 rounded-full" style={{ background: 'var(--surface-2)' }}>
                    <div className="absolute top-0 bottom-0 w-px left-1/2" style={{ background: 'var(--line)' }} />
                    <div
                      className="absolute top-0 bottom-0 rounded-full"
                      style={{ width: `${ancho}%`, left: s >= 0 ? '50%' : `${50 - ancho}%`, background: s >= 0 ? 'var(--color-mint)' : 'var(--out)' }}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <section>
            <TituloSeccion>Para quedar en paz</TituloSeccion>
            {pagos.length === 0 ? (
              <div className="card p-5 flex items-center gap-3">
                <CheckCircle2 size={24} style={{ color: 'var(--in)' }} />
                <p className="font-semibold">Nadie debe nada. ¡Cuentas claras!</p>
              </div>
            ) : (
              <div className="space-y-2">
                {pagos.map((p) => {
                  const meToca = p.from === grupo.meId || p.to === grupo.meId
                  return (
                    <div key={`${p.from}-${p.to}`} className="card p-3.5 flex items-center gap-3" style={meToca ? { borderColor: 'var(--muted)' } : undefined}>
                      <Avatar nombre={grupo.members.find((m) => m.id === p.from)?.name ?? '?'} tam={34} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[15px] truncate">
                          <b>{nombres.get(p.from)}</b> {p.from === grupo.meId ? 'pagas' : 'paga'} a <b>{nombres.get(p.to) === 'Tú' ? 'ti' : nombres.get(p.to)}</b>
                        </p>
                        <Importe valor={p.amount} className="font-extrabold text-lg" />
                      </div>
                      <Boton variante="secundario" className="min-h-10 text-sm px-3" onClick={() => saldar(p)} disabled={grupo.archived}>
                        Saldar
                      </Boton>
                    </div>
                  )
                })}
                <p className="text-[13px] px-1" style={{ color: 'var(--faint)' }}>
                  Es el mínimo de pagos posible. Cuando alguien haga el Bizum, pulsa «Saldar».
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Acciones del grupo */}
      <div className="grid grid-cols-3 gap-2 pt-2">
        <Boton variante="secundario" className="text-sm flex-col !gap-1 py-3 min-h-16" onClick={exportar}>
          <Download size={19} /> Exportar
        </Boton>
        <Boton
          variante="secundario"
          className="text-sm flex-col !gap-1 py-3 min-h-16"
          onClick={async () => {
            await actualizarGrupo(grupo.id, { archived: !grupo.archived })
            avisar(grupo.archived ? 'Grupo recuperado' : 'Grupo archivado')
          }}
        >
          {grupo.archived ? <ArchiveRestore size={19} /> : <Archive size={19} />} {grupo.archived ? 'Recuperar' : 'Archivar'}
        </Boton>
        <Boton variante="peligro" className="text-sm flex-col !gap-1 py-3 min-h-16" onClick={borrar}>
          <Trash2 size={19} /> Borrar
        </Boton>
      </div>

      <FormularioGrupo abierto={editar} editar={grupo} onCerrar={() => setEditar(false)} />
    </div>
  )
}

function IconoAccion({ etiqueta, onClick, children }: { etiqueta: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={etiqueta} title={etiqueta} className="grid place-items-center w-11 h-11 rounded-full" style={{ background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--muted)' }}>
      {children}
    </button>
  )
}

function FilaGasto({ gasto: g, meId, nombres, onClick }: { gasto: GroupExpense; meId: string; nombres: Map<string, string>; onClick: () => void }) {
  const miParte = g.shares.find((s) => s.memberId === meId)?.amount ?? 0
  const pagueYo = g.paidBy === meId
  const efecto = (pagueYo ? g.amount : 0) - miParte // + me deben, - debo

  if (g.isSettlement) {
    return (
      <button onClick={onClick} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left active:bg-[var(--surface-2)]">
        <span className="grid place-items-center w-10 h-10 text-xl shrink-0">🤝</span>
        <span className="flex-1 min-w-0 text-[14px]" style={{ color: 'var(--muted)' }}>
          {nombres.get(g.paidBy)} {g.paidBy === meId ? 'pagaste' : 'pagó'} a {nombres.get(g.shares[0]?.memberId) === 'Tú' ? 'ti' : nombres.get(g.shares[0]?.memberId)}
        </span>
        <Importe valor={g.amount} className="font-semibold text-[14px]" />
      </button>
    )
  }

  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left active:bg-[var(--surface-2)]">
      <span className="grid place-items-center w-11 h-11 rounded-[14px] text-2xl shrink-0" style={{ background: 'var(--surface-2)' }}>
        {g.emoji}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-semibold text-[15px] truncate">{g.description}</span>
        <span className="block text-[13px] truncate" style={{ color: 'var(--muted)' }}>
          {pagueYo ? 'Pagaste' : `Pagó ${nombres.get(g.paidBy)}`} {g.original ? enDivisa(g.original.amount, g.original.currency) : <Importe valor={g.amount} />}
          {g.hasReceipt && <Paperclip size={12} className="inline ml-1 -mt-0.5" aria-label="Con foto del ticket" />}
        </span>
      </span>
      <span className="text-right shrink-0">
        <span className="block text-[12px]" style={{ color: 'var(--muted)' }}>
          {Math.abs(efecto) < 0.01 ? (miParte > 0 ? 'Tu parte' : 'No participas') : efecto > 0 ? 'Te deben' : 'Debes'}
        </span>
        {(Math.abs(efecto) >= 0.01 || miParte > 0) && <Importe valor={Math.abs(efecto) >= 0.01 ? Math.abs(efecto) : miParte} tono={efecto > 0.009 ? 'in' : efecto < -0.009 ? 'out' : undefined} className="font-bold" />}
      </span>
    </button>
  )
}
