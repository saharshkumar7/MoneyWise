import type { AppState, SavingsGoal, Transaction } from '../types/finance.ts'
import { addDays, daysBetween, makeISO, parseISODate } from './dates.ts'
import { validateGoal, validateTransaction } from './validation.ts'

export const STORAGE_KEY = 'moneywise'
export const CORRUPT_BACKUP_KEY = 'moneywise:unreadable-backup'
export const SCHEMA_VERSION = 1

/** The slice of the Web Storage API used here, so tests can pass a plain object. */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>

/** Even reading `window.localStorage` throws when the browser blocks site data. */
export function openStore(getStore: () => KeyValueStore): KeyValueStore {
  try {
    return getStore()
  } catch {
    return {
      getItem: () => null,
      setItem: () => {
        throw new Error('Storage is blocked')
      },
    }
  }
}

interface SavedFile extends AppState {
  version: number
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const text = (value: unknown) => (typeof value === 'string' ? value : '')
const amountText = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? String(value) : '')

/** Runs untrusted data through the same validator as the entry form. */
export function readTransaction(raw: unknown, today: string): Transaction | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || raw.id === '') return null
  const result = validateTransaction(
    {
      date: text(raw.date),
      type: raw.type === 'in' || raw.type === 'out' ? raw.type : '',
      category: text(raw.category),
      amount: amountText(raw.amount),
      note: text(raw.note),
    },
    // Travelling west can put a just-saved entry one local day ahead. Keep it.
    addDays(today, 1),
  )
  if (!result.ok) return null
  const createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : 0
  return { id: raw.id, createdAt, ...result.value }
}

export function readGoal(raw: unknown): SavingsGoal | null {
  if (!isRecord(raw)) return null
  const result = validateGoal({
    title: text(raw.title),
    targetAmount: amountText(raw.targetAmount),
    targetDate: text(raw.targetDate),
  })
  return result.ok ? result.value : null
}

export interface ReadResult {
  state: AppState
  /** Entries or settings that were unusable and left out. */
  skipped: number
}

/** Returns null when the value is not a MoneyWise file at all. */
export function readState(raw: unknown, today: string): ReadResult | null {
  if (!isRecord(raw) || raw.version !== SCHEMA_VERSION || !Array.isArray(raw.transactions)) return null

  const seen = new Set<string>()
  const transactions: Transaction[] = []
  for (const item of raw.transactions) {
    const transaction = readTransaction(item, today)
    if (!transaction || seen.has(transaction.id)) continue
    seen.add(transaction.id)
    transactions.push(transaction)
  }
  let skipped = raw.transactions.length - transactions.length

  const goal = readGoal(raw.goal)
  if (!goal && raw.goal !== null && raw.goal !== undefined) skipped += 1

  const budget = isRecord(raw.settings) ? raw.settings.monthlyBudget : 0
  const validBudget = typeof budget === 'number' && Number.isFinite(budget) && budget >= 0
  if (!validBudget) skipped += 1

  return {
    state: {
      transactions,
      goal,
      settings: { monthlyBudget: validBudget ? budget : 0 },
      isDemo: raw.isDemo === true,
    },
    skipped,
  }
}

export function serializeState(state: AppState): string {
  const file: SavedFile = { version: SCHEMA_VERSION, ...state }
  return JSON.stringify(file)
}

export type LoadStatus = 'new' | 'loaded' | 'repaired' | 'unreadable'

/** Never throws. Unreadable data is copied aside before anything can overwrite it. */
export function loadState(store: KeyValueStore, today: string): { state: AppState; status: LoadStatus } {
  let raw: string | null
  try {
    raw = store.getItem(STORAGE_KEY)
  } catch {
    return { state: createDemoState(today), status: 'new' }
  }
  if (raw === null) return { state: createDemoState(today), status: 'new' }

  let result: ReadResult | null = null
  try {
    result = readState(JSON.parse(raw), today)
  } catch {
    // Not JSON. Handled below with every other unreadable value.
  }
  if (result?.skipped === 0) return { state: result.state, status: 'loaded' }

  try {
    store.setItem(CORRUPT_BACKUP_KEY, raw)
  } catch {
    // Storage is full or blocked. Opening the app matters more than the backup.
  }
  return result ? { state: result.state, status: 'repaired' } : { state: createDemoState(today), status: 'unreadable' }
}

/** Returns false when the browser refuses to store the data. */
export function saveState(store: KeyValueStore, state: AppState): boolean {
  try {
    store.setItem(STORAGE_KEY, serializeState(state))
    return true
  } catch {
    return false
  }
}

export function createEmptyState(): AppState {
  return { transactions: [], goal: null, settings: { monthlyBudget: 0 }, isDemo: false }
}

/** The next 31 January that leaves a couple of weeks to save. */
export function demoTargetDate(today: string): string {
  const { year } = parseISODate(today)!
  const thisYear = makeISO(year, 1, 31)
  return daysBetween(today, thisYear) >= 14 ? thisYear : makeISO(year + 1, 1, 31)
}

type DemoEntry = [daysAgo: number, type: 'in' | 'out', category: string, amount: number, note: string]

/** Kabir is fictional. Dates are relative to today so "this week" always has data. */
const DEMO_ENTRIES: DemoEntry[] = [
  [13, 'in', 'Pocket Money', 1200, 'Monthly pocket money'],
  [12, 'out', 'Food & Snacks', 85, 'Momos with friends'],
  [11, 'out', 'Travel', 120, 'Metro card top-up'],
  [10, 'out', 'Books & Study', 140, 'Geometry box and notebooks'],
  [9, 'in', 'Gift/Allowance', 500, 'Birthday gift from Nani'],
  [8, 'out', 'Entertainment', 180, 'Movie ticket'],
  [7, 'out', 'Food & Snacks', 60, 'Samosa and chai'],
  [6, 'out', 'Food & Snacks', 95, 'Cold coffee'],
  [5, 'out', 'Travel', 60, 'Auto to tuition'],
  [4, 'in', 'Side Hustle', 350, 'Designed a poster for the school fest'],
  [3, 'out', 'Shopping', 149, 'Phone cover'],
  [2, 'out', 'Food & Snacks', 110, 'Canteen lunch'],
]

export function createDemoState(today: string): AppState {
  return {
    transactions: DEMO_ENTRIES.map(([daysAgo, type, category, amount, note], index) => ({
      id: `demo-${index + 1}`,
      date: addDays(today, -daysAgo),
      type,
      category,
      amount,
      note,
      createdAt: index + 1,
    })),
    goal: { title: 'Wireless Headphones', targetAmount: 2000, targetDate: demoTargetDate(today) },
    settings: { monthlyBudget: 2500 },
    isDemo: true,
  }
}
