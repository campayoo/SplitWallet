/**
 * PaginaAjustes — perfil, apariencia, moneda, instalación y datos.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { Download, Upload, Trash2, Smartphone, Sparkles, ChevronRight, Code, Share, SquarePlus, BookOpen, Lock, Fingerprint, FileText, UserRound, Scale } from 'lucide-react'
import { useUsuario } from '../../lib/cuenta'
import { db } from '../../db'
import { CabeceraPagina } from '../../components/layout/AppLayout'
import { Logo } from '../../components/layout/BarraNavegacion'
import { Segmentado, Boton } from '../../components/ui'
import { avisar, confirmar } from '../../components/ui/feedback'
import { guardarAjustes, useAjustes, type Tema } from '../../lib/ajustes'
import { exportarCopia, importarCopia, borrarTodo } from '../../lib/copia'
import { cargarEjemplo } from '../../lib/ejemplo'
import { esIOS, estaInstalada, instalar, usePuedeInstalar } from '../../lib/instalar'
import { activarPin, activarHuella, cambiarMinutos, desactivarBloqueo, desactivarHuella, huellaDisponible, useConfigBloqueo, bloquearAhora } from '../../lib/bloqueo'
import { CrearPin } from '../../components/layout/PantallaBloqueo'

const URL_APP = 'https://split-wallet-ten.vercel.app'
const URL_GUIA = 'https://campayoo.github.io/SplitWallet/'

const MONEDAS = [
  { id: 'EUR', texto: 'Euro (€)' },
  { id: 'USD', texto: 'Dólar estadounidense ($)' },
  { id: 'GBP', texto: 'Libra esterlina (£)' },
  { id: 'CHF', texto: 'Franco suizo (CHF)' },
  { id: 'MXN', texto: 'Peso mexicano ($)' },
]

export function PaginaAjustes() {
  const ajustes = useAjustes()
  const navigate = useNavigate()
  const usuario = useUsuario()
  const puedeInstalar = usePuedeInstalar()
  const archivo = useRef<HTMLInputElement>(null)
  const nMovimientos = useLiveQuery(() => db.transactions.count(), []) ?? 0
  const nGrupos = useLiveQuery(() => db.groups.count(), []) ?? 0
  const instalada = estaInstalada()
  const bloqueo = useConfigBloqueo()
  const [creandoPin, setCreandoPin] = useState(false)
  const [hayHuella, setHayHuella] = useState(false)
  useEffect(() => {
    huellaDisponible().then(setHayHuella)
  }, [])

  const importar = async (f?: File) => {
    if (!f) return
    const ok = await confirmar({ titulo: 'Restaurar copia', texto: 'Se sustituirán todos los datos actuales por los de la copia.', confirmar: 'Restaurar', peligro: true })
    if (!ok) return
    try {
      const n = await importarCopia(f)
      avisar(`Copia restaurada (${n} registros)`)
    } catch (e) {
      avisar((e as Error).message)
    } finally {
      if (archivo.current) archivo.current.value = ''
    }
  }

  const borrar = async () => {
    const ok = await confirmar({ titulo: 'Borrar todos los datos', texto: 'Se borrarán movimientos, presupuestos, huchas y grupos de este dispositivo. Haz antes una copia si la quieres conservar.', confirmar: 'Borrar todo', peligro: true })
    if (!ok) return
    await borrarTodo()
    await db.categories.count() // fuerza reapertura
    location.reload()
  }

  return (
    <div className="space-y-7 lg:space-y-0 lg:columns-2 lg:gap-6 [&>*]:break-inside-avoid lg:[&>*]:mb-7">
      <div className="lg:[column-span:all]">
        <CabeceraPagina titulo="Ajustes" />
      </div>

      <Grupo titulo="Perfil">
        <button onClick={() => navigate('/perfil')} className="w-full flex items-center gap-3 px-4 min-h-14 py-2 text-left active:bg-[var(--surface-2)]">
          <UserRound size={20} style={{ color: 'var(--muted)' }} />
          <span className="flex-1">
            <span className="block font-semibold">{usuario ? 'Tu cuenta' : 'Iniciar sesión'}</span>
            <span className="block text-[14.5px]" style={{ color: 'var(--muted)' }}>{usuario ? usuario.email : 'Perfil, cuenta y actividad'}</span>
          </span>
          <ChevronRight size={18} style={{ color: 'var(--faint)' }} />
        </button>
        <label className="flex items-center gap-3 px-4 min-h-14">
          <span className="font-semibold w-24 shrink-0">Nombre</span>
          <input className="flex-1 min-w-0 bg-transparent outline-none text-right" style={{ color: 'var(--muted)' }} placeholder="Tu nombre" value={ajustes.nombre} onChange={(e) => guardarAjustes({ nombre: e.target.value })} />
        </label>
      </Grupo>

      <Grupo titulo="Apariencia">
        <div className="p-3">
          <Segmentado<Tema>
            etiqueta="Tema"
            valor={ajustes.tema}
            onCambiar={(tema) => guardarAjustes({ tema })}
            opciones={[
              { valor: 'sistema', texto: 'Automático' },
              { valor: 'claro', texto: 'Claro' },
              { valor: 'oscuro', texto: 'Oscuro' },
            ]}
          />
        </div>
        <Fila titulo="Ocultar importes" detalle="Útil si enseñas el móvil">
          <Interruptor activo={ajustes.ocultarImportes} onCambiar={(v) => guardarAjustes({ ocultarImportes: v })} etiqueta="Ocultar importes" />
        </Fila>
        <label className="flex items-center gap-3 px-4 min-h-14">
          <span className="font-semibold flex-1">Moneda</span>
          <select className="bg-transparent outline-none text-right" style={{ color: 'var(--muted)' }} value={ajustes.moneda} onChange={(e) => guardarAjustes({ moneda: e.target.value })}>
            {MONEDAS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.texto}
              </option>
            ))}
          </select>
        </label>
      </Grupo>

      <Grupo titulo="Privacidad" pie="El bloqueo evita que alguien vea tus cuentas si coge el móvil.">
        <Fila titulo="Bloquear con PIN" icono={<Lock size={20} />}>
          <Interruptor
            activo={!!bloqueo}
            etiqueta="Bloquear con PIN"
            onCambiar={async (v) => {
              if (v) setCreandoPin(true)
              else if (await confirmar({ titulo: 'Quitar el bloqueo', texto: 'La app se abrirá sin pedir PIN ni huella.', confirmar: 'Quitar bloqueo' })) {
                desactivarBloqueo()
                avisar('Bloqueo desactivado')
              }
            }}
          />
        </Fila>
        {bloqueo && hayHuella && (
          <Fila titulo="Usar huella o Face ID" icono={<Fingerprint size={20} />}>
            <Interruptor
              activo={!!bloqueo.credencial}
              etiqueta="Usar huella o Face ID"
              onCambiar={async (v) => {
                if (!v) return desactivarHuella()
                avisar((await activarHuella(ajustes.nombre)) ? 'Huella activada' : 'No se ha activado la huella')
              }}
            />
          </Fila>
        )}
        {bloqueo && (
          <>
            <label className="flex items-center gap-3 px-4 min-h-14">
              <span className="font-semibold flex-1">Pedirlo al volver</span>
              <select className="bg-transparent outline-none text-right" style={{ color: 'var(--muted)' }} value={bloqueo.minutos} onChange={(e) => cambiarMinutos(Number(e.target.value))}>
                <option value={0}>Siempre</option>
                <option value={1}>Tras 1 minuto</option>
                <option value={5}>Tras 5 minutos</option>
                <option value={15}>Tras 15 minutos</option>
              </select>
            </label>
            <FilaBoton icono={<Lock size={20} />} titulo="Cambiar PIN" onClick={() => setCreandoPin(true)} />
            <FilaBoton icono={<Lock size={20} />} titulo="Bloquear ahora" onClick={bloquearAhora} />
          </>
        )}
      </Grupo>

      <Grupo titulo="App en el móvil">
        {location.protocol === 'file:' ? (
          <div className="p-4 space-y-3">
            <p style={{ color: 'var(--muted)' }}>Estás usando la versión descargable, que funciona sin internet desde este archivo. Para tenerla como app en el móvil, ábrela desde la web.</p>
            <a href={URL_APP} target="_blank" rel="noreferrer" className="block">
              <Boton bloque variante="secundario">
                Abrir la web
              </Boton>
            </a>
          </div>
        ) : instalada ? (
          <Fila titulo="Instalada" detalle="Estás usando SplitWallet como app" icono={<Smartphone size={20} />} />
        ) : puedeInstalar ? (
          <div className="p-4 space-y-3">
            <p style={{ color: 'var(--muted)' }}>Instálala para abrirla desde la pantalla de inicio, a pantalla completa y sin conexión.</p>
            <Boton bloque onClick={() => instalar()}>
              <Download size={18} /> Instalar SplitWallet
            </Boton>
          </div>
        ) : (
          <div className="p-4 space-y-3 text-[15px]">
            <p className="font-semibold">{esIOS() ? 'En iPhone (Safari):' : 'Para instalarla:'}</p>
            <ol className="space-y-2.5" style={{ color: 'var(--muted)' }}>
              <li className="flex gap-2.5 items-center">
                <Share size={18} className="shrink-0" /> {esIOS() ? 'Pulsa el botón Compartir' : 'Abre el menú del navegador (⋮)'}
              </li>
              <li className="flex gap-2.5 items-center">
                <SquarePlus size={18} className="shrink-0" /> {esIOS() ? 'Elige «Añadir a pantalla de inicio»' : 'Elige «Instalar aplicación» o «Añadir a pantalla de inicio»'}
              </li>
            </ol>
          </div>
        )}
      </Grupo>

      <Grupo titulo="Informes">
        <FilaBoton icono={<FileText size={20} />} titulo="Informe del mes en PDF" onClick={() => navigate('/informe')} />
      </Grupo>

      <Grupo titulo="Tus datos" pie={`Se guardan solo en este dispositivo: ${nMovimientos} movimientos y ${nGrupos} grupos.`}>
        <FilaBoton icono={<Download size={20} />} titulo="Exportar copia de seguridad" onClick={async () => {
          await exportarCopia()
          avisar('Copia descargada')
        }} />
        <FilaBoton icono={<Upload size={20} />} titulo="Restaurar una copia" onClick={() => archivo.current?.click()} />
        <input ref={archivo} type="file" accept="application/json,.json" hidden onChange={(e) => importar(e.target.files?.[0])} />
        {nMovimientos === 0 && nGrupos === 0 && (
          <FilaBoton
            icono={<Sparkles size={20} />}
            titulo="Probar con datos de ejemplo"
            onClick={async () => {
              await cargarEjemplo(ajustes.nombre)
              avisar('Datos de ejemplo cargados')
            }}
          />
        )}
        <FilaBoton icono={<Trash2 size={20} />} titulo="Borrar todos los datos" peligro onClick={borrar} />
      </Grupo>

      <Grupo titulo="Legal">
        <FilaBoton icono={<Scale size={20} />} titulo="Privacidad, cookies y condiciones" onClick={() => navigate('/privacidad')} />
      </Grupo>

      {creandoPin && (
        <CrearPin
          onCancelar={() => setCreandoPin(false)}
          onListo={async (pin) => {
            await activarPin(pin)
            setCreandoPin(false)
            avisar(bloqueo ? 'PIN cambiado' : 'Bloqueo activado')
          }}
        />
      )}

      <div className="flex flex-col items-center gap-2 pt-2 pb-4 text-center">
        <Logo tam={44} />
        <p className="font-display font-extrabold text-lg">SplitWallet 2.0</p>
        <p className="text-[15px]" style={{ color: 'var(--muted)' }}>
          Hecho por Pablo Campayo Viñes · 2º DAM
        </p>
        <div className="flex gap-5">
          <a href={URL_GUIA} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-[15px] font-semibold min-h-10" style={{ color: 'var(--in)' }}>
            <BookOpen size={16} /> Guía de uso
          </a>
          <a href="https://github.com/campayoo/SplitWallet" target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-[15px] font-semibold min-h-10" style={{ color: 'var(--in)' }}>
            <Code size={16} /> Código en GitHub
          </a>
        </div>
      </div>
    </div>
  )
}

function Grupo({ titulo, pie, children }: { titulo: string; pie?: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-[15px] font-semibold px-4 mb-1.5" style={{ color: 'var(--muted)' }}>
        {titulo}
      </h3>
      <div className="card divide-y overflow-hidden [&>*]:border-[var(--line)]">{children}</div>
      {pie && (
        <p className="text-[14.5px] px-4 mt-1.5" style={{ color: 'var(--faint)' }}>
          {pie}
        </p>
      )}
    </section>
  )
}

function Fila({ titulo, detalle, icono, children }: { titulo: string; detalle?: string; icono?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 min-h-14 py-2">
      {icono && <span style={{ color: 'var(--muted)' }}>{icono}</span>}
      <span className="flex-1">
        <span className="block font-semibold">{titulo}</span>
        {detalle && (
          <span className="block text-[14.5px]" style={{ color: 'var(--muted)' }}>
            {detalle}
          </span>
        )}
      </span>
      {children}
    </div>
  )
}

function FilaBoton({ icono, titulo, onClick, peligro }: { icono: ReactNode; titulo: string; onClick: () => void; peligro?: boolean }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-4 min-h-14 text-left active:bg-[var(--surface-2)]" style={{ color: peligro ? 'var(--out)' : 'var(--text)' }}>
      <span style={{ color: peligro ? 'var(--out)' : 'var(--muted)' }}>{icono}</span>
      <span className="flex-1 font-semibold">{titulo}</span>
      {!peligro && <ChevronRight size={18} style={{ color: 'var(--faint)' }} />}
    </button>
  )
}

function Interruptor({ activo, onCambiar, etiqueta }: { activo: boolean; onCambiar: (v: boolean) => void; etiqueta: string }) {
  return (
    <button
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      onClick={() => onCambiar(!activo)}
      className="relative w-[52px] h-8 rounded-full transition shrink-0"
      style={{ background: activo ? 'var(--color-mint)' : 'var(--surface-2)' }}
    >
      <span className="absolute top-1 w-6 h-6 rounded-full bg-white shadow transition-all" style={{ left: activo ? 24 : 4 }} />
    </button>
  )
}
