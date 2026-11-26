/**
 * Tipos e Interfaces globales de SplitWallet
 * 
 * Se definen las entidades principales del dominio para garantizar
 * tipado estricto en toda la aplicación (TypeScript).
 */

// Tipo de movimiento: Gasto o Ingreso
export type TransactionType = 'gasto' | 'ingreso'

// Métodos de pago soportados
export type PaymentMethod = 'tarjeta' | 'efectivo' | 'bizum' | 'transferencia' | 'otro'

// Categoría de transacción
export interface Category {
  id: string
  name: string
  icon: string      // Nombre del icono de Lucide (ej. 'Utensils', 'Car', 'Film')
  color: string     // Código HEX de color (ej. '#ef4444')
  type: TransactionType
}

// Transacción personal (Gasto o Ingreso)
export interface Transaction {
  id?: string            // UUID único generado automáticamente
  amount: number         // Importe en euros (siempre positivo)
  type: TransactionType  // 'gasto' o 'ingreso'
  categoryId: string     // Referencia a Category.id
  date: string           // Fecha en formato 'YYYY-MM-DD'
  note?: string          // Nota o concepto opcional (ej. "Cena en pizzería")
  paymentMethod: PaymentMethod // Método de pago empleado
  createdAt: number      // Timestamp unix para ordenación
}

// Resumen financiero de un período
export interface FinancialSummary {
  totalIncome: number
  totalExpense: number
  balance: number
}

// Presupuesto mensual
export interface MonthlyBudget {
  id?: string
  categoryId?: string // null o undefined = Presupuesto global total
  monthYear: string   // 'YYYY-MM'
  limitAmount: number // Límite en euros
}

// Datos calculados para estadísticas
export interface CategoryExpenseStat {
  categoryId: string
  categoryName: string
  color: string
  icon: string
  total: number
  percentage: number
}
