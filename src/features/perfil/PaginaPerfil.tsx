/**
 * PaginaPerfil — tu perfil y tu cuenta.
 * - Portada de color, foto (con editor), nombre, @usuario, frase y datos de actividad
 * - Con cuenta: amigos, tu QR, sincronización, Bizum/IBAN para que te paguen, privacidad
 * - Sin cuenta: entrar o crear cuenta (correo o Google)
 */
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { LogOut, Trash2, KeyRound, Settings, ChevronRight, Mail, ShieldCheck, Smartphone, Cloud, Camera, Users, QrCode, Wallet, Lock, RefreshCw, AlertCircle } from 'lucide-react'
import { db } from '../../db'
import { CabeceraPagina } from '../../components/layout/AppLayout'
import { Avatar, Boton, Segmentado, Sheet } from '../../components/ui'
import { avisar, confirmar } from '../../components/ui/feedback'
import { guardarAjustes } from '../../lib/ajustes'
import { dinero } from '../../lib/dinero'
import { claveMes } from '../../lib/fechas'
import { tomarErrorAcceso, cuentaDisponible, entrar, entrarConGoogle, registrar, recuperar, salir, cambiarContrasena, useUsuario } from '../../lib/cuenta'
import { PORTADAS, guardarPerfil, usePerfil, usePerfilesConocidos } from '../../lib/perfil'
import { useAmigos, codigoBonito } from '../../lib/amigos'
import { haceCuanto, sincronizar, useSync } from '../../lib/sync'
import { borrarCuenta } from '../../lib/borrarCuenta'
import { EditorFoto } from './EditorFoto'

type Modo = 'entrar' | 'crear'

export function PaginaPerfil() {
  const navigate = useNavigate()
  const usuario = useUsuario()
  const perfil = usePerfil()
  const sync = useSync()
  const { lista } = useAmigos()
  const conocidos = usePerfilesConocidos()
  const [editorFoto, setEditorFoto] = useState(false)
  const [editar, setEditar] = useState(false)
  const mes = claveMes(new Date())
  const gastadoMes = useLiveQuery(async () => (await db.transactions.where('date').startsWith(mes).toArray()).filter((t) => t.type === 'gasto').reduce((s, t) => s + t.amount, 0), [mes]) ?? 0
  const nGrupos = useLiveQuery(() => db.groups.filter((g) => !g.archived).count(), []) ?? 0
  const amigos = lista.filter((r) => r.tipo === 'amigo')
  const recibidas = lista.filter((r) => r.tipo === 'recibida').length

  const nombreVisible = perfil.nombre || usuario?.nombre || 'Tu perfil'

  return (
    <div className="space-y-5">
      <CabeceraPagina titulo="Perfil" />

      <div className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-6 lg:items-start">
      {/* Tarjeta de perfil */}
      <section className="card overflow-hidden anim-hero lg:sticky lg:top-6">
        <div className="h-[104px] relative" style={{ background: PORTADAS[perfil.portada] ?? PORTADAS.violeta }} aria-hidden>
          <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 85% 15%, rgba(255,255,255,.35), transparent 45%)' }} />
        </div>
        <div className="px-4 pb-4">
          <div className="flex items-end justify-between -mt-12">
            <button onClick={() => setEditorFoto(true)} className="relative rounded-full p-[3px] transition active:scale-95" style={{ background: 'conic-gradient(#2ee6a6,#7aa7ff,#ec4899,#2ee6a6)' }} aria-label="Cambiar foto de perfil">
              <span className="block rounded-full p-[3px]" style={{ background: 'var(--surface)' }}>
                <Avatar nombre={nombreVisible} foto={perfil.foto} tam={88} />
              </span>
              <span className="absolute right-0.5 bottom-0.5 grid place-items-center w-8 h-8 rounded-full" style={{ background: 'var(--accent-bg)', color: 'var(--accent-fg)', boxShadow: '0 0 0 3px var(--surface)' }}>
                <Camera size={15} />
              </span>
            </button>
            <Boton variante="secundario" className="!min-h-10 px-4" onClick={() => setEditar(true)}>
              Editar perfil
            </Boton>
          </div>
          <p className="text-[24px] font-extrabold tracking-tight leading-tight mt-3 truncate">{nombreVisible}</p>
          <p className="text-[15px] truncate" style={{ color: 'var(--faint)' }}>
            {usuario ? (perfil.usuario ? `@${perfil.usuario}` : usuario.email) : 'Sin cuenta · todo en este dispositivo'}
          </p>
          {perfil.bio && (
            <p className="text-[15px] mt-2" style={{ color: 'var(--muted)' }}>
              {perfil.bio}
            </p>
          )}
          <div className="flex flex-wrap gap-1.5 mt-3">
            {usuario ? (
              <>
                <Chip icono={sync.fase === 'error' ? <AlertCircle size={14} /> : <ShieldCheck size={14} />} tono={sync.fase === 'error' ? 'out' : 'in'}>
                  {sync.fase === 'sincronizando' ? 'Sincronizando…' : sync.fase === 'error' ? 'Sin sincronizar' : 'Sincronizado'}
                </Chip>
                {usuario.proveedor === 'google' && <Chip>Google</Chip>}
              </>
            ) : (
              <Chip icono={<Smartphone size={14} />}>Modo local</Chip>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 mt-4">
            <Dato valor={usuario ? String(amigos.length) : '–'} texto={amigos.length === 1 ? 'amigo' : 'amigos'} />
            <Dato valor={String(nGrupos)} texto={nGrupos === 1 ? 'grupo' : 'grupos'} />
            <Dato valor={dinero(gastadoMes, { decimales: 0 })} texto="este mes" />
          </div>
        </div>
      </section>

      <div className="space-y-5 min-w-0">
      {usuario ? (
        <>
          <section className="card overflow-hidden divide-y" style={{ borderColor: 'var(--line)' }}>
            <Fila icono={<Users size={19} />} texto="Amigos" onClick={() => navigate('/perfil/amigos')}>
              <span className="flex -space-x-2">
                {amigos.slice(0, 3).map((a) => (
                  <Avatar key={a.persona} nombre={conocidos[a.persona]?.nombre || '?'} foto={conocidos[a.persona]?.foto_url} tam={26} borde="var(--surface)" />
                ))}
              </span>
              {recibidas > 0 && <span className="min-w-5 h-5 px-1.5 grid place-items-center rounded-full text-[12px] font-bold text-white" style={{ background: 'var(--out)' }}>{recibidas}</span>}
            </Fila>
            <Fila icono={<QrCode size={19} />} texto="Mi código QR" onClick={() => navigate('/perfil/amigos')}>
              <span className="text-[14.5px] font-semibold tracking-wider" style={{ color: 'var(--faint)' }}>
                {codigoBonito(perfil.codigo)}
              </span>
            </Fila>
            <Fila icono={<Wallet size={19} />} texto="Para que te paguen" onClick={() => setEditar(true)}>
              <span className="text-[14.5px] truncate max-w-[140px]" style={{ color: 'var(--faint)' }}>
                {perfil.bizum ? `Bizum ${perfil.bizum}` : perfil.iban ? 'IBAN' : 'Añadir Bizum'}
              </span>
            </Fila>
            <Fila icono={<RefreshCw size={19} className={sync.fase === 'sincronizando' ? 'animate-spin' : ''} />} texto="Sincronización" onClick={() => void sincronizar()}>
              <span className="text-[14.5px]" style={{ color: sync.fase === 'error' ? 'var(--out)' : 'var(--faint)' }}>
                {sync.fase === 'error' ? 'Reintentar' : sync.ultima ? haceCuanto(sync.ultima) : '…'}
              </span>
            </Fila>
            <label className="flex items-center gap-3 px-4 min-h-14 cursor-pointer">
              <span style={{ color: 'var(--muted)' }}>
                <Lock size={19} />
              </span>
              <span className="flex-1">
                <span className="block font-semibold">Encontrarme por correo</span>
                <span className="block text-[13.5px]" style={{ color: 'var(--faint)' }}>
                  Si lo quitas, solo por @usuario, código o QR
                </span>
              </span>
              <input type="checkbox" className="w-5 h-5 accent-[var(--in)]" checked={perfil.buscableCorreo} onChange={(e) => guardarPerfil({ buscableCorreo: e.target.checked }).catch((err) => avisar(err.message))} />
            </label>
          </section>
          <p className="text-[14px] px-1 flex gap-2" style={{ color: 'var(--faint)' }}>
            <Cloud size={16} className="shrink-0 mt-0.5" /> Tus movimientos, huchas, presupuestos y grupos se guardan en tu cuenta y se ven igual en todos tus dispositivos. Las fotos de tickets se quedan en el móvil.
          </p>
          <CuentaIniciada proveedor={usuario.proveedor} email={usuario.email} />
        </>
      ) : (
        <Acceso />
      )}

      <section className="card overflow-hidden">
        <Fila icono={<Settings size={19} />} texto="Ajustes de la app" onClick={() => navigate('/ajustes')} />
      </section>
      </div>
      </div>

      <EditorFoto abierto={editorFoto} onCerrar={() => setEditorFoto(false)} hayFoto={!!perfil.foto} fotoGoogle={usuario?.foto} onGuardar={async (f) => {
        await guardarPerfil({ foto: f })
        avisar(f ? 'Foto guardada' : 'Foto quitada')
      }} />
      <EditarPerfil abierto={editar} onCerrar={() => setEditar(false)} conCuenta={!!usuario} />
    </div>
  )
}

function Fila({ icono, texto, onClick, children }: { icono: ReactNode; texto: string; onClick: () => void; children?: ReactNode }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-4 min-h-14 text-left active:bg-[var(--surface-2)]" style={{ borderColor: 'var(--line)' }}>
      <span style={{ color: 'var(--muted)' }}>{icono}</span>
      <span className="flex-1 font-semibold">{texto}</span>
      {children}
      <ChevronRight size={18} style={{ color: 'var(--faint)' }} />
    </button>
  )
}

function EditarPerfil({ abierto, onCerrar, conCuenta }: { abierto: boolean; onCerrar: () => void; conCuenta: boolean }) {
  const perfil = usePerfil()
  const [nombre, setNombre] = useState('')
  const [usuario, setUsuario] = useState('')
  const [bio, setBio] = useState('')
  const [portada, setPortada] = useState('violeta')
  const [bizum, setBizum] = useState('')
  const [iban, setIban] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!abierto) return
    setNombre(perfil.nombre)
    setUsuario(perfil.usuario ?? '')
    setBio(perfil.bio)
    setPortada(perfil.portada)
    setBizum(perfil.bizum ?? '')
    setIban(perfil.iban ?? '')
    setError('')
  }, [abierto, perfil])

  const guardar = async () => {
    setError('')
    const u = usuario.trim().toLowerCase().replace(/^@/, '')
    if (conCuenta && !/^[a-z0-9_.]{3,20}$/.test(u)) return setError('El usuario: de 3 a 20 letras minúsculas, números, punto o _.')
    if (bizum && !/^\+?[\d\s]{9,15}$/.test(bizum.trim())) return setError('El Bizum debe ser un número de teléfono.')
    setOcupado(true)
    try {
      await guardarPerfil({
        nombre: nombre.trim(),
        ...(conCuenta && u !== perfil.usuario ? { usuario: u } : {}),
        bio: bio.trim(),
        portada,
        bizum: bizum.trim() || null,
        iban: iban.trim().toUpperCase() || null,
      })
      avisar('Perfil guardado')
      onCerrar()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Sheet
      abierto={abierto}
      onCerrar={onCerrar}
      titulo="Editar perfil"
      pie={
        <Boton bloque onClick={guardar} disabled={ocupado || !nombre.trim()}>
          {ocupado ? 'Guardando…' : 'Guardar'}
        </Boton>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="text-[15px] font-semibold mb-2" style={{ color: 'var(--muted)' }}>
            Portada
          </p>
          <div className="flex gap-2 flex-wrap">
            {Object.entries(PORTADAS).map(([k, fondo]) => (
              <button key={k} onClick={() => setPortada(k)} aria-label={`Portada ${k}`} aria-pressed={portada === k} className="w-14 h-10 rounded-xl transition" style={{ background: fondo, boxShadow: portada === k ? '0 0 0 3px var(--surface), 0 0 0 5px var(--text)' : undefined }} />
            ))}
          </div>
        </div>
        <Entrada etiqueta="Nombre" valor={nombre} onCambio={setNombre} autocompletar="name" />
        {conCuenta && (
          <label className="block space-y-1.5">
            <span className="block text-[15px] font-semibold" style={{ color: 'var(--muted)' }}>
              Usuario
            </span>
            <span className="flex items-center min-h-12 px-4 rounded-2xl" style={{ background: 'var(--surface-2)' }}>
              <span className="font-semibold" style={{ color: 'var(--faint)' }}>
                @
              </span>
              <input value={usuario} onChange={(e) => setUsuario(e.target.value.toLowerCase().replace(/[^a-z0-9_.@]/g, ''))} maxLength={21} autoCapitalize="none" autoCorrect="off" className="flex-1 bg-transparent outline-none text-[16px] ml-0.5" />
            </span>
          </label>
        )}
        <label className="block space-y-1.5">
          <span className="flex justify-between text-[15px] font-semibold" style={{ color: 'var(--muted)' }}>
            Frase <span style={{ color: 'var(--faint)' }}>{bio.length}/80</span>
          </span>
          <input value={bio} maxLength={80} onChange={(e) => setBio(e.target.value)} placeholder="Ahorrando para el viaje a Malta ✈️" className="w-full min-h-12 px-4 rounded-2xl outline-none text-[16px]" style={{ background: 'var(--surface-2)', color: 'var(--text)' }} />
        </label>
        <div className="rounded-2xl p-3.5 space-y-3" style={{ border: '1px dashed var(--line)' }}>
          <p className="text-[14px]" style={{ color: 'var(--muted)' }}>
            <b style={{ color: 'var(--text)' }}>Para que te paguen.</b> Lo verán tus amigos y la gente de tus grupos al saldar cuentas.
          </p>
          <Entrada etiqueta="Bizum (teléfono)" valor={bizum} onCambio={setBizum} tipo="tel" autocompletar="tel" />
          <Entrada etiqueta="IBAN" valor={iban} onCambio={setIban} />
        </div>
        {error && (
          <p role="alert" className="text-[14.5px] font-semibold" style={{ color: 'var(--out)' }}>
            {error}
          </p>
        )}
      </div>
    </Sheet>
  )
}

function CuentaIniciada({ proveedor, email }: { proveedor: string; email: string }) {
  const [contrasena, setContrasena] = useState('')
  const [abierta, setAbierta] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const guardarContrasena = async () => {
    if (contrasena.length < 8) return avisar('La contraseña debe tener al menos 8 caracteres')
    setOcupado(true)
    try {
      await cambiarContrasena(contrasena)
      setContrasena('')
      setAbierta(false)
      avisar('Contraseña cambiada')
    } catch (e) {
      avisar((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  const cerrar = async () => {
    if (!(await confirmar({ titulo: 'Cerrar sesión', texto: 'Tus datos personales se quedan en este dispositivo. Los grupos de tus amigos dejarán de verse hasta que vuelvas a entrar.', confirmar: 'Cerrar sesión' }))) return
    await salir()
    avisar('Has cerrado sesión')
  }
  const borrar = async () => {
    const ok = await confirmar({
      titulo: '¿Borrar tu cuenta?',
      texto:
        'Se borran para siempre tu perfil, tu foto, tus amistades y la copia en la nube de tus datos personales. Los grupos donde hay más gente pasan a otra persona y los gastos que apuntaste en ellos se quedan para que les cuadren las cuentas. Lo que tienes en este dispositivo no se toca. No se puede deshacer.',
      confirmar: 'Borrar cuenta',
      peligro: true,
    })
    if (!ok) return
    setOcupado(true)
    try {
      await borrarCuenta()
      avisar('Tu cuenta se ha borrado')
    } catch (e) {
      avisar((e as Error).message || 'No se ha podido borrar la cuenta')
    } finally {
      setOcupado(false)
    }
  }
  return (
    <section className="space-y-3">
      <h2 className="text-[17px] font-extrabold px-1">Tu cuenta</h2>
      <div className="card overflow-hidden divide-y" style={{ borderColor: 'var(--line)' }}>
        <div className="flex items-center gap-3 px-4 min-h-14">
          <Mail size={19} style={{ color: 'var(--muted)' }} />
          <span className="flex-1 min-w-0 truncate">{email}</span>
          <span className="text-[13.5px] font-semibold" style={{ color: 'var(--faint)' }}>
            {proveedor === 'google' ? 'Google' : 'Correo'}
          </span>
        </div>
        {proveedor === 'email' && (
          <div style={{ borderColor: 'var(--line)' }}>
            <Fila icono={<KeyRound size={19} />} texto="Cambiar contraseña" onClick={() => setAbierta(!abierta)} />
            {abierta && (
              <div className="px-4 pb-4 space-y-3">
                <Entrada etiqueta="Nueva contraseña" valor={contrasena} onCambio={setContrasena} tipo="password" autocompletar="new-password" />
                <Boton variante="secundario" bloque disabled={ocupado || !contrasena} onClick={guardarContrasena}>
                  Guardar contraseña
                </Boton>
              </div>
            )}
          </div>
        )}
      </div>
      <Boton variante="peligro" bloque onClick={cerrar}>
        <LogOut size={18} /> Cerrar sesión
      </Boton>
      <button type="button" onClick={borrar} disabled={ocupado} className="flex items-center justify-center gap-2 mx-auto min-h-11 px-3 text-[14.5px] font-semibold disabled:opacity-45" style={{ color: 'var(--faint)' }}>
        <Trash2 size={16} /> Borrar mi cuenta
      </button>
    </section>
  )
}

function Acceso() {
  const [modo, setModo] = useState<Modo>('entrar')
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [acepto, setAcepto] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const mirar = () => {
      const e = tomarErrorAcceso()
      if (e) setError(e)
    }
    mirar()
    window.addEventListener('sw-error-acceso', mirar)
    return () => window.removeEventListener('sw-error-acceso', mirar)
  }, [])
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
    if (modo === 'entrar' && contrasena.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.')
    if (modo === 'crear' && contrasena.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.')
    if (modo === 'crear' && !nombre.trim()) return setError('Escribe tu nombre.')
    if (modo === 'crear' && !acepto) return setError('Para crear la cuenta tienes que aceptar las condiciones y la política de privacidad.')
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
      <p className="text-[14.5px] px-1 -mt-1" style={{ color: 'var(--muted)' }}>
        Con cuenta ves tus gastos en todos tus dispositivos, añades amigos y compartís grupos.
      </p>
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
        {modo === 'crear' && (
          <label className="flex items-start gap-3 text-[14.5px] leading-snug cursor-pointer" style={{ color: 'var(--muted)' }}>
            <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className="mt-0.5 w-5 h-5 shrink-0" style={{ accentColor: 'var(--in)' }} />
            <span>
              Tengo 14 años o más y acepto las{' '}
              <a href="/privacidad#condiciones" className="underline font-semibold" style={{ color: 'var(--text)' }}>
                condiciones
              </a>{' '}
              y la{' '}
              <a href="/privacidad" className="underline font-semibold" style={{ color: 'var(--text)' }}>
                política de privacidad
              </a>
              .
            </span>
          </label>
        )}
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
        <Boton type="button" variante="secundario" bloque disabled={!cuentaDisponible} onClick={() => entrarConGoogle(sessionStorage.getItem('sw-volver') || '/perfil')}>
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
        Sin cuenta puedes usar la app igual: todo se guarda en este dispositivo. Si continúas con Google, aceptas las{' '}
        <a href="/privacidad#condiciones" className="underline">
          condiciones
        </a>{' '}
        y la{' '}
        <a href="/privacidad" className="underline">
          política de privacidad
        </a>
        .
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

function Chip({ children, icono, tono = 'neutro' }: { children: ReactNode; icono?: ReactNode; tono?: 'in' | 'out' | 'neutro' }) {
  return (
    <span
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13.5px] font-bold"
      style={tono !== 'neutro' ? { background: `color-mix(in srgb, var(--${tono}) 14%, transparent)`, color: `var(--${tono})` } : { background: 'var(--surface-2)', color: 'var(--muted)' }}
    >
      {icono}
      {children}
    </span>
  )
}

function Dato({ valor, texto }: { valor: string; texto: string }) {
  return (
    <div className="rounded-2xl p-3 text-center" style={{ background: 'var(--surface-2)' }}>
      <p className="num text-[20px] font-extrabold tracking-tight truncate">{valor}</p>
      <p className="text-[13.5px] font-semibold leading-tight" style={{ color: 'var(--muted)' }}>
        {texto}
      </p>
    </div>
  )
}
