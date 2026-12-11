/**
 * PaginaInvitacion — se abre desde un enlace o un QR:
 *  /amigo/CODIGO   → «Lucía te invita a ser su amiga»
 *  /unirse/CODIGO  → «Te han invitado al grupo Piso Benimaclet»
 * Si no tienes sesión, primero entras y luego vuelves aquí solo.
 */
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Users } from 'lucide-react'
import { Avatar, Boton, Vacio } from '../../components/ui'
import { avisar } from '../../components/ui/feedback'
import { useUsuario, cuentaDisponible } from '../../lib/cuenta'
import { aceptarInvitacion, verInvitacion } from '../../lib/amigos'
import { rpc } from '../../lib/nube'
import { sincronizar } from '../../lib/sync'
import type { PerfilPublico } from '../../lib/perfil'

export function PaginaInvitacion({ tipo }: { tipo: 'amigo' | 'grupo' }) {
  const { codigo = '' } = useParams()
  const navigate = useNavigate()
  const usuario = useUsuario()
  const [persona, setPersona] = useState<PerfilPublico | null | undefined>()
  const [grupo, setGrupo] = useState<{ id: string; nombre: string; emoji: string; miembros: number } | null | undefined>()
  const [ocupado, setOcupado] = useState(false)

  // Sin sesión: se recuerda adónde volver después de entrar
  useEffect(() => {
    if (!usuario) {
      sessionStorage.setItem('sw-volver', location.pathname)
      return
    }
    sessionStorage.removeItem('sw-volver')
    if (tipo === 'amigo') verInvitacion(codigo).then(setPersona).catch(() => setPersona(null))
    else
      rpc<{ id: string; nombre: string; emoji: string; miembros: number }[]>('grupo_por_codigo', { c: codigo })
        .then((r) => setGrupo(r?.[0] ?? null))
        .catch(() => setGrupo(null))
  }, [usuario, codigo, tipo])

  if (!cuentaDisponible) return <div className="pt-12"><Vacio icono={<Users size={26} />} titulo="Invitación no disponible" texto="Esta versión de la app no tiene cuentas activadas." /></div>

  if (!usuario) {
    return (
      <div className="pt-12">
        <Vacio
          icono={<Users size={26} />}
          titulo={tipo === 'amigo' ? 'Te han invitado a SplitWallet' : 'Te han invitado a un grupo'}
          texto="Entra o crea tu cuenta en un momento y volverás aquí para aceptar."
          accion={<Boton onClick={() => navigate('/perfil')}>Entrar o crear cuenta</Boton>}
        />
      </div>
    )
  }

  const aceptar = async () => {
    setOcupado(true)
    try {
      if (tipo === 'amigo') {
        await aceptarInvitacion(codigo)
        avisar(`Ahora eres amigo de ${persona?.nombre || persona?.usuario}`)
        navigate('/perfil/amigos', { replace: true })
      } else {
        const id = await rpc<string | null>('unirse_grupo', { c: codigo })
        if (!id) throw new Error('Este enlace ya no funciona')
        await sincronizar()
        avisar('Te has unido al grupo')
        navigate(`/grupos/${id}`, { replace: true })
      }
    } catch (e) {
      avisar((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const cargando = tipo === 'amigo' ? persona === undefined : grupo === undefined
  const invalido = tipo === 'amigo' ? persona === null || persona?.id === usuario.id : grupo === null

  if (cargando) return <p className="pt-16 text-center" style={{ color: 'var(--faint)' }}>Cargando invitación…</p>
  if (invalido)
    return (
      <div className="pt-12">
        <Vacio icono={<Users size={26} />} titulo={persona?.id === usuario.id ? 'Es tu propio enlace' : 'Enlace no válido'} texto={persona?.id === usuario.id ? 'Pásaselo a tus amigos para que te agreguen.' : 'Puede que haya caducado. Pide uno nuevo.'} accion={<Boton onClick={() => navigate('/')}>Ir al inicio</Boton>} />
      </div>
    )

  return (
    <div className="pt-10">
      <section className="card p-6 text-center anim-hero">
        {tipo === 'amigo' && persona ? (
          <>
            <Avatar nombre={persona.nombre || persona.usuario} foto={persona.foto_url} tam={88} />
            <p className="text-[22px] font-extrabold mt-3 leading-tight">{persona.nombre || persona.usuario}</p>
            <p className="text-[15px]" style={{ color: 'var(--faint)' }}>
              @{persona.usuario}
            </p>
            <p className="text-[15.5px] mt-4" style={{ color: 'var(--muted)' }}>
              Te invita a ser su amigo en SplitWallet para compartir gastos.
            </p>
          </>
        ) : grupo ? (
          <>
            <span className="inline-grid place-items-center w-20 h-20 rounded-3xl text-5xl" style={{ background: 'var(--surface-2)' }}>
              {grupo.emoji}
            </span>
            <p className="text-[22px] font-extrabold mt-3 leading-tight">{grupo.nombre}</p>
            <p className="text-[15px]" style={{ color: 'var(--faint)' }}>
              {grupo.miembros} {grupo.miembros === 1 ? 'persona' : 'personas'}
            </p>
            <p className="text-[15.5px] mt-4" style={{ color: 'var(--muted)' }}>
              Únete para ver los gastos del grupo y apuntar los tuyos.
            </p>
          </>
        ) : null}
        <div className="flex gap-2 mt-6">
          <Boton variante="secundario" bloque onClick={() => navigate('/')}>
            Ahora no
          </Boton>
          <Boton bloque onClick={aceptar} disabled={ocupado}>
            {tipo === 'amigo' ? 'Aceptar' : 'Unirme'}
          </Boton>
        </div>
      </section>
    </div>
  )
}
