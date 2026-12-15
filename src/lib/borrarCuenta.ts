/**
 * Borrar la cuenta (derecho de supresión, RGPD art. 17).
 * Quita las fotos de perfil del servidor, borra el usuario y todo lo suyo en la nube
 * (perfil, amistades, copia de datos personales y grupos en los que estaba solo) y cierra la sesión.
 * Los gastos que apuntó en grupos compartidos se quedan sin autor para que a los demás les cuadren las cuentas.
 */
import { CLAVE, URL_SERVIDOR, olvidarSesionLocal, sesionValida } from './cuenta'
import { borrarMisFotos } from './nube'

export async function borrarCuenta(): Promise<void> {
  const s = await sesionValida()
  if (!s) throw new Error('Vuelve a iniciar sesión para borrar la cuenta.')
  const uid = s.usuario.id
  await borrarMisFotos(uid)
  // Primero se cierra la sesión aquí, para que la sincronización no siga subiendo nada mientras tanto
  olvidarSesionLocal()
  const r = await fetch(`${URL_SERVIDOR}/rest/v1/rpc/borrar_mi_cuenta`, {
    method: 'POST',
    headers: { apikey: CLAVE, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json' },
    body: '{}',
  }).catch(() => null)
  if (!r || !r.ok) {
    throw new Error('No se ha podido borrar la cuenta. Vuelve a entrar y prueba otra vez, o escribe a pcampayo07@gmail.com.')
  }
  try {
    localStorage.removeItem(`splitwallet-sync-${uid}`)
  } catch {
    /* sin almacenamiento */
  }
}
