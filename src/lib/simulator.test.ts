import { describe, expect, it } from 'vitest'
import type { Transaction } from '../types/finance.ts'
import { project, recentPace, simulate } from './simulator.ts'

const TODAY = '2026-12-13'
const tx = (type: 'in' | 'out', amount: number, date = TODAY, category = 'Travel'): Transaction => ({
  id: `${type}${amount}${date}`,
  type,
  amount,
  date,
  category: type === 'in' ? 'Pocket Money' : category,
  note: '',
  createdAt: 0,
})
const goal = { title: 'Headphones', targetAmount: 2000, targetDate: '2027-01-31' }
const run = (transactions: Transaction[], trimPct = 0, extraPerDay = 0) =>
  simulate({ transactions, goal, today: TODAY, trimPct, extraPerDay })

describe('recentPace', () => {
  it('averages the last 30 days, today included', () => {
    const list = [tx('in', 900, '2026-11-14'), tx('in', 5000, '2026-11-13'), tx('out', 300), tx('out', 9, '2026-12-14')]
    expect(recentPace(list, TODAY)).toEqual({
      receivedPerDay: 30,
      spentPerDay: 10,
      savedPerDay: 20,
      topCategory: 'Travel',
      topCategoryPerDay: 10,
    })
  })
  it('is zero with no entries', () => {
    expect(recentPace([], TODAY)).toMatchObject({ savedPerDay: 0, topCategory: null, topCategoryPerDay: 0 })
  })
})

describe('project', () => {
  it('rounds up to the day the goal is met', () => {
    expect(project(0, 100, 30, TODAY)).toMatchObject({ days: 4, date: '2026-12-17' })
    expect(project(0, 100, 25, TODAY).days).toBe(4)
    expect(project(0, 0.3, 0.1, TODAY).days).toBe(3)
  })
  it('handles goals already met and paces that never get there', () => {
    expect(project(100, 100, -5, TODAY)).toMatchObject({ days: 0, date: TODAY })
    expect(project(0, 100, 0, TODAY)).toMatchObject({ days: null, date: null })
    expect(project(0, 1_000_000, 1, TODAY).days).toBeNull()
  })
})

describe('simulate', () => {
  // Saves ₹20 a day, spends ₹10 a day on Travel, and has ₹600.
  const list = [tx('in', 900), tx('out', 300)]

  it('matches today’s pace when nothing is changed', () => {
    const result = run(list)
    expect(result.current.days).toBe(70)
    expect(result.daysSaved).toBe(0)
    expect(result.points.every((p) => p.current === p.simulated)).toBe(true)
  })
  it('counts the trimmed category and the extra savings', () => {
    const result = run(list, 50, 10)
    expect(result.simulated).toMatchObject({ savedPerDay: 35, days: 40, date: '2027-01-22' })
    expect(result.daysSaved).toBe(30)
  })
  it('draws both lines from the balance up to the target', () => {
    const { points } = run(list, 50, 10)
    expect(points[0]).toEqual({ date: TODAY, current: 600, simulated: 600 })
    expect(points.at(-1)).toMatchObject({ current: 2000, simulated: 2000 })
    expect(points.length).toBeLessThanOrEqual(32)
  })
  it('has no comparison when the current pace never arrives', () => {
    const overspending = [tx('in', 100), tx('out', 400)]
    expect(run(overspending)).toMatchObject({ daysSaved: null, simulated: { days: null } })
    expect(run(overspending).points[0].current).toBe(0)
    expect(run(overspending, 0, 100)).toMatchObject({ daysSaved: null, simulated: { days: 26 } })
  })
})
