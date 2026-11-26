/**
 * Base de Datos Local con Dexie.js (IndexedDB)
 * 
 * Dexie proporciona una capa orientada a objetos sobre IndexedDB
 * con soporte nativo de TypeScript y consultas reactivas en tiempo real.
 * 
 * Almacena los datos en el propio dispositivo del usuario, permitiendo:
 * - Funcionamiento 100% offline sin conexión a internet
 * - Carga instantánea sin latencia de red
 * - Base sólida para la sincronización posterior con Supabase en la Fase 4
 */
import Dexie, { type Table } from 'dexie'
import type { Category, Transaction } from '../types'

// Categorías iniciales por defecto con iconos y colores representativos
export const CATEGORIAS_DEFECTO: Category[] = [
  // Gastos
  { id: 'cat-comida', name: 'Restaurantes y Bares', icon: 'Utensils', color: '#f97316', type: 'gasto' },
  { id: 'cat-supermercado', name: 'Supermercado', icon: 'ShoppingCart', color: '#16a34a', type: 'gasto' },
  { id: 'cat-transporte', name: 'Transporte', icon: 'Car', color: '#3b82f6', type: 'gasto' },
  { id: 'cat-ocio', name: 'Ocio y Salidas', icon: 'Sparkles', color: '#a855f7', type: 'gasto' },
  { id: 'cat-hogar', name: 'Vivienda y Facturas', icon: 'Home', color: '#6366f1', type: 'gasto' },
  { id: 'cat-salud', name: 'Salud y Farmacia', icon: 'HeartPulse', color: '#ef4444', type: 'gasto' },
  { id: 'cat-suscripciones', name: 'Suscripciones', icon: 'Tv', color: '#06b6d4', type: 'gasto' },
  { id: 'cat-compras', name: 'Compras y Ropa', icon: 'ShoppingBag', color: '#ec4899', type: 'gasto' },
  { id: 'cat-otros-gastos', name: 'Otros Gastos', icon: 'CircleDot', color: '#64748b', type: 'gasto' },

  // Ingresos
  { id: 'cat-nomina', name: 'Nómina / Sueldo', icon: 'Briefcase', color: '#10b981', type: 'ingreso' },
  { id: 'cat-bizum-recibido', name: 'Bizum Recibido', icon: 'Zap', color: '#8b5cf6', type: 'ingreso' },
  { id: 'cat-venta', name: 'Venta 2ª mano', icon: 'Tag', color: '#f59e0b', type: 'ingreso' },
  { id: 'cat-regalo', name: 'Regalo / Familia', icon: 'Gift', color: '#ec4899', type: 'ingreso' },
  { id: 'cat-otros-ingresos', name: 'Otros Ingresos', icon: 'PiggyBank', color: '#14b8a6', type: 'ingreso' },
]

export class SplitWalletDatabase extends Dexie {
  categories!: Table<Category, string>
  transactions!: Table<Transaction, string>

  constructor() {
    super('SplitWalletDB')

    // Esquema de la versión 1:
    // Los campos listados son índices que permitirán búsquedas y filtros rápidos
    this.version(1).stores({
      categories: 'id, name, type',
      transactions: 'id, date, type, categoryId, paymentMethod, createdAt',
    })
  }
}

// Instancia singleton de la base de datos
export const db = new SplitWalletDatabase()

/**
 * Inicializa las categorías por defecto si la base de datos está vacía
 */
export async function inicializarDatosDefecto(): Promise<void> {
  const conteo = await db.categories.count()
  if (conteo === 0) {
    await db.categories.bulkAdd(CATEGORIAS_DEFECTO)
    console.log('✅ Categorías iniciales creadas en IndexedDB')
  }
}
