/**
 * PaginaGrupo — detalle de un grupo
 * - Ticket con mi saldo, el total del grupo y lo que me ha costado a mí
 * - Gastos: historial por fecha (los pagos entre amigos aparecen como "🤝")
 * - Saldos: barras por persona y la lista mínima de pagos para quedar en paz
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Plus, Share2, Pencil, Archive, Trash2, Download, Receipt, CheckCircle2, ArchiveRestore, Paperclip, Link2, LogOut, Copy, Cloud } from 'lucide-react'
import { db } from '../../db'
import { Boton, Importe, Segmentado, Vacio, Avatar, TituloSeccion } from '../../components/ui'
import { Hero, Hoja, CifraGrande, degradadoGrupo } from '../../components/ui/Hero'
import { useContador, useTituloCompacto } from '../../lib/efectos'
import { avisar, confirmar } from '../../components/ui/feedback'
import { abrirHoja } from '../../lib/acciones'
import { dinero } from '../../lib/dinero'
import { enDivisa } from '../../lib/divisas'
import { fechaRelativa } from '../../lib/fechas'
import { useAjustes } from '../../lib/ajustes'
import { calcularSaldos, simplificarDeudas, totalGastado, miGastoReal, registrarPago, textoResumen, eliminarGrupo, actualizarGrupo, puedoEditarGrupo, puedoEditarGasto } from './services/groupService'
import { generarFijos } from './services/fijosService'
import { ResumenMes } from './components/ResumenMes'
import { GastosFijos } from './components/GastosFijos'
import { useFotos, usePerfilesConocidos } from '../../lib/perfil'
import { useUsuario } from '../../lib/cuenta'
import { sincronizar } from '../../lib/sync'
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
  const foto = useFotos()
  const usuario = useUsuario()
  const conocidos = usePerfilesConocidos()
  useEffect(() => {
    void generarFijos(id)
    void sincronizar()
  }, [id])

  const nombres = useMemo(() => new Map((grupo?.members ?? []).map((m) => [m.id, m.id === grupo?.meId ? 'Tú' : m.name])), [grupo])
  const saldos = useMemo(() => (grupo ? calcularSaldos(grupo.members, gastos) : new Map<string, number>()), [grupo, gastos])
  const pagos = useMemo(() => simplificarDeudas(saldos), [saldos])
  const ordenados = useMemo(() => [...gastos].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [gastos])
  const porDia = useMemo(() => {
    const m = new Map<string, GroupExpense[]>()
    for (const g of ordenados) m.set(g.date, [...(m.get(g.date) ?? []), g])
    return [...m]
  }, [ordenados])

  const cifra = useContador(Math.abs(grupo ? (saldos.get(grupo.meId) ?? 0) : 0))
  const refTitulo = useTituloCompacto(grupo?.name ?? '')

  if (grupo === undefined) return null
  if (grupo === null || !grupo) {
    return (
      <div className="pt-10">
        <Vacio icono={<Receipt size={26} />} titulo="Este grupo ya no existe" texto="Puede que se haya borrado." accion={<Boton onClick={() => navigate('/grupos')}>Ver grupos</Boton>} />
      </div>
    )
  }

  const editable = puedoEditarGrupo(grupo)
  const compartido = grupo.members.some((m) => m.userId && m.userId !== usuario?.id)
  const nombreAutor = (autor?: string) => (autor && autor !== usuario?.id ? grupo.members.find((m) => m.userId === autor)?.name : undefined)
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

  const invitar = async () => {
    let codigo = grupo.codigo
    if (!codigo) {
      codigo = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('')
      await actualizarGrupo(grupo.id, { codigo })
      await sincronizar()
    }
    const url = `${location.origin}/unirse/${codigo}`
    const texto = `Únete a «${grupo.name}» en SplitWallet para apuntar los gastos juntos:`
    try {
      if (navigator.share) await navigator.share({ title: grupo.name, text: texto, url })
      else {
        await navigator.clipboard.writeText(`${texto} ${url}`)
        avisar('Enlace copiado. Pásalo por WhatsApp')
      }
    } catch {
      // cancelado
    }
  }

  const salirse = async () => {
    if (!(await confirmar({ titulo: `Salir de «${grupo.name}»`, texto: 'Dejarás de ver el grupo. Tus gastos se quedan para los demás.', confirmar: 'Salir del grupo', peligro: true }))) return
    await eliminarGrupo(grupo.id)
    navigate('/grupos', { replace: true })
    avisar('Has salido del grupo')
  }

  const borrar = async () => {
    if (await confirmar({ titulo: `Borrar «${grupo.name}»`, texto: 'Se borrarán el grupo y todos sus gastos. No se puede deshacer.', confirmar: 'Borrar grupo', peligro: true })) {
      await eliminarGrupo(grupo.id)
      navigate('/grupos', { replace: true })
      avisar('Grupo borrado')
    }
  }

  const panelSaldos = (
        <div className="space-y-6">
          <div className="card p-4 space-y-3.5">
            {grupo.members.map((m) => {
              const s = saldos.get(m.id) ?? 0
              const ancho = (Math.abs(s) / maxAbs) * 50
              return (
                <div key={m.id} className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <Avatar nombre={m.name} foto={foto(m, grupo.meId)} tam={28} />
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
                  const cobrador = grupo.members.find((m) => m.id === p.to)
                  const datosCobro = cobrador?.userId ? conocidos[cobrador.userId] : undefined
                  return (
                    <div key={`${p.from}-${p.to}`} className="card p-3.5 flex items-center gap-3" style={meToca ? { borderColor: 'var(--muted)' } : undefined}>
                      <Avatar nombre={grupo.members.find((m) => m.id === p.from)?.name ?? '?'} foto={foto(grupo.members.find((m) => m.id === p.from), grupo.meId)} tam={34} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[15px] truncate">
                          <b>{nombres.get(p.from)}</b> {p.from === grupo.meId ? 'pagas' : 'paga'} a <b>{nombres.get(p.to) === 'Tú' ? 'ti' : nombres.get(p.to)}</b>
                        </p>
                        <Importe valor={p.amount} className="font-extrabold text-lg" />
                        {p.from === grupo.meId && (datosCobro?.bizum || datosCobro?.iban) && (
                          <button
                            onClick={async () => {
                              const dato = (datosCobro.bizum || datosCobro.iban) as string
                              await navigator.clipboard.writeText(dato.replace(/\s+/g, '')).catch(() => undefined)
                              avisar(`${datosCobro.bizum ? 'Bizum' : 'IBAN'} copiado`)
                            }}
                            className="mt-1 flex items-center gap-1.5 text-[13.5px] font-semibold"
                            style={{ color: 'var(--in)' }}
                          >
                            <Copy size={13} /> {datosCobro.bizum ? `Bizum ${datosCobro.bizum}` : `IBAN ${datosCobro.iban}`}
                          </button>
                        )}
                      </div>
                      <Boton variante="secundario" className="min-h-10 text-[15px] px-3" onClick={() => saldar(p)} disabled={grupo.archived}>
                        Saldar
                      </Boton>
                    </div>
                  )
                })}
                <p className="text-[14.5px] px-1" style={{ color: 'var(--faint)' }}>
                  Es el mínimo de pagos posible. Cuando alguien haga el Bizum, pulsa «Saldar».
                </p>
              </div>
            )}
          </section>
        </div>
  )

  return (
    <div>
      <Hero fondo={degradadoGrupo(grupo.color)} luces={['#ffffff', grupo.color, '#2EE6A6']}>
        <span className="absolute -right-6 -bottom-10 text-[190px] leading-none opacity-[.18] pointer-events-none select-none" aria-hidden>
          {grupo.emoji}
        </span>
        <div className="relative px-4 md:px-6">
          <div className="flex items-center justify-between gap-2">
            <button onClick={() => navigate('/grupos')} aria-label="Volver a grupos" className="grid place-items-center w-10 h-10 rounded-full" style={{ background: 'rgba(255,255,255,.22)' }}>
              <ChevronLeft size={22} />
            </button>
            <div className="flex gap-2">
              <button onClick={compartir} aria-label="Compartir resumen" title="Compartir resumen" className="grid place-items-center w-10 h-10 rounded-full" style={{ background: 'rgba(255,255,255,.22)' }}>
                <Share2 size={18} />
              </button>
              {editable && (
                <button onClick={() => setEditar(true)} aria-label="Editar grupo" title="Editar grupo" className="grid place-items-center w-10 h-10 rounded-full" style={{ background: 'rgba(255,255,255,.22)' }}>
                  <Pencil size={18} />
                </button>
              )}
            </div>
          </div>
          <h1 ref={refTitulo} className="text-[28px] font-extrabold tracking-tight leading-tight mt-4 truncate">{grupo.name}</h1>
          <div className="flex items-center gap-2 mt-2">
            <div className="flex -space-x-2">
              {grupo.members.slice(0, 6).map((m) => (
                <Avatar key={m.id} nombre={m.name} foto={foto(m, grupo.meId)} tam={28} borde="rgba(255,255,255,.9)" />
              ))}
            </div>
            <span className="text-[14.5px] font-semibold text-[color:var(--h-muted)]">{grupo.members.length} personas</span>
            {compartido && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12.5px] font-bold" style={{ background: 'rgba(255,255,255,.22)' }}>
                <Cloud size={13} /> Compartido
              </span>
            )}
          </div>
          <p className="text-[15px] font-semibold text-[color:var(--h-muted)] mt-6">{Math.abs(miSaldo) < 0.01 ? 'Estás en paz' : miSaldo > 0 ? 'Te deben' : 'Debes'}</p>
          <div className="mt-1">
            <CifraGrande valor={cifra} tam={52} />
          </div>
          <p className="text-[14.5px] font-semibold text-[color:var(--h-muted)] mt-2">
            Gasto del grupo {ocultarImportes ? '•••' : dinero(total)} · Te ha costado {ocultarImportes ? '•••' : dinero(miGasto)}
          </p>
          <div className="flex gap-2 mt-5">
            <button
              onClick={() => abrirHoja({ tipo: 'gastoGrupo', grupoId: grupo.id })}
              disabled={grupo.archived}
              className="flex items-center gap-1.5 px-4 min-h-11 rounded-full bg-[var(--h-btn-bg)] text-[color:var(--h-btn-fg)] font-extrabold text-[15px] disabled:opacity-50 transition active:scale-95"
            >
              <Plus size={18} strokeWidth={2.6} /> Añadir gasto
            </button>
            {pagos.length > 0 && (
              <button onClick={() => setVista('saldos')} className="px-4 min-h-11 rounded-full font-extrabold text-[15px] transition active:scale-95" style={{ background: 'rgba(255,255,255,.22)' }}>
                Saldar
              </button>
            )}
          </div>
        </div>
      </Hero>

      <Hoja className="lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-5 lg:items-start">
      <div className="space-y-4 min-w-0">
      <div className="lg:hidden">
      <Segmentado
        etiqueta="Vista del grupo"
        valor={vista}
        onCambiar={setVista}
        opciones={[
          { valor: 'gastos', texto: `Gastos (${gastos.filter((g) => !g.isSettlement).length})` },
          { valor: 'saldos', texto: 'Saldos' },
        ]}
      />
      </div>

      {vista === 'gastos' && (
        <div className="space-y-6 lg:hidden">
          <ResumenMes grupo={grupo} gastos={gastos} />
          <GastosFijos grupo={grupo} />
        </div>
      )}

      <div className={vista === 'gastos' ? 'space-y-4' : 'hidden lg:block space-y-4'}>
      <h2 className="hidden lg:block text-[17px] font-extrabold px-1">Gastos ({gastos.filter((g) => !g.isSettlement).length})</h2>
      {ordenados.length === 0 ? (
          <Vacio icono={<Receipt size={26} />} titulo="Sin gastos todavía" texto="Apunta el primero: quién pagó, cuánto y entre quiénes se reparte." />
        ) : (
          <div className="space-y-4">
            {porDia.map(([fecha, lista]) => (
              <section key={fecha}>
                <h4 className="px-2 mb-1.5 text-[14.5px] font-semibold capitalize" style={{ color: 'var(--muted)' }}>
                  {fechaRelativa(fecha)}
                </h4>
                <div className="card p-1.5">
                  {lista.map((g) => (
                    <FilaGasto
                      key={g.id}
                      gasto={g}
                      meId={grupo.meId}
                      nombres={nombres}
                      autor={nombreAutor(g.autor)}
                      onClick={async () => {
                        if (!puedoEditarGasto(grupo, g)) return avisar(`Solo ${nombreAutor(g.autor) ?? 'quien lo añadió'} puede cambiar este gasto`)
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
        )}


      </div>

      {vista === 'saldos' && <div className="lg:hidden">{panelSaldos}</div>}

      {/* Acciones del grupo */}
      <div className={`grid gap-2 pt-2 ${usuario && editable ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {usuario && editable && (
          <Boton variante="secundario" className="text-[14px] flex-col !gap-1 py-3 min-h-16 !px-2" onClick={invitar}>
            <Link2 size={19} /> Invitar
          </Boton>
        )}
        <Boton variante="secundario" className="text-[14px] flex-col !gap-1 py-3 min-h-16 !px-2" onClick={exportar}>
          <Download size={19} /> Exportar
        </Boton>
        {editable ? (
          <>
            <Boton
              variante="secundario"
              className="text-[14px] flex-col !gap-1 py-3 min-h-16 !px-2"
              onClick={async () => {
                await actualizarGrupo(grupo.id, { archived: !grupo.archived })
                avisar(grupo.archived ? 'Grupo recuperado' : 'Grupo archivado')
              }}
            >
              {grupo.archived ? <ArchiveRestore size={19} /> : <Archive size={19} />} {grupo.archived ? 'Recuperar' : 'Archivar'}
            </Boton>
            <Boton variante="peligro" className="text-[14px] flex-col !gap-1 py-3 min-h-16 !px-2" onClick={borrar}>
              <Trash2 size={19} /> Borrar
            </Boton>
          </>
        ) : (
          <Boton variante="peligro" className="text-[14px] flex-col !gap-1 py-3 min-h-16 !px-2 col-span-2" onClick={salirse}>
            <LogOut size={19} /> Salir del grupo
          </Boton>
        )}
      </div>


      </div>

      {/* En ordenador: resumen, gastos fijos y saldos a la derecha */}
      <aside className="hidden lg:flex flex-col gap-6 sticky top-6">
        <ResumenMes grupo={grupo} gastos={gastos} />
        <GastosFijos grupo={grupo} />
        {panelSaldos}
      </aside>
      </Hoja>

      <FormularioGrupo abierto={editar} editar={grupo} onCerrar={() => setEditar(false)} />
    </div>
  )
}

function FilaGasto({ gasto: g, meId, nombres, onClick, autor }: { gasto: GroupExpense; meId: string; nombres: Map<string, string>; onClick: () => void; autor?: string }) {
  const miParte = g.shares.find((s) => s.memberId === meId)?.amount ?? 0
  const pagueYo = g.paidBy === meId
  const efecto = (pagueYo ? g.amount : 0) - miParte // + me deben, - debo

  if (g.isSettlement) {
    return (
      <button onClick={onClick} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left active:bg-[var(--surface-2)]">
        <span className="grid place-items-center w-10 h-10 text-xl shrink-0">🤝</span>
        <span className="flex-1 min-w-0 text-[15px]" style={{ color: 'var(--muted)' }}>
          {nombres.get(g.paidBy)} {g.paidBy === meId ? 'pagaste' : 'pagó'} a {nombres.get(g.shares[0]?.memberId) === 'Tú' ? 'ti' : nombres.get(g.shares[0]?.memberId)}
        </span>
        <Importe valor={g.amount} className="font-semibold text-[15px]" />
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
        <span className="block text-[14.5px] truncate" style={{ color: 'var(--muted)' }}>
          {pagueYo ? 'Pagaste' : `Pagó ${nombres.get(g.paidBy)}`} {g.original ? enDivisa(g.original.amount, g.original.currency) : <Importe valor={g.amount} />}
          {g.hasReceipt && <Paperclip size={12} className="inline ml-1 -mt-0.5" aria-label="Con foto del ticket" />}
        </span>
        {(autor || g.fijoId) && (
          <span className="block text-[12.5px] truncate" style={{ color: 'var(--faint)' }}>
            {g.fijoId ? 'Gasto fijo' : ''}
            {g.fijoId && autor ? ' · ' : ''}
            {autor ? `Añadido por ${autor}` : ''}
          </span>
        )}
      </span>
      <span className="text-right shrink-0">
        <span className="block text-[13.5px]" style={{ color: 'var(--muted)' }}>
          {Math.abs(efecto) < 0.01 ? (miParte > 0 ? 'Tu parte' : 'No participas') : efecto > 0 ? 'Te deben' : 'Debes'}
        </span>
        {(Math.abs(efecto) >= 0.01 || miParte > 0) && <Importe valor={Math.abs(efecto) >= 0.01 ? Math.abs(efecto) : miParte} tono={efecto > 0.009 ? 'in' : efecto < -0.009 ? 'out' : undefined} className="font-bold" />}
      </span>
    </button>
  )
}
