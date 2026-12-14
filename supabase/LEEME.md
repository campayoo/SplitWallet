# Cuentas, amigos y grupos compartidos (Supabase)

**Ya está configurado** en el proyecto de Supabase `kgxwbhxqwkshempdthuu` (Irlanda, plan gratis):

- Base de datos: `esquema.sql` (tablas, reglas de seguridad RLS, funciones y fotos de perfil).
  Las funciones internas de las reglas están en el esquema `privado`, que la API no publica.
- La URL y la clave *anon* están en `src/lib/cuenta.ts` y en las variables de Vercel
  (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). La clave *anon* es pública a propósito:
  la seguridad está en las reglas RLS.
- Authentication → URL Configuration: Site URL `https://split-wallet-ten.vercel.app`,
  redirecciones `https://split-wallet-ten.vercel.app/**` y `http://localhost:5173/**`.
- Google: proyecto de Google Cloud `splitwallet-517408`, cliente OAuth «SplitWallet web»,
  publicado en producción. Callback: `https://kgxwbhxqwkshempdthuu.supabase.co/auth/v1/callback`.
- Política de privacidad pública en `/privacidad` (la pide Google).

## Si hay que volver a montarlo en otro proyecto

1. SQL Editor → pega `esquema.sql` → Run (se puede ejecutar varias veces).
2. Cambia la URL y la clave en `src/lib/cuenta.ts` o en Vercel.
3. Authentication → URL Configuration como arriba.
4. Authentication → Sign In / Providers → Google: Client ID y Client Secret de Google Cloud.

## Ojo con «Confirm email»

Está activado. El envío de correos gratis de Supabase solo llega a los miembros del proyecto,
así que tus amigos deberían entrar con **Google**. Para que también puedan registrarse con
correo: desactiva «Confirm email» o configura un SMTP propio (Authentication → Emails).
