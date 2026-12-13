import type { AppState, Transaction } from '../types/finance.ts'
import { sortNewestFirst } from './finance.ts'
import { readState, serializeState } from './storage.ts'

/** Quotes a value when needed, and stops spreadsheets from running a note as a formula. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export function toCSV(transactions: readonly Transaction[]): string {
  const rows = sortNewestFirst(transactions).map((t) => [
    t.date,
    t.type === 'in' ? 'Money in' : 'Money out',
    csvCell(t.category),
    t.amount.toFixed(2),
    csvCell(t.note),
  ])
  // The byte order mark makes Excel read the file as UTF-8.
  return `﻿${[['Date', 'Type', 'Category', 'Amount (INR)', 'Note'], ...rows].map((r) => r.join(',')).join('\r\n')}\r\n`
}

export function toBackup(state: AppState): string {
  return JSON.stringify(JSON.parse(serializeState(state)), null, 2)
}

export type ImportResult = { ok: true; state: AppState } | { ok: false; error: string }

/** All or nothing: a backup with any broken entry is refused, so nothing goes missing quietly. */
export function parseBackup(text: string, today: string): ImportResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: "This file isn't a JSON backup. Choose a file exported from MoneyWise." }
  }
  const result = readState(raw, today)
  if (!result) return { ok: false, error: "This file isn't a MoneyWise backup. Your data was not changed." }
  if (result.skipped > 0) {
    const items = result.skipped === 1 ? '1 item' : `${result.skipped} items`
    return { ok: false, error: `${items} in this backup can't be read. Your data was not changed.` }
  }
  return { ok: true, state: result.state }
}
