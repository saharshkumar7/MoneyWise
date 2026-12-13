export type TransactionType = 'in' | 'out'

export const IN_CATEGORIES = ['Pocket Money', 'Gift/Allowance', 'Side Hustle'] as const
export const OUT_CATEGORIES = [
  'Food & Snacks',
  'Travel',
  'Books & Study',
  'Entertainment',
  'Shopping',
  'Other',
] as const

export interface Transaction {
  id: string
  /** Local calendar date, `YYYY-MM-DD`. */
  date: string
  type: TransactionType
  category: string
  /** Positive INR value with at most two decimals. */
  amount: number
  note: string
  /** Epoch ms. Breaks ties between entries on the same date. */
  createdAt: number
}

export interface SavingsGoal {
  title: string
  targetAmount: number
  targetDate: string
}

export interface BudgetSettings {
  /** Monthly spending cap in INR. `0` means no cap is set. */
  monthlyBudget: number
}

export interface AppState {
  transactions: Transaction[]
  goal: SavingsGoal | null
  settings: BudgetSettings
  /** True while the fictional demo entries are loaded. */
  isDemo: boolean
}

export type AlertTone = 'success' | 'info' | 'warning' | 'danger'
export type AlertKind = 'goal' | 'category' | 'week' | 'budget' | 'streak'

export interface SmartAlert {
  id: AlertKind
  tone: AlertTone
  message: string
}

export interface CoachInsight {
  id: string
  tone: AlertTone
  title: string
  body: string
  /** The one concrete thing to do next. */
  action: string
}

export interface MilestoneBadge {
  id: string
  title: string
  description: string
  unlocked: boolean
}

export interface FilterState {
  type: 'all' | TransactionType
  /** `'all'` or an exact category name. */
  category: string
  /** Inclusive `YYYY-MM-DD` bounds. An empty string leaves that side open. */
  from: string
  to: string
  search: string
}

export interface CategorySlice {
  category: string
  amount: number
  sharePct: number
}

export type BudgetStatus = 'none' | 'on-track' | 'caution' | 'over'

export type FieldErrors<T extends string> = Partial<Record<T, string>>
export type ValidationResult<V, T extends string> = { ok: true; value: V } | { ok: false; errors: FieldErrors<T> }
