/**
 * Base de datos local con Dexie.js (IndexedDB)
 *
 * Todo se guarda en el propio dispositivo: la app funciona sin conexión
 * y los datos no salen del móvil salvo que el usuario exporte una copia.
 */
import Dexie, { type Table } from 'dexie'
import type {
  Category,
  Transaction,
  MonthlyBudget,
  RecurringRule,
  SavingsGoal,
  Group,
  GroupExpense,
  GroupFixed,
  Adjunto,
} from '../types'

export const CATEGORIAS_DEFECTO: Category[] = [
  // Gastos
  { id: 'cat-comida', name: 'Restaurantes y bares', icon: 'Utensils', color: '#F97316', type: 'gasto' },
  { id: 'cat-supermercado', name: 'Supermercado', icon: 'ShoppingCart', color: '#16A34A', type: 'gasto' },
  { id: 'cat-transporte', name: 'Transporte', icon: 'Car', color: '#3B82F6', type: 'gasto' },
  { id: 'cat-ocio', name: 'Ocio y salidas', icon: 'Sparkles', color: '#A855F7', type: 'gasto' },
  { id: 'cat-hogar', name: 'Vivienda y facturas', icon: 'Home', color: '#6366F1', type: 'gasto' },
  { id: 'cat-salud', name: 'Salud y farmacia', icon: 'HeartPulse', color: '#EF4444', type: 'gasto' },
  { id: 'cat-suscripciones', name: 'Suscripciones', icon: 'Tv', color: '#06B6D4', type: 'gasto' },
  { id: 'cat-compras', name: 'Compras y ropa', icon: 'ShoppingBag', color: '#EC4899', type: 'gasto' },
  { id: 'cat-deporte', name: 'Deporte', icon: 'Dumbbell', color: '#84CC16', type: 'gasto' },
  { id: 'cat-estudios', name: 'Estudios', icon: 'GraduationCap', color: '#0EA5E9', type: 'gasto' },
  { id: 'cat-viajes', name: 'Viajes', icon: 'Plane', color: '#14B8A6', type: 'gasto' },
  { id: 'cat-otros-gastos', name: 'Otros gastos', icon: 'CircleDot', color: '#64748B', type: 'gasto' },

  // Ingresos
  { id: 'cat-nomina', name: 'Nómina / sueldo', icon: 'Briefcase', color: '#10B981', type: 'ingreso' },
  { id: 'cat-bizum-recibido', name: 'Bizum recibido', icon: 'Zap', color: '#8B5CF6', type: 'ingreso' },
  { id: 'cat-venta', name: 'Venta 2ª mano', icon: 'Tag', color: '#F59E0B', type: 'ingreso' },
  { id: 'cat-regalo', name: 'Regalo / familia', icon: 'Gift', color: '#EC4899', type: 'ingreso' },
  { id: 'cat-beca', name: 'Beca', icon: 'Award', color: '#0EA5E9', type: 'ingreso' },
  { id: 'cat-otros-ingresos', name: 'Otros ingresos', icon: 'PiggyBank', color: '#14B8A6', type: 'ingreso' },
]

export class SplitWalletDatabase extends Dexie {
  categories!: Table<Category, string>
  transactions!: Table<Transaction, string>
  budgets!: Table<MonthlyBudget, string>
  recurring!: Table<RecurringRule, string>
  goals!: Table<SavingsGoal, string>
  groups!: Table<Group, string>
  groupExpenses!: Table<GroupExpense, string>
  adjuntos!: Table<Adjunto, string>
  groupFixed!: Table<GroupFixed, string>

  constructor() {
    super('SplitWalletDB')

    this.version(1).stores({
      categories: 'id, name, type',
      transactions: 'id, date, type, categoryId, paymentMethod, createdAt',
    })

    this.version(2).stores({
      categories: 'id, name, type',
      transactions: 'id, date, type, categoryId, paymentMethod, createdAt',
      budgets: 'id, monthYear, categoryId',
    })

    // Versión 3: recurrentes, metas de ahorro y grupos compartidos
    this.version(3)
      .stores({
        categories: 'id, name, type',
        transactions: 'id, date, type, categoryId, paymentMethod, createdAt, recurringId, groupExpenseId',
        budgets: 'id, monthYear, categoryId',
        recurring: 'id, nextDate, active',
        goals: 'id, createdAt',
        groups: 'id, createdAt, archived',
        groupExpenses: 'id, groupId, date, createdAt',
      })
      .upgrade(async (tx) => {
        // Añade las categorías nuevas a usuarios que ya tenían la app
        const tabla = tx.table<Category, string>('categories')
        for (const cat of CATEGORIAS_DEFECTO) {
          if (!(await tabla.get(cat.id))) await tabla.add(cat)
        }
      })

    // Versión 4: fotos de tickets
    this.version(4).stores({
      adjuntos: 'id, ownerId, createdAt',
    })

    // Versión 5: gastos fijos de grupo (se sincronizan con la cuenta)
    this.version(5).stores({
      groupFixed: 'id, groupId',
    })
  }
}

export const db = new SplitWalletDatabase()

/** Crea las categorías por defecto si la base de datos está vacía */
export async function inicializarDatosDefecto(): Promise<void> {
  const conteo = await db.categories.count()
  if (conteo === 0) {
    await db.categories.bulkAdd(CATEGORIAS_DEFECTO)
  }
}

/** Genera un identificador único */
export function generarId(prefijo = 'id'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `${prefijo}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`
}
