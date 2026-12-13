import {
  IN_CATEGORIES,
  OUT_CATEGORIES,
  type FieldErrors,
  type SavingsGoal,
  type Transaction,
  type TransactionType,
  type ValidationResult,
} from '../types/finance.ts'
import { isValidISODate } from './dates.ts'
import { formatINR } from './format.ts'

export const MIN_DATE = '2000-01-01'
export const MAX_GOAL_DATE = '2100-12-31'
export const MAX_AMOUNT = 10_000_000
export const MAX_NOTE_LENGTH = 120
export const MAX_TITLE_LENGTH = 40

/** Raw form values, exactly as typed. */
export interface TransactionInput {
  date: string
  type: TransactionType | ''
  category: string
  amount: string
  note: string
}

export interface GoalInput {
  title: string
  targetAmount: string
  targetDate: string
}

export type TransactionField = keyof TransactionInput
export type GoalField = keyof GoalInput

export function categoriesFor(type: TransactionType): readonly string[] {
  return type === 'in' ? IN_CATEGORIES : OUT_CATEGORIES
}

type AmountResult = { ok: true; value: number } | { ok: false; error: string }

/** Parses a typed rupee amount. Accepts `1500`, `1,500`, `₹99.50`; rejects everything ambiguous. */
export function parseAmount(raw: string): AmountResult {
  const text = raw.trim().replace(/^₹\s*/, '')
  if (text === '') return { ok: false, error: 'Enter an amount.' }
  if (/^[-−]/.test(text)) return { ok: false, error: 'Amount must be more than ₹0. Leave out the minus sign.' }
  if (!/^(\d+|\d{1,3}(,\d{2,3})*,\d{3})?(\.\d*)?$/.test(text) || !/\d/.test(text)) {
    return { ok: false, error: 'Use numbers only, like 150 or 99.50.' }
  }
  if (/\.\d{3,}$/.test(text)) return { ok: false, error: 'Use at most 2 decimal places.' }
  const value = Number(text.replaceAll(',', ''))
  if (value <= 0) return { ok: false, error: 'Amount must be more than ₹0.' }
  if (value > MAX_AMOUNT) return { ok: false, error: `Amount can't be more than ${formatINR(MAX_AMOUNT)}.` }
  return { ok: true, value }
}

function checkDate(value: string, blankMessage: string): string | null {
  if (value.trim() === '') return blankMessage
  if (!isValidISODate(value)) return "That date doesn't exist. Check the day and month."
  return null
}

export function validateTransaction(
  input: TransactionInput,
  today: string,
): ValidationResult<Omit<Transaction, 'id' | 'createdAt'>, TransactionField> {
  const errors: FieldErrors<TransactionField> = {}
  const note = input.note.trim()

  // ISO dates sort correctly as plain strings, so bounds are string comparisons.
  const dateError = checkDate(input.date, 'Pick a date.')
  if (dateError) errors.date = dateError
  else if (input.date > today) errors.date = "Date can't be in the future."
  else if (input.date < MIN_DATE) errors.date = 'Date must be in the year 2000 or later.'

  const type = input.type
  if (type !== 'in' && type !== 'out') errors.type = 'Choose Money in or Money out.'

  if (input.category === '') errors.category = 'Choose a category.'
  else if (type !== '' && !errors.type && !categoriesFor(type).includes(input.category)) {
    errors.category = `Choose a category for ${type === 'in' ? 'money in' : 'money out'}.`
  }

  const amount = parseAmount(input.amount)
  if (!amount.ok) errors.amount = amount.error

  if (note.length > MAX_NOTE_LENGTH) errors.note = `Keep the note under ${MAX_NOTE_LENGTH} characters.`

  if (Object.keys(errors).length > 0 || !amount.ok || type === '') return { ok: false, errors }
  return { ok: true, value: { date: input.date, type, category: input.category, amount: amount.value, note } }
}

export function validateGoal(input: GoalInput): ValidationResult<SavingsGoal, GoalField> {
  const errors: FieldErrors<GoalField> = {}
  const title = input.title.trim()

  if (title === '') errors.title = 'Name what you are saving for.'
  else if (title.length > MAX_TITLE_LENGTH) errors.title = `Keep the name under ${MAX_TITLE_LENGTH} characters.`

  const amount = parseAmount(input.targetAmount)
  if (!amount.ok) errors.targetAmount = amount.error

  // A past date is allowed on purpose: the goal alert tells the user to move it.
  const dateError = checkDate(input.targetDate, 'Pick a target date.')
  if (dateError) errors.targetDate = dateError
  else if (input.targetDate < MIN_DATE || input.targetDate > MAX_GOAL_DATE) {
    errors.targetDate = 'Target date must be between 2000 and 2100.'
  }

  if (Object.keys(errors).length > 0 || !amount.ok) return { ok: false, errors }
  return { ok: true, value: { title, targetAmount: amount.value, targetDate: input.targetDate } }
}

/** A blank budget clears the cap. */
export function validateBudget(raw: string): AmountResult {
  return raw.trim() === '' ? { ok: true, value: 0 } : parseAmount(raw)
}
