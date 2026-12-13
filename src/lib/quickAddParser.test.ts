import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from './quickAddParser.ts'
import { validateTransaction } from './validation.ts'

/** A Sunday. */
const TODAY = '2026-12-13'
const parse = (text: string) => parseQuickAdd(text, TODAY)!

describe('parseQuickAdd', () => {
  it('reads the two headline examples', () => {
    expect(parse('85 momos snacks yesterday')).toEqual({
      input: { date: '2026-12-12', type: 'out', category: 'Food & Snacks', amount: '85', note: 'momos' },
      amount: 85,
      problem: undefined,
    })
    expect(parse('+500 pocket money today')).toEqual({
      input: { date: TODAY, type: 'in', category: 'Pocket Money', amount: '500', note: '' },
      amount: 500,
      problem: undefined,
    })
  })
  it('returns null for blank text', () => {
    expect(parseQuickAdd('   ', TODAY)).toBeNull()
  })

  it.each([
    ['₹1,250.50 shoes', 1250.5],
    ['rs 40 bus', 40],
    ['bus 40rs', 40],
    ['bus 40/-', 40],
    ['1.5k headphones', 1500],
    ['2 coffees 60', 60],
    ['₹20 for 50 pages', 20],
    ['-85 momos', 85],
    ['momos, 85, today', 85],
  ])('finds the amount in "%s"', (text, amount) => expect(parse(text).amount).toBe(amount))

  it.each([
    ['85 momos', TODAY],
    ['85 momos today', TODAY],
    ['85 momos day before yesterday', '2026-12-11'],
    ['85 momos 3 days ago', '2026-12-10'],
    ['85 momos 2026-12-01', '2026-12-01'],
    ['85 momos 5/12', '2026-12-05'],
    ['85 momos 05-12-26', '2026-12-05'],
    ['85 momos 5/12/2025', '2025-12-05'],
    ['85 momos 5 dec', '2026-12-05'],
    ['85 momos 5th December 2025', '2025-12-05'],
    ['5 dec 2025 momos 85', '2025-12-05'],
    ['85 momos dec 5', '2026-12-05'],
    ['85 momos 28 dec', '2025-12-28'],
    ['85 momos friday', '2026-12-11'],
    ['85 momos sunday', TODAY],
    ['85 momos last sunday', '2026-12-06'],
  ])('finds the date in "%s"', (text, date) => expect(parse(text).input.date).toBe(date))

  it('tells a year from an amount', () => {
    expect(parse('85 momos 5 dec 2025')).toMatchObject({ amount: 85, input: { date: '2025-12-05' } })
    expect(parse('phone 5 dec 2025')).toMatchObject({ amount: 2025, input: { date: '2026-12-05' } })
  })

  it.each([
    ['120 metro', 'out', 'Travel'],
    ['60 notebook for school', 'out', 'Books & Study'],
    ['180 movie', 'out', 'Entertainment'],
    ['149 phone cover', 'out', 'Shopping'],
    ['30 something', 'out', 'Other'],
    ['60 auto to book fair', 'out', 'Travel'],
    ['60 lunch after work', 'out', 'Food & Snacks'],
    ['got 500 from nani', 'in', 'Pocket Money'],
    ['birthday gift 500', 'in', 'Gift/Allowance'],
    ['gift for mom 200', 'out', 'Shopping'],
    ['350 tutoring', 'in', 'Side Hustle'],
    ['+200 pizza refund', 'in', 'Pocket Money'],
  ])('sorts "%s"', (text, type, category) => expect(parse(text).input).toMatchObject({ type, category }))

  it('keeps a clean note', () => {
    expect(parse('spent 85 on momos with friends yesterday').input.note).toBe('momos with friends')
    expect(parse('got 500 from nani').input.note).toBe('nani')
    expect(parse(`85 ${'x'.repeat(200)}`).input.note).toHaveLength(120)
  })

  it('names what is missing or wrong', () => {
    expect(parse('momos yesterday')).toMatchObject({ amount: null, problem: 'Enter an amount.' })
    expect(parse('0 momos').problem).toMatch(/more than ₹0/)
    expect(parse('85 momos tomorrow').problem).toMatch(/future/)
    expect(parse('85 momos 30/2')).toMatchObject({
      input: { date: '' },
      problem: expect.stringMatching(/doesn't exist/),
    })
  })

  it('produces input the form accepts', () => {
    expect(validateTransaction(parse('85 momos snacks yesterday').input, TODAY).ok).toBe(true)
  })
})
