/**
 * categoryService.ts
 * CRUD para creación y edición de categorías personalizadas
 */
import { db } from '../../../db'
import type { Category } from '../../../types'

function generarUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'cat-' + Math.random().toString(36).substring(2, 9) + '-' + Date.now().toString(36)
}

export async function crearCategoria(
  datos: Omit<Category, 'id'>
): Promise<Category> {
  const nuevaCat: Category = {
    id: generarUUID(),
    name: datos.name.trim(),
    icon: datos.icon,
    color: datos.color,
    type: datos.type,
  }

  await db.categories.add(nuevaCat)
  return nuevaCat
}

export async function actualizarCategoria(
  id: string,
  datos: Partial<Omit<Category, 'id'>>
): Promise<void> {
  await db.categories.update(id, datos)
}

export async function eliminarCategoria(id: string): Promise<boolean> {
  // Comprobar si hay transacciones asociadas a esta categoría
  const transaccionesAsociadas = await db.transactions
    .where('categoryId')
    .equals(id)
    .count()

  if (transaccionesAsociadas > 0) {
    throw new Error(`No se puede eliminar: tiene ${transaccionesAsociadas} transacciones asociadas.`)
  }

  await db.categories.delete(id)
  return true
}
