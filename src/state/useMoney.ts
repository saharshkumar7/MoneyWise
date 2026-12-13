import { useCallback, useEffect, useMemo, useState } from 'react'
import { todayISO } from '../lib/dates.ts'
import {
  STORAGE_KEY,
  createDemoState,
  createEmptyState,
  loadState,
  openStore,
  saveState,
  type LoadStatus,
} from '../lib/storage.ts'
import type { AppState, SavingsGoal, Transaction } from '../types/finance.ts'

const store = openStore(() => window.localStorage)

export type TransactionDraft = Omit<Transaction, 'id' | 'createdAt'>

/** `crypto.randomUUID` is missing on plain-http pages, such as a phone opening the dev server. */
function newId(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

/** Today's local date, refreshed at midnight and whenever the tab comes back. */
function useToday(): string {
  const [today, setToday] = useState(() => todayISO())
  useEffect(() => {
    const refresh = () => setToday(todayISO())
    const timer = setInterval(refresh, 30_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return today
}

export interface Money {
  state: AppState
  today: string
  loadStatus: LoadStatus
  saveFailed: boolean
  add: (draft: TransactionDraft) => void
  update: (id: string, draft: TransactionDraft) => void
  remove: (id: string) => void
  restore: (transaction: Transaction) => void
  setGoal: (goal: SavingsGoal) => void
  setBudget: (monthlyBudget: number) => void
  replaceAll: (state: AppState) => void
  resetDemo: () => void
  clearAll: () => void
}

export function useMoney(): Money {
  const today = useToday()
  const [loaded] = useState(() => loadState(store, todayISO()))
  const [state, setState] = useState(loaded.state)
  const [saveFailed, setSaveFailed] = useState(false)

  // oxlint-disable-next-line react/set-state-in-effect -- only the write itself reveals whether storage works
  useEffect(() => setSaveFailed(!saveState(store, state)), [state])

  // Keep two open tabs in step, so neither overwrites the other with old data.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue !== null) {
        setState(loadState(store, todayISO()).state)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const editEntries = useCallback((edit: (list: Transaction[]) => Transaction[]) => {
    setState((s) => ({ ...s, transactions: edit(s.transactions) }))
  }, [])

  const actions = useMemo(
    () => ({
      add: (draft: TransactionDraft) => {
        const entry = { ...draft, id: newId(), createdAt: Date.now() }
        editEntries((list) => [...list, entry])
      },
      update: (id: string, draft: TransactionDraft) =>
        editEntries((list) => list.map((t) => (t.id === id ? { ...t, ...draft } : t))),
      remove: (id: string) => editEntries((list) => list.filter((t) => t.id !== id)),
      restore: (transaction: Transaction) =>
        editEntries((list) => (list.some((t) => t.id === transaction.id) ? list : [...list, transaction])),
      setGoal: (goal: SavingsGoal) => setState((s) => ({ ...s, goal })),
      setBudget: (monthlyBudget: number) => setState((s) => ({ ...s, settings: { monthlyBudget } })),
      replaceAll: (next: AppState) => setState(next),
      resetDemo: () => setState(createDemoState(todayISO())),
      clearAll: () => setState(createEmptyState()),
    }),
    [editEntries],
  )

  return { state, today, loadStatus: loaded.status, saveFailed, ...actions }
}
