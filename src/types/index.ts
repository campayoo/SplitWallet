/**
 * Tipos e interfaces globales de SplitWallet
 *
 * Entidades del dominio:
 * - Personal: Category, Transaction, MonthlyBudget, RecurringRule, SavingsGoal
 * - Grupos:   Group, GroupMember, GroupExpense
 */

// ---------- PERSONAL ----------

export type TransactionType = 'gasto' | 'ingreso'

export type PaymentMethod = 'tarjeta' | 'efectivo' | 'bizum' | 'transferencia' | 'otro'

export interface Category {
  id: string
  name: string
  icon: string // Nombre del icono de Lucide (ej. 'Utensils')
  color: string // HEX
  type: TransactionType
}

export interface Transaction {
  id?: string
  amount: number // Siempre positivo
  type: TransactionType
  categoryId: string
  date: string // 'YYYY-MM-DD'
  note?: string
  paymentMethod: PaymentMethod
  createdAt: number
  recurringId?: string // Si lo generó una regla recurrente
  groupExpenseId?: string // Si viene de "mi parte" de un gasto de grupo
  original?: ImporteOriginal // Si se pagó en otra moneda
  hasReceipt?: boolean // Tiene foto del ticket (tabla adjuntos)
}

/** Importe pagado en otra moneda: amount guarda ya el valor convertido */
export interface ImporteOriginal {
  amount: number
  currency: string // 'GBP', 'USD'...
  rate: number // 1 unidad de currency = rate en la moneda principal
}

/** Foto de un ticket o factura, guardada aparte para no cargar las listas */
export interface Adjunto {
  id: string
  ownerId: string // id del movimiento o del gasto de grupo
  blob: Blob
  createdAt: number
}

export interface FinancialSummary {
  totalIncome: number
  totalExpense: number
  balance: number
}

export interface MonthlyBudget {
  id?: string
  categoryId?: string // undefined = presupuesto global
  monthYear: string // 'YYYY-MM'
  limitAmount: number
}

export interface CategoryExpenseStat {
  categoryId: string
  categoryName: string
  color: string
  icon: string
  total: number
  percentage: number
}

export type Frequency = 'semanal' | 'mensual' | 'anual'

/** Movimiento que se repite solo (nómina, Netflix, alquiler...) */
export interface RecurringRule {
  id: string
  type: TransactionType
  amount: number
  categoryId: string
  note: string
  paymentMethod: PaymentMethod
  frequency: Frequency
  nextDate: string // Próxima fecha en la que se generará ('YYYY-MM-DD')
  active: boolean
  createdAt: number
}

/** Hucha / objetivo de ahorro */
export interface SavingsGoal {
  id: string
  name: string
  emoji: string
  target: number
  saved: number
  deadline?: string // 'YYYY-MM-DD'
  color: string
  createdAt: number
}

// ---------- GRUPOS ----------

export interface GroupMember {
  id: string
  name: string
}

export interface Group {
  id: string
  name: string
  emoji: string
  color: string
  members: GroupMember[]
  meId: string // Qué miembro soy yo
  createdAt: number
  archived?: boolean
}

export type SplitMode = 'igual' | 'importes' | 'partes'

export interface ExpenseShare {
  memberId: string
  amount: number // Lo que le corresponde pagar a ese miembro
  weight?: number // Nº de partes (solo en modo 'partes')
}

export interface GroupExpense {
  id: string
  groupId: string
  description: string
  amount: number
  paidBy: string // memberId
  splitMode: SplitMode
  shares: ExpenseShare[]
  emoji: string
  date: string // 'YYYY-MM-DD'
  createdAt: number
  isSettlement?: boolean // true = pago para saldar deudas (paidBy paga a shares[0])
  original?: ImporteOriginal
  hasReceipt?: boolean
}

/** Transferencia sugerida para saldar el grupo */
export interface Settlement {
  from: string // memberId que paga
  to: string // memberId que recibe
  amount: number
}
