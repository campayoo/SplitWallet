/**
 * Hojas que se pueden abrir desde cualquier pantalla (botón + central).
 */
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, ArrowDownLeft, Users, ChevronRight } from 'lucide-react'
import { Sheet } from '../ui'
import { abrirHoja, cerrarHoja, useHoja } from '../../lib/acciones'
import { FormularioMovimiento } from '../../features/personal/components/FormularioMovimiento'
import { FormularioGastoGrupo } from '../../features/groups/components/FormularioGastoGrupo'

export function HojasGlobales() {
  const hoja = useHoja()
  const navigate = useNavigate()

  return (
    <>
      <Sheet abierto={hoja?.tipo === 'menu'} onCerrar={cerrarHoja} titulo="Añadir">
        <div className="space-y-2 pb-2">
          <OpcionMenu
            icono={<ArrowUpRight size={22} />}
            color="var(--out)"
            titulo="Gasto"
            texto="Algo que has pagado tú"
            onClick={() => abrirHoja({ tipo: 'movimiento', movimiento: 'gasto' })}
          />
          <OpcionMenu
            icono={<ArrowDownLeft size={22} />}
            color="var(--in)"
            titulo="Ingreso"
            texto="Nómina, Bizum, una venta…"
            onClick={() => abrirHoja({ tipo: 'movimiento', movimiento: 'ingreso' })}
          />
          <OpcionMenu
            icono={<Users size={22} />}
            color="#6366F1"
            titulo="Gasto compartido"
            texto="Se reparte entre los de un grupo"
            onClick={() => abrirHoja({ tipo: 'gastoGrupo' })}
          />
        </div>
      </Sheet>

      <FormularioMovimiento
        abierto={hoja?.tipo === 'movimiento'}
        tipoInicial={hoja?.tipo === 'movimiento' ? hoja.movimiento : 'gasto'}
        editar={hoja?.tipo === 'movimiento' ? hoja.editar : undefined}
        fechaInicial={hoja?.tipo === 'movimiento' ? hoja.fecha : undefined}
        onCerrar={cerrarHoja}
      />

      <FormularioGastoGrupo
        abierto={hoja?.tipo === 'gastoGrupo'}
        grupoInicial={hoja?.tipo === 'gastoGrupo' ? hoja.grupoId : undefined}
        editar={hoja?.tipo === 'gastoGrupo' ? hoja.editar : undefined}
        onCerrar={cerrarHoja}
        onSinGrupos={() => {
          cerrarHoja()
          navigate('/grupos?nuevo=1')
        }}
      />
    </>
  )
}

function OpcionMenu({ icono, color, titulo, texto, onClick }: { icono: React.ReactNode; color: string; titulo: string; texto: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="card w-full flex items-center gap-3.5 p-3.5 text-left transition active:scale-[.99]">
      <span className="grid place-items-center w-12 h-12 rounded-2xl shrink-0" style={{ background: 'var(--surface-2)', color }}>
        {icono}
      </span>
      <span className="flex-1">
        <span className="block font-bold text-[16px]">{titulo}</span>
        <span className="block text-[15px]" style={{ color: 'var(--muted)' }}>
          {texto}
        </span>
      </span>
      <ChevronRight size={20} style={{ color: 'var(--faint)' }} />
    </button>
  )
}
