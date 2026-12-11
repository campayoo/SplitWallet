/**
 * PantallaBloqueo — teclado de PIN con huella / Face ID.
 * También se usa (modo "crear") para elegir un PIN nuevo en Ajustes.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Delete, Fingerprint } from 'lucide-react'
import { Logo } from './BarraNavegacion'
import { comprobarPin, desbloquearConHuella, useBloqueada, useConfigBloqueo, desactivarBloqueo } from '../../lib/bloqueo'
import { confirmar } from '../ui/feedback'
import { borrarTodo } from '../../lib/copia'
import { vibrar } from '../../lib/efectos'
import { useAjustes } from '../../lib/ajustes'

const LARGO = 4

export function PantallaBloqueo() {
  const bloqueada = useBloqueada()
  const config = useConfigBloqueo()
  const { nombre } = useAjustes()
  const [pin, setPinEstado] = useState('')
  const pinRef = useRef('')
  const setPin = (v: string) => {
    pinRef.current = v
    setPinEstado(v)
  }
  const [error, setError] = useState(false)
  const [fallos, setFallos] = useState(0)
  const [esperaHasta, setEsperaHasta] = useState(0)
  const [ahora, setAhora] = useState(Date.now())

  // Al aparecer, pedir la huella directamente si está activada
  useEffect(() => {
    if (bloqueada && config?.credencial) desbloquearConHuella()
    if (!bloqueada) {
      setPin('')
      setFallos(0)
    }
  }, [bloqueada, config?.credencial])

  useEffect(() => {
    if (esperaHasta <= Date.now()) return
    const t = setInterval(() => setAhora(Date.now()), 500)
    return () => clearInterval(t)
  }, [esperaHasta])

  if (!bloqueada || !config) return null
  const esperando = esperaHasta > ahora

  const pulsar = async (d: string) => {
    if (esperando || pinRef.current.length >= LARGO) return
    const nuevo = pinRef.current + d
    setPin(nuevo)
    setError(false)
    if (nuevo.length === LARGO) {
      const ok = await comprobarPin(nuevo)
      if (!ok) {
        vibrar(80)
        setError(true)
        const f = fallos + 1
        setFallos(f)
        if (f >= 5) {
          setEsperaHasta(Date.now() + 30_000)
          setAhora(Date.now())
        }
        setTimeout(() => setPin(''), 420)
      }
    }
  }

  const olvidado = async () => {
    const ok = await confirmar({
      titulo: '¿Has olvidado el PIN?',
      texto: 'Por seguridad, la única forma de entrar es borrar todos los datos de SplitWallet en este dispositivo. Si tienes una copia de seguridad, podrás restaurarla después.',
      confirmar: 'Borrar datos y entrar',
      peligro: true,
    })
    if (!ok) return
    await borrarTodo()
    desactivarBloqueo()
    location.reload()
  }

  return createPortal(
    <div className="fixed inset-0 z-[85] flex flex-col items-center justify-between safe-top safe-bottom px-6 py-6" style={{ background: 'var(--bg)' }} role="dialog" aria-modal="true" aria-label="App bloqueada">
      <div className="flex flex-col items-center gap-4 mt-6">
        <Logo tam={64} />
        <p className="text-xl font-bold">{nombre ? `Hola, ${nombre.split(' ')[0]}` : 'SplitWallet'}</p>
        <p className="text-[15px]" style={{ color: error ? 'var(--out)' : 'var(--muted)' }} aria-live="assertive">
          {esperando ? `Demasiados intentos. Espera ${Math.ceil((esperaHasta - ahora) / 1000)} s` : error ? 'PIN incorrecto' : 'Introduce tu PIN'}
        </p>
        <div className={`flex gap-4 my-2 ${error ? 'animate-[temblar_.35s]' : ''}`} aria-hidden>
          {Array.from({ length: LARGO }, (_, i) => (
            <span
              key={i}
              className="w-3.5 h-3.5 rounded-full transition"
              style={{ background: i < pin.length ? (error ? 'var(--out)' : 'var(--text)') : 'transparent', border: `2px solid ${error ? 'var(--out)' : 'var(--muted)'}` }}
            />
          ))}
        </div>
      </div>

      <div className="w-full max-w-[270px]">
        <div className="grid grid-cols-3 gap-3.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <Tecla key={d} onClick={() => pulsar(d)} deshabilitada={esperando}>
              {d}
            </Tecla>
          ))}
          {config.credencial ? (
            <button onClick={() => desbloquearConHuella()} aria-label="Usar huella o Face ID" className="grid place-items-center aspect-square rounded-full" style={{ color: 'var(--in)' }}>
              <Fingerprint size={30} />
            </button>
          ) : (
            <span />
          )}
          <Tecla onClick={() => pulsar('0')} deshabilitada={esperando}>
            0
          </Tecla>
          <button onClick={() => setPin(pinRef.current.slice(0, -1))} aria-label="Borrar" className="grid place-items-center aspect-square rounded-full" style={{ color: 'var(--muted)' }}>
            <Delete size={26} />
          </button>
        </div>
        <button onClick={olvidado} className="block mx-auto mt-6 text-[15px] font-semibold min-h-10" style={{ color: 'var(--muted)' }}>
          ¿Has olvidado el PIN?
        </button>
      </div>
    </div>,
    document.body,
  )
}

function Tecla({ children, onClick, deshabilitada }: { children: string; onClick: () => void; deshabilitada?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={deshabilitada}
      className="aspect-square rounded-full text-[26px] font-semibold num transition active:scale-90 disabled:opacity-40"
      style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}
    >
      {children}
    </button>
  )
}

/** Hoja para crear un PIN nuevo (dos veces) */
export function CrearPin({ onListo, onCancelar }: { onListo: (pin: string) => void; onCancelar: () => void }) {
  const [primero, setPrimero] = useState<string | null>(null)
  const [pin, setPinEstado] = useState('')
  const [error, setError] = useState('')
  const estado = useRef({ pin: '', primero: null as string | null })
  const setPin = (v: string) => {
    estado.current.pin = v
    setPinEstado(v)
  }

  const pulsar = (d: string) => {
    const nuevo = estado.current.pin + d
    if (nuevo.length > LARGO) return
    setError('')
    if (nuevo.length < LARGO) return setPin(nuevo)
    if (estado.current.primero === null) {
      estado.current.primero = nuevo
      setPrimero(nuevo)
      setPin('')
    } else if (estado.current.primero === nuevo) {
      setPin(nuevo)
      onListo(nuevo)
    } else {
      vibrar(80)
      setError('No coinciden. Vuelve a empezar.')
      estado.current.primero = null
      setPrimero(null)
      setPin('')
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[85] flex flex-col items-center justify-between safe-top safe-bottom px-6 py-6 anim-fade" style={{ background: 'var(--bg)' }} role="dialog" aria-modal="true" aria-label="Elegir PIN">
      <div className="flex flex-col items-center gap-4 mt-6 text-center">
        <Logo tam={56} />
        <p className="text-xl font-bold">{primero === null ? 'Elige un PIN de 4 cifras' : 'Repítelo para confirmar'}</p>
        <p className="text-[15px] max-w-xs" style={{ color: error ? 'var(--out)' : 'var(--muted)' }}>
          {error || 'Lo pediremos al abrir la app. No uses el mismo que el de tu tarjeta.'}
        </p>
        <div className="flex gap-4 my-2" aria-hidden>
          {Array.from({ length: LARGO }, (_, i) => (
            <span key={i} className="w-3.5 h-3.5 rounded-full" style={{ background: i < pin.length ? 'var(--text)' : 'transparent', border: '2px solid var(--muted)' }} />
          ))}
        </div>
      </div>
      <div className="w-full max-w-[270px]">
        <div className="grid grid-cols-3 gap-3.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <Tecla key={d} onClick={() => pulsar(d)}>
              {d}
            </Tecla>
          ))}
          <button onClick={onCancelar} className="text-[15px] font-semibold" style={{ color: 'var(--muted)' }}>
            Cancelar
          </button>
          <Tecla onClick={() => pulsar('0')}>0</Tecla>
          <button onClick={() => setPin(estado.current.pin.slice(0, -1))} aria-label="Borrar" className="grid place-items-center aspect-square rounded-full" style={{ color: 'var(--muted)' }}>
            <Delete size={26} />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
