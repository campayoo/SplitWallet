/**
 * Copia de seguridad: exporta e importa todos los datos en un archivo JSON.
 * Útil para pasar los datos a otro móvil o guardarlos antes de borrar el navegador.
 */
import { db } from '../db'
import { obtenerAjustes, guardarAjustes, type Ajustes } from './ajustes'
import { hoyIso } from './fechas'

import { blobADataUrl, dataUrlABlob } from './adjuntos'
import type { Adjunto } from '../types'

const TABLAS = ['categories', 'transactions', 'budgets', 'recurring', 'goals', 'groups', 'groupExpenses'] as const

interface Copia {
  app: 'SplitWallet'
  version: 1
  fecha: string
  ajustes: Ajustes
  datos: Record<(typeof TABLAS)[number], unknown[]>
  fotos?: { id: string; ownerId: string; createdAt: number; dataUrl: string }[]
}

export async function exportarCopia(): Promise<void> {
  const datos = {} as Copia['datos']
  for (const t of TABLAS) datos[t] = await db.table(t).toArray()
  const fotos = await Promise.all(
    (await db.adjuntos.toArray()).map(async (a) => ({ id: a.id, ownerId: a.ownerId, createdAt: a.createdAt, dataUrl: await blobADataUrl(a.blob) })),
  )
  const copia: Copia = { app: 'SplitWallet', version: 1, fecha: new Date().toISOString(), ajustes: obtenerAjustes(), datos, fotos }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(copia)], { type: 'application/json' }))
  a.download = `SplitWallet copia ${hoyIso()}.json`
  a.click()
}

/** Sustituye todos los datos por los de la copia. Lanza un Error con mensaje claro si no es válida. */
export async function importarCopia(archivo: File): Promise<number> {
  let copia: Copia
  try {
    copia = JSON.parse(await archivo.text())
  } catch {
    throw new Error('El archivo no es una copia válida (no es JSON).')
  }
  if (copia?.app !== 'SplitWallet' || !copia.datos) throw new Error('Este archivo no es una copia de SplitWallet.')

  let total = 0
  // Las fotos se convierten antes de abrir la transacción (IndexedDB no admite esperas externas dentro)
  const fotos: Adjunto[] = await Promise.all(
    (copia.fotos ?? []).map(async (f) => ({ id: f.id, ownerId: f.ownerId, createdAt: f.createdAt, blob: await dataUrlABlob(f.dataUrl) })),
  )
  await db.transaction('rw', [...TABLAS.map((t) => db.table(t)), db.adjuntos], async () => {
    await db.adjuntos.clear()
    await db.adjuntos.bulkPut(fotos)
    for (const t of TABLAS) {
      const filas = Array.isArray(copia.datos[t]) ? copia.datos[t] : []
      await db.table(t).clear()
      await db.table(t).bulkPut(filas)
      total += filas.length
    }
  })
  if (copia.ajustes) guardarAjustes(copia.ajustes)
  return total
}

export async function borrarTodo(): Promise<void> {
  await db.transaction('rw', [...TABLAS.map((t) => db.table(t)), db.adjuntos], async () => {
    await db.adjuntos.clear()
    for (const t of TABLAS) await db.table(t).clear()
  })
}
