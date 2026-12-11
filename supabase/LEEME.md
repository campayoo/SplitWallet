# Activar cuentas, amigos y grupos compartidos (Supabase, gratis)

1. Crea un proyecto en https://supabase.com (plan Free).
2. **SQL Editor → New query**: pega todo `esquema.sql` y pulsa **Run**.
3. **Project Settings → API**: copia la *Project URL* y la clave *anon public*.
4. En **Vercel → split-wallet → Settings → Environment Variables** añade:
   - `VITE_SUPABASE_URL` = la Project URL
   - `VITE_SUPABASE_ANON_KEY` = la clave anon public

   y vuelve a desplegar (Deployments → ⋯ → Redeploy).
5. **Authentication → URL Configuration**
   - Site URL: `https://split-wallet-ten.vercel.app`
   - Redirect URLs: `https://split-wallet-ten.vercel.app/**`
6. (Opcional) **Authentication → Sign In / Providers → Email**: desactiva *Confirm email* si no quieres que pida confirmar el correo.
7. **Google**: Authentication → Sign In / Providers → Google → actívalo con un *Client ID* y *Client secret* de Google Cloud
   (APIs y servicios → Credenciales → ID de cliente OAuth, tipo «Aplicación web»;
   URI de redirección autorizada: `https://TU-PROYECTO.supabase.co/auth/v1/callback`).

La clave *anon* es pública a propósito: la seguridad está en las reglas (RLS) de `esquema.sql`,
que impiden ver o tocar los datos de otros.
