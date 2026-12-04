/**
 * Fotos de tickets: se reducen a 1280 px en JPEG para que ocupen poco
 * (una foto de móvil de 4 MB queda en unos 150-250 KB) y se guardan en IndexedDB.
 */
import { db, generarId } from '../db'

const LADO_MAX = 1280

/** Reduce y comprime una imagen. Si el navegador no puede, guarda el archivo tal cual. */
export async function comprimir(archivo: File | Blob): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(archivo)
    const escala = Math.min(1, LADO_MAX / Math.max(bitmap.width, bitmap.height))
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.round(bitmap.width * escala)
    lienzo.height = Math.round(bitmap.height * escala)
    lienzo.getContext('2d')!.drawImage(bitmap, 0, 0, lienzo.width, lienzo.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.72))
    return blob && blob.size < archivo.size ? blob : archivo
  } catch {
    return archivo
  }
}

export async function guardarAdjunto(ownerId: string, blob: Blob): Promise<void> {
  await db.transaction('rw', db.adjuntos, async () => {
    await db.adjuntos.where('ownerId').equals(ownerId).delete()
    await db.adjuntos.add({ id: generarId('adj'), ownerId, blob, createdAt: Date.now() })
  })
}

export async function obtenerAdjunto(ownerId: string): Promise<Blob | undefined> {
  return (await db.adjuntos.where('ownerId').equals(ownerId).first())?.blob
}

export async function borrarAdjunto(ownerId: string): Promise<void> {
  await db.adjuntos.where('ownerId').equals(ownerId).delete()
}

/** Blob <-> data URL, para meter las fotos en la copia de seguridad JSON */
export function blobADataUrl(blob: Blob): Promise<string> {
  return new Promise((ok, mal) => {
    const lector = new FileReader()
    lector.onload = () => ok(String(lector.result))
    lector.onerror = mal
    lector.readAsDataURL(blob)
  })
}

export async function dataUrlABlob(url: string): Promise<Blob> {
  return (await fetch(url)).blob()
}
