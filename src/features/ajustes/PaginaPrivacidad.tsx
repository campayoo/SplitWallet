/**
 * PaginaPrivacidad — aviso legal, política de privacidad, cookies y condiciones de uso.
 * Pública (sin sesión). Google la pide para «Iniciar sesión con Google».
 * Anclas: #aviso-legal, #privacidad, #cookies, #condiciones
 */
import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'

const CORREO = 'pcampayo07@gmail.com'

const ALMACENAMIENTO: [string, string, string][] = [
  ['splitwallet-sesion', 'Mantener tu sesión iniciada', 'Hasta que cierres sesión'],
  ['splitwallet:ajustes', 'Tema, moneda y tu nombre', 'Hasta que borres los datos'],
  ['splitwallet-perfil, splitwallet-perfiles', 'Tu perfil y el de tus amigos, para verlos sin conexión', 'Hasta que cierres sesión'],
  ['splitwallet-sync-…', 'Saber qué falta por sincronizar', 'Hasta que cierres sesión'],
  ['splitwallet:aviso-cookies', 'Recordar que ya has visto el aviso', 'Hasta que borres los datos'],
  ['Base de datos SplitWalletDB', 'Tus movimientos, grupos y fotos de tickets', 'Hasta que borres los datos'],
  ['Caché de la app', 'Que la app abra sin conexión', 'Hasta la siguiente versión'],
  ['sw-volver, sw-error-acceso', 'Volver a la pantalla correcta al entrar con Google', 'Hasta cerrar la pestaña'],
]

export function PaginaPrivacidad() {
  const navigate = useNavigate()
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <article className="max-w-2xl pt-8 pb-16 space-y-8 text-[15.5px] leading-relaxed" style={{ color: 'var(--muted)' }}>
      <button onClick={() => (history.length > 1 ? navigate(-1) : navigate('/'))} className="flex items-center gap-1 font-semibold min-h-10" style={{ color: 'var(--text)' }}>
        <ChevronLeft size={20} /> Volver
      </button>
      <header className="space-y-2">
        <h1 className="text-[32px] font-extrabold tracking-tight leading-tight" style={{ color: 'var(--text)' }}>
          Privacidad, cookies y condiciones
        </h1>
        <p>Última actualización: 14 de diciembre de 2026.</p>
        <nav aria-label="Apartados" className="flex flex-wrap gap-2 pt-1">
          {[
            ['#aviso-legal', 'Aviso legal'],
            ['#privacidad', 'Privacidad'],
            ['#cookies', 'Cookies'],
            ['#condiciones', 'Condiciones'],
          ].map(([h, t]) => (
            <a key={h} href={h} className="px-3 min-h-9 inline-flex items-center rounded-full text-[14.5px] font-semibold" style={{ background: 'var(--surface-2)', color: 'var(--text)' }}>
              {t}
            </a>
          ))}
        </nav>
      </header>

      <Apartado id="aviso-legal" titulo="Aviso legal">
        <p>
          SplitWallet es un proyecto educativo y gratuito, sin ánimo de lucro ni publicidad, creado por <b style={{ color: 'var(--text)' }}>Pablo Campayo Viñes</b>, estudiante de 2º de Desarrollo de
          Aplicaciones Multiplataforma (España). Contacto: <Correo />. Web: split-wallet-ten.vercel.app. El código está publicado en GitHub.
        </p>
      </Apartado>

      <Apartado id="privacidad" titulo="Política de privacidad">
        <Sub titulo="Responsable">
          <p>
            Pablo Campayo Viñes. Para cualquier cosa sobre tus datos escribe a <Correo />.
          </p>
        </Sub>
        <Sub titulo="Qué datos se guardan">
          <p>
            <b style={{ color: 'var(--text)' }}>Sin cuenta</b>, todo se queda en tu dispositivo y no se envía a ningún sitio.
          </p>
          <p>
            <b style={{ color: 'var(--text)' }}>Con cuenta</b> se guardan en la nube tu correo, tu nombre, tu @usuario, tu foto de perfil y tu frase si las pones, los datos de cobro que escribas
            (Bizum o IBAN), tus amistades, los grupos y sus gastos, y una copia de tus movimientos, presupuestos, huchas y gastos fijos. Las fotos de los tickets no salen de tu dispositivo.
          </p>
          <p>Si entras con Google, solo se recibe tu nombre, tu correo y tu foto. No se accede a nada más de tu cuenta de Google.</p>
        </Sub>
        <Sub titulo="Para qué y con qué base legal">
          <p>
            Solo para darte el servicio que pides al crear la cuenta: ver tus datos en todos tus dispositivos, que tus amigos te encuentren y compartir gastos en grupo. La base legal es la ejecución de
            estas condiciones de uso (art. 6.1.b del RGPD). No se usan para publicidad, no se venden y no se hacen perfiles de ti.
          </p>
        </Sub>
        <Sub titulo="Quién los ve">
          <p>
            Tus movimientos personales solo los ves tú. Tus amigos y la gente de tus grupos ven tu nombre, tu @usuario, tu foto, tu frase y tus datos de cobro, y los gastos de los grupos que
            compartís.
          </p>
        </Sub>
        <Sub titulo="Servicios que se usan">
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <b style={{ color: 'var(--text)' }}>Supabase</b>: base de datos y cuentas, con servidores en Irlanda (Unión Europea).
            </li>
            <li>
              <b style={{ color: 'var(--text)' }}>Vercel</b>: aloja la web. Como cualquier servidor web, ve tu dirección IP al cargar la página. Es una empresa de EE. UU. adherida al Marco de
              Privacidad de Datos UE-EE. UU.
            </li>
            <li>
              <b style={{ color: 'var(--text)' }}>Google</b>: solo si eliges «Continuar con Google».
            </li>
            <li>
              <b style={{ color: 'var(--text)' }}>Frankfurter</b> (api.frankfurter.dev): solo si apuntas algo en otra moneda, para saber el tipo de cambio. Solo se envían las monedas.
            </li>
          </ul>
        </Sub>
        <Sub titulo="Cuánto tiempo">
          <p>Mientras tengas la cuenta. Si la borras, se borra todo lo tuyo al momento, salvo los gastos que apuntaste en grupos con más gente, que se quedan sin tu nombre de usuario para que a los demás les cuadren las cuentas. Los registros técnicos del servidor se borran solos en pocos días.</p>
        </Sub>
        <Sub titulo="Tus derechos">
          <p>
            Puedes ver y cambiar tus datos en la app, descargarlos en Ajustes → Exportar copia de seguridad y <b style={{ color: 'var(--text)' }}>borrar tu cuenta</b> en Perfil → Borrar mi
            cuenta. También puedes escribir a <Correo /> para pedir acceso, corrección, supresión, limitación, portabilidad u oponerte. Si crees que no se han tratado bien tus datos, puedes
            reclamar ante la Agencia Española de Protección de Datos (aepd.es).
          </p>
        </Sub>
        <Sub titulo="Edad">
          <p>Para crear una cuenta tienes que tener 14 años o más.</p>
        </Sub>
      </Apartado>

      <Apartado id="cookies" titulo="Cookies y almacenamiento">
        <p>
          SplitWallet <b style={{ color: 'var(--text)' }}>no usa cookies</b>, ni de publicidad, ni de análisis, ni de terceros. Solo guarda en tu navegador lo imprescindible para que la app
          funcione. Por eso no hace falta pedirte permiso (art. 22.2 de la LSSI), pero te contamos qué es:
        </p>
        <div className="card overflow-x-auto">
          <table className="w-full text-[14px] text-left">
            <thead>
              <tr style={{ color: 'var(--text)' }}>
                <th className="px-3 py-2.5 font-bold">Nombre</th>
                <th className="px-3 py-2.5 font-bold">Para qué</th>
                <th className="px-3 py-2.5 font-bold">Cuánto dura</th>
              </tr>
            </thead>
            <tbody>
              {ALMACENAMIENTO.map(([n, p, d]) => (
                <tr key={n} className="border-t" style={{ borderColor: 'var(--line)' }}>
                  <td className="px-3 py-2.5 font-semibold break-words" style={{ color: 'var(--text)' }}>
                    {n}
                  </td>
                  <td className="px-3 py-2.5">{p}</td>
                  <td className="px-3 py-2.5">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>Puedes borrarlo todo en Ajustes → Borrar todos los datos, o desde los ajustes de tu navegador.</p>
      </Apartado>

      <Apartado id="condiciones" titulo="Condiciones de uso">
        <ul className="list-disc pl-5 space-y-1">
          <li>SplitWallet es gratis y se ofrece tal cual, como proyecto educativo, sin garantías de que esté siempre disponible.</li>
          <li>Los cálculos de deudas y los tipos de cambio son orientativos: revisa los importes antes de pagar. La app no mueve dinero.</li>
          <li>Eres responsable de lo que escribes y de los datos de otras personas que apuntes (por ejemplo, sus nombres en un grupo).</li>
          <li>No la uses para nada ilegal ni para molestar a nadie. Si pasa, se puede cerrar la cuenta.</li>
          <li>Puedes dejar de usarla y borrar tu cuenta cuando quieras. Si cambian estas condiciones, se avisará en la app.</li>
          <li>Se aplica la ley española.</li>
        </ul>
      </Apartado>
    </article>
  )
}

function Correo() {
  return (
    <a href={`mailto:${CORREO}`} className="underline font-semibold" style={{ color: 'var(--text)' }}>
      {CORREO}
    </a>
  )
}

function Apartado({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section id={id} className="space-y-3 scroll-mt-6">
      <h2 className="text-[24px] font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
        {titulo}
      </h2>
      {children}
    </section>
  )
}

function Sub({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <h3 className="text-[17px] font-bold" style={{ color: 'var(--text)' }}>
        {titulo}
      </h3>
      {children}
    </div>
  )
}
