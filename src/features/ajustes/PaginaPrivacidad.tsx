/**
 * PaginaPrivacidad — política de privacidad y condiciones de uso (públicas, sin sesión).
 * Google la pide para poder «Iniciar sesión con Google».
 */
import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'

export function PaginaPrivacidad() {
  const navigate = useNavigate()
  return (
    <article className="max-w-2xl pt-8 pb-16 space-y-6 text-[15.5px] leading-relaxed" style={{ color: 'var(--muted)' }}>
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 font-semibold" style={{ color: 'var(--text)' }}>
        <ChevronLeft size={20} /> Volver
      </button>
      <h1 className="text-[32px] font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
        Privacidad y condiciones
      </h1>
      <p>Última actualización: diciembre de 2026. SplitWallet es un proyecto de Pablo Campayo Viñes (estudiante de 2º de DAM). Contacto: pcampayo07@gmail.com.</p>

      <Bloque titulo="Qué datos se guardan">
        <p>
          Sin cuenta, todo se guarda solo en tu dispositivo. Si inicias sesión, se guardan en la nube (Supabase, servidores en la Unión Europea) tu correo, tu nombre, tu foto de perfil si la pones, tu
          @usuario, la frase y los datos de cobro (Bizum o IBAN) que tú escribas, y los movimientos, presupuestos, huchas y grupos que apuntas en la app.
        </p>
        <p>Si entras con Google, solo se recibe tu nombre, tu correo y tu foto de perfil de Google. No se accede a nada más de tu cuenta de Google.</p>
      </Bloque>

      <Bloque titulo="Para qué se usan">
        <p>Solo para que la app funcione: ver tus datos en todos tus dispositivos, que tus amigos te encuentren y compartir gastos en grupo. No se venden, no se usan para publicidad y no se comparten con nadie más.</p>
      </Bloque>

      <Bloque titulo="Quién los ve">
        <p>
          Tus movimientos personales solo los ves tú. Tus amigos y la gente de tus grupos ven tu nombre, tu @usuario, tu foto y tus datos de cobro, y los gastos de los grupos en los que estáis juntos. Las
          fotos de los tickets no salen de tu móvil.
        </p>
      </Bloque>

      <Bloque titulo="Tus derechos">
        <p>Puedes cambiar o borrar tus datos desde la app, exportar una copia en Ajustes y pedir que se borre tu cuenta escribiendo a pcampayo07@gmail.com.</p>
      </Bloque>

      <section id="condiciones" className="space-y-2">
        <h2 className="text-[20px] font-extrabold" style={{ color: 'var(--text)' }}>
          Condiciones de uso
        </h2>
        <p>SplitWallet es gratuita y se ofrece tal cual, como proyecto educativo. Los cálculos de deudas son orientativos: revisa los importes antes de pagar. No uses la app para actividades ilegales ni para molestar a otras personas; si lo haces, se puede cerrar tu cuenta.</p>
      </section>
    </article>
  )
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-[20px] font-extrabold" style={{ color: 'var(--text)' }}>
        {titulo}
      </h2>
      {children}
    </section>
  )
}
