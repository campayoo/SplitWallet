/**
 * PaginaGrupos — lista de grupos con mi saldo en cada uno.
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Users, Archive } from 'lucide-react'
import { db } from '../../db'
import { Hero, Hoja, CifraGrande, PastillaHero, degradadoGrupo } from '../../components/ui/Hero'
import { useContador, useTituloCompacto } from '../../lib/efectos'
import { Boton, Importe, Vacio, Avatar, TituloSeccion } from '../../components/ui'
import { useFotos } from '../../lib/perfil'
import { redondear } from '../../lib/dinero'
import { calcularSaldos, totalGastado } from './services/groupService'
import { FormularioGrupo } from './components/FormularioGrupo'

export function PaginaGrupos() {
  const foto = useFotos()
  const refTitulo = useTituloCompacto('Grupos')
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [crear, setCrear] = useState(false)
  const [verArchivados, setVerArchivados] = useState(false)
  const grupos = useLiveQuery(() => db.groups.reverse().sortBy('createdAt'), [])
  const gastos = useLiveQuery(() => db.groupExpenses.toArray(), []) ?? []

  // /grupos?nuevo=1 abre directamente el formulario (desde el botón +)
  useEffect(() => {
    if (params.get('nuevo')) {
      setCrear(true)
      setParams({}, { replace: true })
    }
  }, [params, setParams])

  const filas = useMemo(
    () =>
      (grupos ?? []).map((g) => {
        const propios = gastos.filter((e) => e.groupId === g.id)
        return { g, saldo: calcularSaldos(g.members, propios).get(g.meId) ?? 0, total: totalGastado(propios), n: propios.length }
      }),
    [grupos, gastos],
  )
  const activos = filas.filter((f) => !f.g.archived)
  const archivados = filas.filter((f) => f.g.archived)
  const neto = redondear(activos.reduce((s, f) => s + f.saldo, 0))
  const cifra = useContador(Math.abs(neto))

  return (
    <div>
      <Hero luces={['#2EE6A6', '#0EA5E9', '#7C5CFF']}>
        <div className="flex items-center justify-between gap-3 px-4 md:px-6">
          <h1 ref={refTitulo} className="text-[26px] font-extrabold tracking-tight">Grupos</h1>
          <PastillaHero onClick={() => setCrear(true)}>
            <Plus size={16} /> Nuevo grupo
          </PastillaHero>
        </div>
        <div className="text-center mt-7 px-4">
          <p className="text-[15px] font-semibold text-[color:var(--h-muted)]">{activos.length === 0 ? 'Viajes, piso, cenas…' : Math.abs(neto) < 0.01 ? 'Estás en paz con todos' : neto > 0 ? 'En total te deben' : 'En total debes'}</p>
          <div className="mt-2 mb-3.5">
            <CifraGrande valor={cifra} tam={50} style={{ color: neto < -0.009 ? 'var(--h-out)' : 'var(--h-fg)' }} />
          </div>
          <PastillaHero>
            {activos.length} {activos.length === 1 ? 'grupo activo' : 'grupos activos'}
          </PastillaHero>
        </div>
      </Hero>

      <Hoja>
      {grupos && activos.length === 0 && (
        <Vacio
          icono={<Users size={26} />}
          titulo="Divide gastos sin líos"
          texto="Crea un grupo, apunta quién paga cada cosa y SplitWallet calcula quién debe a quién con el mínimo de Bizums."
          accion={<Boton onClick={() => setCrear(true)}>Crear mi primer grupo</Boton>}
        />
      )}

      {activos.length > 0 && (
        <>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {activos.map(({ g, saldo, total, n }) => (
              <button key={g.id} onClick={() => navigate(`/grupos/${g.id}`)} className="card overflow-hidden text-left transition active:scale-[.99]">
                <span className="relative block h-3" style={{ background: degradadoGrupo(g.color) }} aria-hidden />
                <div className="p-4 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="grid place-items-center w-12 h-12 rounded-full text-2xl shrink-0 text-white" style={{ background: degradadoGrupo(g.color) }}>
                    {g.emoji}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold text-[17px] truncate">{g.name}</span>
                    <span className="block text-[14.5px]" style={{ color: 'var(--muted)' }}>
                      {n} {n === 1 ? 'gasto' : 'gastos'}, <Importe valor={total} /> en total
                    </span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex -space-x-2">
                    {g.members.slice(0, 5).map((m) => (
                      <Avatar key={m.id} nombre={m.name} foto={foto(m, g.meId)} tam={30} borde="var(--surface)" />
                    ))}
                    {g.members.length > 5 && (
                      <span className="grid place-items-center w-[30px] h-[30px] rounded-full text-[13.5px] font-bold" style={{ background: 'var(--surface-2)', boxShadow: '0 0 0 2px var(--surface)' }}>
                        +{g.members.length - 5}
                      </span>
                    )}
                  </div>
                  <span className="text-right">
                    <span className="block text-[13.5px]" style={{ color: 'var(--muted)' }}>
                      {Math.abs(saldo) < 0.01 ? 'En paz' : saldo > 0 ? 'Te deben' : 'Debes'}
                    </span>
                    {Math.abs(saldo) >= 0.01 && <Importe valor={Math.abs(saldo)} tono={saldo > 0 ? 'in' : 'out'} className="font-extrabold text-lg" />}
                  </span>
                </div>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {archivados.length > 0 && (
        <section>
          <TituloSeccion
            accion={
              <button onClick={() => setVerArchivados(!verArchivados)} className="text-[15px] font-semibold min-h-9" style={{ color: 'var(--in)' }}>
                {verArchivados ? 'Ocultar' : `Mostrar (${archivados.length})`}
              </button>
            }
          >
            Archivados
          </TituloSeccion>
          {verArchivados && (
            <div className="card p-1.5">
              {archivados.map(({ g }) => (
                <button key={g.id} onClick={() => navigate(`/grupos/${g.id}`)} className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-left" style={{ opacity: 0.7 }}>
                  <span className="text-xl">{g.emoji}</span>
                  <span className="flex-1 font-semibold truncate">{g.name}</span>
                  <Archive size={16} style={{ color: 'var(--faint)' }} />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      </Hoja>

      <FormularioGrupo abierto={crear} onCerrar={() => setCrear(false)} onCreado={(g) => navigate(`/grupos/${g.id}`)} />
    </div>
  )
}
