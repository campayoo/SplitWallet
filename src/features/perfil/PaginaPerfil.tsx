/**
 * PaginaPerfil — tu perfil y tu cuenta.
 * - Tarjeta con avatar, nombre, correo y antigüedad
 * - Resumen de tu actividad en la app
 * - Sin sesión: entrar, crear cuenta, Google y recuperar contraseña
 * - Con sesión: cambiar nombre y contraseña, cerrar sesión
 */
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { LogOut, KeyRound, Settings, ChevronRight, Mail, ShieldCheck, Smartphone, Cloud } from 'lucide-react'
import { db } from '../../db'
import { CabeceraPagina } from '../../components/layout/AppLayout'
import { Boton, Segmentado, colorDe } from '../../components/ui'
import { avisar, confirmar } from '../../components/ui/feedback'
import { guardarAjustes, useAjustes } from '../../lib/ajustes'
import { dinero } from '../../lib/dinero'
import { cuentaDisponible, entrar, entrarConGoogle, registrar, recuperar, salir, cambiarContrasena, cambiarNombre, useUsuario } from '../../lib/cuenta'

type Modo = 'entrar' | 'crear'

export function PaginaPerfil() {
  const navigate = useNavigate()
  const usuario = useUsuario()
  const { nombre } = useAjustes()
  const movimientos = useLiveQuery(() => db.transactions.toArray(), []) ?? []
  const nGrupos = useLiveQuery(() => db.groups.count(), []) ?? 0
  const nHuchas = useLiveQuery(() => db.goals.count(), []) ?? 0
  const anio = String(new Date().getFullYear())
  const gastadoAnio = useMemo(() => movimientos.filter((t) => t.type === 'gasto' && t.date.startsWith(anio)).reduce((s, t) => s + t.amount, 0), [movimientos, anio])
  const primero = useMemo(() => movimientos.reduce<string | null>((m, t) => (!m || t.date < m ? t.date : m), null), [movimientos])

  const nombreVisible = usuario?.nombre || nombre || 'Tu perfil'
  const desde = usuario?.creado ?? (primero ? `${primero}T00:00:00` : null)

  return (
    <div className="space-y-6">
      <CabeceraPagina titulo="Perfil" />

      {/* Tarjeta de perfil */}
      <section className="hero claro p-5 anim-hero">
        <div className="flex items-center gap-4">
          <span className="grid place-items-center w-[72px] h-[72px] rounded-[24px] text-white text-[28px] font-extrabold shrink-0" style={{ background: colorDe(nombreVisible) }} aria-hidden>
            {iniciales(nombreVisible)}
          </span>
          <div className="min-w-0">
            <p className="text-[22px] font-extrabold leading-tight truncate">{nombreVisible}</p>
            <p className="text-[15px] truncate" style={{ color: 'var(--muted)' }}>
              {usuario ? usuario.email : 'Sin cuenta · tus datos están en este dispositivo'}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <Chip icono={usuario ? <ShieldCheck size={14} /> : <Smartphone size={14} />} tono={usuario ? 'in' : 'neutro'}>
                {usuario ? (usuario.proveedor === 'google' ? 'Sesión con Google' : 'Sesión iniciada') : 'Modo local'}
              </Chip>
              {desde && <Chip>Desde {new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(new Date(desde))}</Chip>}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 mt-5">
          <Dato valor={String(movimientos.length)} texto="movimientos" />
          <Dato valor={String(nGrupos)} texto={nGrupos === 1 ? 'grupo' : 'grupos'} />
          <Dato valor={dinero(gastadoAnio, { decimales: 0 })} texto={`gastado en ${anio}`} />
        </div>
        {nHuchas > 0 && (
          <p className="text-[14.5px] mt-3" style={{ color: 'var(--muted)' }}>
            Y {nHuchas} {nHuchas === 1 ? 'hucha' : 'huchas'} en marcha.
          </p>
        )}
      </section>

      {usuario ? <CuentaIniciada nombreActual={usuario.nombre} proveedor={usuario.proveedor} /> : <Acceso />}

      <section className="card overflow-hidden">
        <button onClick={() => navigate('/ajustes')} className="w-full flex items-center gap-3 px-4 min-h-14 text-left active:bg-[var(--surface-2)]">
          <Settings size={20} style={{ color: 'var(--muted)' }} />
          <span className="flex-1 font-semibold">Ajustes de la app</span>
          <ChevronRight size={18} style={{ color: 'var(--faint)' }} />
        </button>
      </section>
    </div>
  )
}

function CuentaIniciada({ nombreActual, proveedor }: { nombreActual: string; proveedor: string }) {
  const [nuevoNombre, setNuevoNombre] = useState(nombreActual)
  const [contrasena, setContrasena] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const guardarNombre = async () => {
    const n = nuevoNombre.trim()
    if (!n) return
    setOcupado(true)
    try {
      await cambiarNombre(n)
      guardarAjustes({ nombre: n })
      avisar('Nombre guardado')
    } catch (e) {
      avisar((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  const guardarContrasena = async () => {
    if (contrasena.length < 6) return avisar('La contraseña debe tener al menos 6 caracteres')
    setOcupado(true)
    try {
      await cambiarContrasena(contrasena)
      setContrasena('')
      avisar('Contraseña cambiada')
    } catch (e) {
      avisar((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  const cerrar = async () => {
    if (!(await confirmar({ titulo: 'Cerrar sesión', texto: 'Tus datos seguirán en este dispositivo.', confirmar: 'Cerrar sesión' }))) return
    await salir()
    avisar('Has cerrado sesión')
  }
  return (
    <section className="space-y-3">
      <h2 className="text-[17px] font-extrabold px-1">Tu cuenta</h2>
      <div className="card p-4 space-y-4">
        <Entrada etiqueta="Nombre" valor={nuevoNombre} onCambio={setNuevoNombre} autocompletar="name" />
        <Boton variante="secundario" bloque disabled={ocupado || nuevoNombre.trim() === nombreActual} onClick={guardarNombre}>
          Guardar nombre
        </Boton>
        {proveedor === 'email' && (
          <>
            <Entrada etiqueta="Nueva contraseña" valor={contrasena} onCambio={setContrasena} tipo="password" autocompletar="new-password" />
            <Boton variante="secundario" bloque disabled={ocupado || !contrasena} onClick={guardarContrasena}>
              <KeyRound size={18} /> Cambiar contraseña
            </Boton>
          </>
        )}
      </div>
      <div className="card p-4 flex items-start gap-3">
        <Cloud size={20} className="shrink-0 mt-0.5" style={{ color: 'var(--muted)' }} />
        <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
          Tus movimientos y grupos siguen guardados en este dispositivo. Para pasarlos a otro, usa <b>Exportar copia</b> en Ajustes.
        </p>
      </div>
      <Boton variante="peligro" bloque onClick={cerrar}>
        <LogOut size={18} /> Cerrar sesión
      </Boton>
    </section>
  )
}


function Acceso() {
  const [modo, setModo] = useState<Modo>('entrar')
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  useEffect(() => {
    const limpiar = () => setError('')
    document.addEventListener('sw-escribe', limpiar)
    return () => document.removeEventListener('sw-escribe', limpiar)
  }, [])

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setError('Escribe un correo válido.')
    if (contrasena.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.')
    if (modo === 'crear' && !nombre.trim()) return setError('Escribe tu nombre.')
    setOcupado(true)
    try {
      if (modo === 'entrar') {
        await entrar(email.trim(), contrasena)
        avisar('¡Hola de nuevo!')
      } else {
        const dentro = await registrar(nombre.trim(), email.trim(), contrasena)
        guardarAjustes({ nombre: nombre.trim() })
        if (dentro) avisar('Cuenta creada')
        else setInfo('Te hemos enviado un correo. Abre el enlace para confirmar tu cuenta y vuelve a entrar.')
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  const olvide = async () => {
    setError('')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setError('Escribe tu correo arriba y vuelve a pulsar.')
    try {
      await recuperar(email.trim())
      setInfo('Si hay una cuenta con ese correo, te llegará un enlace para crear una contraseña nueva.')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <section className="space-y-3">
      <h2 className="text-[17px] font-extrabold px-1">{modo === 'entrar' ? 'Inicia sesión' : 'Crea tu cuenta'}</h2>
      <form onSubmit={enviar} className="card p-4 space-y-4" noValidate>
        {!cuentaDisponible && (
          <p className="text-[14.5px] rounded-xl p-3" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>
            El inicio de sesión se activará en cuanto se conecte el servidor de cuentas. Mientras tanto, la app funciona igual en modo local.
          </p>
        )}
        <Segmentado<Modo>
          etiqueta="Acceso"
          valor={modo}
          onCambiar={(m) => {
            setModo(m)
            setError('')
            setInfo('')
          }}
          opciones={[
            { valor: 'entrar', texto: 'Entrar' },
            { valor: 'crear', texto: 'Crear cuenta' },
          ]}
        />
        {modo === 'crear' && <Entrada etiqueta="Nombre" valor={nombre} onCambio={setNombre} autocompletar="name" />}
        <Entrada etiqueta="Correo" valor={email} onCambio={setEmail} tipo="email" autocompletar="email" />
        <Entrada etiqueta="Contraseña" valor={contrasena} onCambio={setContrasena} tipo="password" autocompletar={modo === 'entrar' ? 'current-password' : 'new-password'} />
        {error && (
          <p role="alert" className="text-[14.5px] font-semibold" style={{ color: 'var(--out)' }}>
            {error}
          </p>
        )}
        {info && (
          <p role="status" className="text-[14.5px] font-semibold" style={{ color: 'var(--in)' }}>
            {info}
          </p>
        )}
        <Boton type="submit" bloque disabled={ocupado || !cuentaDisponible}>
          <Mail size={18} /> {modo === 'entrar' ? 'Entrar con correo' : 'Crear cuenta'}
        </Boton>
        <Boton type="button" variante="secundario" bloque disabled={!cuentaDisponible} onClick={entrarConGoogle}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
            <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8Z" />
            <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23Z" />
            <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8Z" />
            <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4Z" />
          </svg>
          Continuar con Google
        </Boton>
        {modo === 'entrar' && (
          <button type="button" onClick={olvide} disabled={!cuentaDisponible} className="block mx-auto text-[15px] font-semibold disabled:opacity-45" style={{ color: 'var(--in)' }}>
            He olvidado mi contraseña
          </button>
        )}
      </form>
      <p className="text-[14px] px-1" style={{ color: 'var(--faint)' }}>
        Sin cuenta puedes usar la app igual: todo se guarda en este dispositivo.
      </p>
    </section>
  )
}

function Entrada({ etiqueta, valor, onCambio, tipo = 'text', autocompletar }: { etiqueta: string; valor: string; onCambio: (v: string) => void; tipo?: string; autocompletar?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-[15px] font-semibold" style={{ color: 'var(--muted)' }}>
        {etiqueta}
      </span>
      <input
        type={tipo}
        value={valor}
        autoComplete={autocompletar}
        onChange={(e) => onCambio(e.target.value)}
        onInput={() => document.dispatchEvent(new Event('sw-escribe'))}
        className="w-full min-h-12 px-4 rounded-2xl outline-none text-[16px] border transition focus:border-[var(--in)]"
        style={{ background: 'var(--surface-2)', borderColor: 'transparent', color: 'var(--text)' }}
      />
    </label>
  )
}

function Chip({ children, icono, tono = 'neutro' }: { children: ReactNode; icono?: ReactNode; tono?: 'in' | 'neutro' }) {
  return (
    <span
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13.5px] font-bold"
      style={tono === 'in' ? { background: 'color-mix(in srgb, var(--in) 14%, transparent)', color: 'var(--in)' } : { background: 'var(--surface-2)', color: 'var(--muted)' }}
    >
      {icono}
      {children}
    </span>
  )
}

function Dato({ valor, texto }: { valor: string; texto: string }) {
  return (
    <div className="rounded-2xl p-3" style={{ background: 'var(--surface-2)' }}>
      <p className="num text-[20px] font-extrabold tracking-tight truncate">{valor}</p>
      <p className="text-[13.5px] font-semibold leading-tight" style={{ color: 'var(--muted)' }}>
        {texto}
      </p>
    </div>
  )
}

function iniciales(n: string): string {
  return (
    n
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || '?'
  )
}
