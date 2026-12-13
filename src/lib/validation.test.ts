import { describe, expect, it } from 'vitest'
import { parseAmount, validateBudget, validateGoal, validateTransaction, type TransactionInput } from './validation.ts'

const TODAY = '2026-12-13'
const valid: TransactionInput = { date: TODAY, type: 'out', category: 'Travel', amount: '120', note: ' Metro ' }
const errorsFor = (patch: Partial<TransactionInput>) => {
  const result = validateTransaction({ ...valid, ...patch }, TODAY)
  return result.ok ? {} : result.errors
}

describe('parseAmount', () => {
  it.each([
    ['150', 150],
    ['99.50', 99.5],
    ['1,500', 1500],
    ['1,23,456', 123456],
    ['₹ 85', 85],
    [' 5. ', 5],
    ['.5', 0.5],
  ])('accepts %s', (raw, value) => expect(parseAmount(raw)).toEqual({ ok: true, value }))
  it.each([
    '',
    '   ',
    '0',
    '0.00',
    '-5',
    '−5',
    'abc',
    'NaN',
    'Infinity',
    '1e3',
    '12abc',
    '1,5',
    '5 5',
    '.',
    '1.234',
    '10000001',
    '₹',
  ])('rejects "%s"', (raw) => expect(parseAmount(raw).ok).toBe(false))
})

describe('validateTransaction', () => {
  it('returns a clean entry', () => {
    expect(validateTransaction(valid, TODAY)).toEqual({
      ok: true,
      value: { date: TODAY, type: 'out', category: 'Travel', amount: 120, note: 'Metro' },
    })
  })
  it('reports every blank required field at once', () => {
    expect(errorsFor({ date: '', type: '', category: '', amount: '' })).toEqual({
      date: 'Pick a date.',
      type: 'Choose Money in or Money out.',
      category: 'Choose a category.',
      amount: 'Enter an amount.',
    })
  })
  it.each(['2026-02-30', '2026-04-31', '2026-13-01', '13-12-2026'])('rejects the date %s', (date) => {
    expect(errorsFor({ date }).date).toMatch(/doesn't exist/)
  })
  it('rejects future and very old dates', () => {
    expect(errorsFor({ date: '2026-12-14' }).date).toMatch(/future/)
    expect(errorsFor({ date: '1999-12-31' }).date).toMatch(/2000/)
  })
  it('rejects a category from the other type', () => {
    expect(errorsFor({ category: 'Pocket Money' }).category).toMatch(/money out/)
    expect(errorsFor({ type: 'in' }).category).toMatch(/money in/)
  })
  it('limits the note', () => {
    expect(errorsFor({ note: 'x'.repeat(120) })).toEqual({})
    expect(errorsFor({ note: 'x'.repeat(121) }).note).toBeDefined()
  })
})

describe('validateGoal', () => {
  const goal = { title: 'Headphones', targetAmount: '2,000', targetDate: '2027-01-31' }
  it('accepts a goal, including one whose date has passed', () => {
    expect(validateGoal(goal)).toEqual({ ok: true, value: { ...goal, targetAmount: 2000 } })
    expect(validateGoal({ ...goal, targetDate: '2026-01-01' }).ok).toBe(true)
  })
  it('reports field errors', () => {
    expect(validateGoal({ title: ' ', targetAmount: '0', targetDate: '' })).toMatchObject({
      ok: false,
      errors: { title: expect.any(String), targetAmount: expect.any(String), targetDate: 'Pick a target date.' },
    })
    expect(validateGoal({ title: 'x'.repeat(41), targetAmount: '1', targetDate: '2101-01-01' })).toMatchObject({
      ok: false,
      errors: { title: expect.any(String), targetDate: expect.any(String) },
    })
  })
})

describe('validateBudget', () => {
  it('treats blank as no cap', () => {
    expect(validateBudget(' ')).toEqual({ ok: true, value: 0 })
    expect(validateBudget('2500')).toEqual({ ok: true, value: 2500 })
    expect(validateBudget('-1').ok).toBe(false)
  })
})
