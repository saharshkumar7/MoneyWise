import { describe, expect, it } from 'vitest'
import { parseBackup, toBackup, toCSV } from './portability.ts'
import { createDemoState } from './storage.ts'

const TODAY = '2026-12-13'
const demo = createDemoState(TODAY)

describe('CSV export', () => {
  it('writes a header and one row per entry, newest first', () => {
    const lines = toCSV(demo.transactions).slice(1).trimEnd().split('\r\n')
    expect(lines).toHaveLength(13)
    expect(lines[0]).toBe('Date,Type,Category,Amount (INR),Note')
    expect(lines[1]).toBe('2026-12-11,Money out,Food & Snacks,110.00,Canteen lunch')
    expect(lines[12]).toContain('Money in')
  })
  it('escapes quotes and commas, and disarms formulas', () => {
    const [entry] = demo.transactions
    expect(toCSV([{ ...entry, note: 'a, "b"' }])).toContain('"a, ""b"""')
    expect(toCSV([{ ...entry, note: '=1+1' }])).toContain(",'=1+1\r\n")
  })
})

describe('JSON backup', () => {
  it('round-trips', () => {
    expect(parseBackup(toBackup(demo), TODAY)).toEqual({ ok: true, state: demo })
  })
  it.each(['nope', '[]', '{"version":2,"transactions":[]}'])('refuses %s', (text) => {
    expect(parseBackup(text, TODAY)).toMatchObject({ ok: false, error: expect.stringMatching(/isn't a/) })
  })
  it('refuses the whole file when any entry is broken', () => {
    const broken = { ...demo, transactions: demo.transactions.map((t, i) => (i === 0 ? { ...t, amount: -1 } : t)) }
    expect(parseBackup(toBackup(broken), TODAY)).toMatchObject({ ok: false, error: expect.stringMatching(/^1 item /) })
    const worse = { ...demo, transactions: demo.transactions.map((t) => ({ ...t, date: 'x' })) }
    expect(parseBackup(toBackup(worse), TODAY)).toMatchObject({ ok: false, error: expect.stringMatching(/^12 items /) })
  })
})
