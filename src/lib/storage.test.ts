import { describe, expect, it } from 'vitest'
import { smartAlerts, weekStats } from './finance.ts'
import {
  CORRUPT_BACKUP_KEY,
  STORAGE_KEY,
  createDemoState,
  createEmptyState,
  demoTargetDate,
  loadState,
  openStore,
  readState,
  saveState,
  serializeState,
} from './storage.ts'

const TODAY = '2026-12-13'
function memoryStore(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value
    },
  }
}
const blocked = () => {
  throw new Error('blocked')
}

describe('demo data', () => {
  const demo = createDemoState(TODAY)
  it('is valid by the same rules as typed entries', () => {
    expect(readState(JSON.parse(serializeState(demo)), TODAY)).toEqual({ state: demo, skipped: 0 })
  })
  it('makes the dashboard look alive', () => {
    expect(demo.transactions.length).toBeGreaterThanOrEqual(10)
    expect(weekStats(demo.transactions, TODAY).expenseCount).toBeGreaterThanOrEqual(3)
    const alerts = smartAlerts(demo.transactions, demo.goal, demo.settings.monthlyBudget, TODAY)
    expect(alerts.slice(0, 2).map((a) => a.message)).toEqual([
      'Save ₹20 a day to reach your goal in 49 days.',
      'Food & Snacks are 35% of your spending.',
    ])
  })
  it('targets a 31 January that is still ahead', () => {
    expect(demoTargetDate('2026-12-13')).toBe('2027-01-31')
    expect(demoTargetDate('2027-01-05')).toBe('2027-01-31')
    expect(demoTargetDate('2027-01-25')).toBe('2028-01-31')
  })
})

describe('load and save', () => {
  it('starts a first visit with demo data', () => {
    expect(loadState(memoryStore(), TODAY)).toEqual({ state: createDemoState(TODAY), status: 'new' })
  })
  it('round-trips, including a cleared app', () => {
    const store = memoryStore()
    expect(saveState(store, createEmptyState())).toBe(true)
    expect(loadState(store, TODAY)).toEqual({ state: createEmptyState(), status: 'loaded' })
  })
  it.each(['{oops', 'null', '[]', '{"version":99,"transactions":[]}', '{"version":1}'])(
    'recovers from %s and keeps a copy',
    (raw) => {
      const store = memoryStore({ [STORAGE_KEY]: raw })
      expect(loadState(store, TODAY).status).toBe('unreadable')
      expect(store.data[CORRUPT_BACKUP_KEY]).toBe(raw)
    },
  )
  it('keeps the good entries when some are broken', () => {
    const good = createDemoState(TODAY).transactions[0]
    const bad = [
      null,
      { ...good, id: '' },
      { ...good, id: 'b', amount: -5 },
      { ...good, id: 'c', amount: '5' },
      { ...good, id: 'd', date: '2026-02-30' },
      { ...good, id: 'e', type: 'x' },
      { ...good, id: 'f', note: 5, amount: null },
      good,
    ]
    const raw = JSON.stringify({
      version: 1,
      transactions: [good, ...bad],
      goal: { title: 5 },
      settings: { monthlyBudget: -1 },
    })
    const { state, status } = loadState(memoryStore({ [STORAGE_KEY]: raw }), TODAY)
    expect(status).toBe('repaired')
    expect(state).toEqual({ transactions: [good], goal: null, settings: { monthlyBudget: 0 }, isDemo: false })
    expect(readState(JSON.parse(raw), TODAY)?.skipped).toBe(10)
  })
  it('fills in a missing creation time, goal and settings', () => {
    const { createdAt: _, ...entry } = createDemoState(TODAY).transactions[0]
    expect(readState({ version: 1, transactions: [entry] }, TODAY)).toMatchObject({
      skipped: 0,
      state: { transactions: [{ createdAt: 0 }], goal: null },
    })
    expect(readState({ version: 1, transactions: [], goal: 'x' }, TODAY)?.skipped).toBe(1)
  })
  it('opens even when storage is blocked or full', () => {
    expect(loadState({ getItem: blocked, setItem: blocked }, TODAY).status).toBe('new')
    expect(loadState({ getItem: () => '{oops', setItem: blocked }, TODAY).status).toBe('unreadable')
    const noStore = openStore(blocked)
    expect(loadState(noStore, TODAY).status).toBe('new')
    expect(saveState(noStore, createEmptyState())).toBe(false)
    const store = memoryStore()
    expect(openStore(() => store)).toBe(store)
    expect(saveState({ getItem: () => null, setItem: blocked }, createEmptyState())).toBe(false)
  })
})
