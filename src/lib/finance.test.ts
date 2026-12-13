import { describe, expect, it } from 'vitest'
import type { Transaction, TransactionType } from '../types/finance.ts'
import {
  EMPTY_FILTER,
  amountRemaining,
  balanceHistory,
  budgetAlert,
  budgetStats,
  categoryAlert,
  categoryBreakdown,
  currentBalance,
  daysRemaining,
  filterTransactions,
  goalAlert,
  goalProgressPct,
  milestoneBadges,
  noSpendStreak,
  peakBalance,
  smartAlerts,
  sortNewestFirst,
  streakAlert,
  totalReceived,
  totalSpent,
  weekAlert,
  weekStats,
} from './finance.ts'

const TODAY = '2026-12-13'
let nextId = 0

function tx(
  type: TransactionType,
  amount: number,
  date = TODAY,
  category?: string,
  extra: Partial<Transaction> = {},
): Transaction {
  nextId += 1
  return {
    id: `t${nextId}`,
    type,
    amount,
    date,
    category: category ?? (type === 'in' ? 'Pocket Money' : 'Food & Snacks'),
    note: '',
    createdAt: nextId,
    ...extra,
  }
}
const goal = (targetAmount: number, targetDate: string) => ({ title: 'Headphones', targetAmount, targetDate })

describe('totals', () => {
  it('adds money in and money out separately', () => {
    const list = [tx('in', 1200), tx('in', 300), tx('out', 85), tx('out', 120)]
    expect(totalReceived(list)).toBe(1500)
    expect(totalSpent(list)).toBe(205)
    expect(currentBalance(list)).toBe(1295)
  })
  it('does not drift on paise', () => {
    expect(totalSpent([tx('out', 0.1), tx('out', 0.2)])).toBe(0.3)
    expect(currentBalance([tx('in', 0.3), tx('out', 0.1)])).toBe(0.2)
  })
  it('allows a negative balance', () => {
    expect(currentBalance([tx('in', 100), tx('out', 250)])).toBe(-150)
  })
  it('is zero for an empty dataset', () => {
    expect([totalReceived([]), totalSpent([]), currentBalance([])]).toEqual([0, 0, 0])
  })
})

describe('goal progress', () => {
  it('follows balance over target', () => {
    expect(goalProgressPct(500, 2000)).toBe(25)
    expect(amountRemaining(500, 2000)).toBe(1500)
  })
  it('clamps at 0 and 100', () => {
    expect(goalProgressPct(-400, 2000)).toBe(0)
    expect(amountRemaining(-400, 2000)).toBe(2000)
    expect(goalProgressPct(9000, 2000)).toBe(100)
    expect(amountRemaining(9000, 2000)).toBe(0)
  })
  it('does not divide by a zero target', () => {
    expect(goalProgressPct(100, 0)).toBe(0)
  })
  it('counts calendar days to the target', () => {
    expect(daysRemaining(goal(2000, '2027-01-31'), TODAY)).toBe(49)
  })
})

describe('category breakdown', () => {
  it('uses expenses only, largest first', () => {
    const slices = categoryBreakdown([
      tx('in', 10_000),
      tx('out', 25, TODAY, 'Travel'),
      tx('out', 50, TODAY, 'Food & Snacks'),
      tx('out', 25, TODAY, 'Food & Snacks'),
    ])
    expect(slices).toEqual([
      { category: 'Food & Snacks', amount: 75, sharePct: 75 },
      { category: 'Travel', amount: 25, sharePct: 25 },
    ])
  })
  it('breaks ties by name', () => {
    const slices = categoryBreakdown([tx('out', 5, TODAY, 'Travel'), tx('out', 5, TODAY, 'Shopping')])
    expect(slices.map((s) => s.category)).toEqual(['Shopping', 'Travel'])
  })
  it('is empty when nothing was spent', () => {
    expect(categoryBreakdown([tx('in', 100)])).toEqual([])
  })
})

describe('this week', () => {
  it('covers today and exactly the 6 days before it', () => {
    const list = [
      tx('out', 1, '2026-12-13'),
      tx('out', 10, '2026-12-07'),
      tx('out', 100, '2026-12-06'),
      tx('out', 1000, '2026-12-14'),
      tx('in', 50, '2026-12-08'),
    ]
    expect(weekStats(list, TODAY)).toEqual({
      from: '2026-12-07',
      to: TODAY,
      spent: 11,
      received: 50,
      expenseCount: 2,
    })
  })
  it('crosses month and year ends', () => {
    expect(weekStats([tx('out', 5, '2026-12-28')], '2027-01-03').spent).toBe(5)
    expect(weekStats([tx('out', 5, '2026-12-27')], '2027-01-03').spent).toBe(0)
  })
  it('words the alert for no, one and many entries', () => {
    expect(weekAlert([], TODAY)).toBeNull()
    expect(weekAlert([tx('in', 5)], TODAY)?.message).toBe('You spent nothing in the last 7 days.')
    expect(weekAlert([tx('out', 5)], TODAY)?.message).toBe('You spent ₹5 this week across 1 entry.')
    expect(weekAlert([tx('out', 5), tx('out', 1200)], TODAY)?.message).toBe(
      'You spent ₹1,205 this week across 2 entries.',
    )
  })
})

describe('goal alert', () => {
  const saved = [tx('in', 1000)]
  it('gives the daily amount, rounded up', () => {
    expect(goalAlert(saved, goal(2000, '2027-01-31'), TODAY)).toMatchObject({
      tone: 'info',
      message: 'Save ₹21 a day to reach your goal in 49 days.',
    })
  })
  it('uses the singular for one day', () => {
    expect(goalAlert(saved, goal(2000, '2026-12-14'), TODAY).message).toBe(
      'Save ₹1,000 a day to reach your goal in 1 day.',
    )
  })
  it('handles a target date of today', () => {
    expect(goalAlert(saved, goal(2000, TODAY), TODAY).message).toBe(
      'Goal target date is today — you still need ₹1,000.',
    )
  })
  it('handles a target date in the past', () => {
    expect(goalAlert(saved, goal(2000, '2026-12-10'), TODAY).message).toBe(
      'Target date passed 3 days ago — ₹1,000 left. Update your target date!',
    )
  })
  it('celebrates a reached goal even after the date', () => {
    expect(goalAlert(saved, goal(1000, '2026-12-01'), TODAY)).toMatchObject({
      tone: 'success',
      message: 'Goal achieved! You have the full ₹1,000 for Headphones.',
    })
  })
  it('asks for the full target when the balance is negative', () => {
    expect(goalAlert([tx('out', 500)], goal(100, '2026-12-23'), TODAY).message).toContain('Save ₹10 a day')
  })
})

describe('category alert', () => {
  it('ignores money in and matches the verb to the name', () => {
    expect(categoryAlert([tx('in', 9999), tx('out', 45), tx('out', 55, TODAY, 'Travel')])?.message).toBe(
      'Travel is 55% of your spending.',
    )
    expect(categoryAlert([tx('out', 45), tx('out', 35, TODAY, 'Travel'), tx('out', 20, TODAY, 'Other')])).toMatchObject(
      {
        tone: 'info',
        message: 'Food & Snacks are 45% of your spending.',
      },
    )
  })
  it('is absent when nothing was spent', () => {
    expect(categoryAlert([tx('in', 100)])).toBeNull()
  })
})

describe('budget', () => {
  it('moves from on track to caution at 80% and to over past 100%', () => {
    const status = (spent: number) => budgetStats([tx('out', spent)], 1000, TODAY).status
    expect([status(799), status(800), status(1000), status(1001)]).toEqual(['on-track', 'caution', 'caution', 'over'])
  })
  it('counts this calendar month only', () => {
    const list = [tx('out', 10, '2026-12-01'), tx('out', 100, '2026-11-30'), tx('out', 100, '2026-12-14')]
    expect(budgetStats(list, 1000, TODAY)).toMatchObject({ spent: 10, remaining: 990, usedPct: 1 })
  })
  it('reports no status without a cap', () => {
    expect(budgetStats([tx('out', 10)], 0, TODAY).status).toBe('none')
    expect(budgetAlert([tx('out', 10)], 0, TODAY)).toBeNull()
  })
  it('words each alert', () => {
    expect(budgetAlert([tx('out', 1100)], 1000, TODAY)?.message).toBe('You are ₹100 over your ₹1,000 monthly budget.')
    expect(budgetAlert([tx('out', 850)], 1000, TODAY)?.message).toBe(
      'You have used 85% of your ₹1,000 monthly budget. ₹150 left.',
    )
    expect(budgetAlert([tx('out', 650)], 1000, TODAY)?.message).toBe(
      'At this pace you will spend ₹1,550 this month, over your ₹1,000 budget.',
    )
    expect(budgetAlert([tx('out', 100)], 1000, TODAY)).toBeNull()
  })
  it('does not project from the first days of a month', () => {
    expect(budgetAlert([tx('out', 300, '2026-12-02')], 1000, '2026-12-02')).toBeNull()
  })
})

describe('no-spend streak', () => {
  it('counts back from today and ignores money in', () => {
    const list = [tx('out', 5, '2026-12-10'), tx('in', 5, '2026-12-12')]
    expect(noSpendStreak(list, TODAY)).toEqual({ current: 3, longest: 3 })
  })
  it('is zero when money went out today', () => {
    expect(noSpendStreak([tx('out', 5)], TODAY)).toEqual({ current: 0, longest: 0 })
    expect(streakAlert([tx('out', 5)], TODAY)).toBeNull()
  })
  it('remembers an earlier longer run', () => {
    const list = [tx('out', 5, '2026-12-01'), tx('out', 5, '2026-12-08'), tx('out', 5, '2026-12-12')]
    expect(noSpendStreak(list, TODAY)).toEqual({ current: 1, longest: 6 })
  })
  it('starts at the first entry when nothing was ever spent', () => {
    expect(noSpendStreak([tx('in', 5, '2026-12-12')], TODAY).current).toBe(2)
  })
  it('is zero for an empty dataset', () => {
    expect(noSpendStreak([], TODAY)).toEqual({ current: 0, longest: 0 })
  })
  it('changes its wording once the badge is earned', () => {
    expect(streakAlert([tx('out', 5, '2026-12-11')], TODAY)?.message).toBe(
      '2-day no-spend streak. Reach 3 days to earn a badge.',
    )
    expect(streakAlert([tx('out', 5, '2026-12-10')], TODAY)?.message).toBe('3-day no-spend streak. Keep it going!')
  })
})

describe('balanceHistory', () => {
  it('gives the balance at the end of each day', () => {
    const list = [tx('in', 100, '2026-11-01'), tx('out', 30, '2026-12-12'), tx('in', 5), tx('in', 999, '2026-12-14')]
    expect(balanceHistory(list, TODAY, 3)).toEqual([
      { date: '2026-12-11', balance: 100 },
      { date: '2026-12-12', balance: 70 },
      { date: '2026-12-13', balance: 75 },
    ])
    expect(balanceHistory([], TODAY)).toHaveLength(14)
  })
})

describe('badges', () => {
  const unlocked = (list: Transaction[], g = goal(1000, '2027-01-31')) =>
    milestoneBadges(list, g, TODAY)
      .filter((b) => b.unlocked)
      .map((b) => b.id)

  it('unlocks by goal progress', () => {
    expect(unlocked([tx('in', 99), tx('out', 1)])).toEqual([])
    expect(unlocked([tx('in', 500), tx('out', 0.5)])).toEqual(['first-saver', 'goal-25'])
    expect(unlocked([tx('in', 1000), tx('out', 1, '2026-12-13')])).toEqual([
      'first-saver',
      'goal-25',
      'goal-50',
      'goal-75',
    ])
    expect(unlocked([tx('in', 1500), tx('out', 1)])).toContain('goal-100')
  })
  it('keeps First Saver after the money is spent', () => {
    const list = [tx('in', 150, '2026-12-12'), tx('out', 150)]
    expect(peakBalance(list)).toBe(150)
    expect(unlocked(list)).toEqual(['first-saver'])
  })
  it('unlocks the 3-day no-spend badge', () => {
    expect(unlocked([tx('out', 1, '2026-12-10')])).toEqual(['no-spend-3'])
  })
  it('locks goal badges when there is no goal', () => {
    expect(milestoneBadges([tx('in', 500)], null, TODAY).filter((b) => b.unlocked)).toHaveLength(1)
  })
})

describe('smartAlerts', () => {
  it('leads with the goal and the top category', () => {
    const list = [tx('in', 500, '2026-12-01'), tx('out', 100, '2026-12-11')]
    expect(smartAlerts(list, goal(2000, '2027-01-31'), 120, TODAY).map((a) => a.id)).toEqual([
      'goal',
      'category',
      'budget',
      'week',
      'streak',
    ])
  })
  it('is empty with no data and no goal', () => {
    expect(smartAlerts([], null, 0, TODAY)).toEqual([])
  })
})

describe('sorting and filtering', () => {
  const momos = tx('out', 85, '2026-12-10', 'Food & Snacks', { note: 'Momos', createdAt: 1 })
  const bus = tx('out', 20, '2026-12-10', 'Travel', { note: 'Bus', createdAt: 2 })
  const gift = tx('in', 500, '2026-12-01', 'Gift/Allowance', { note: 'From Nani', createdAt: 3 })
  const list = [gift, momos, bus]

  it('sorts by date, then by creation time', () => {
    expect(sortNewestFirst(list)).toEqual([bus, momos, gift])
    expect(list[0]).toBe(gift)
  })
  it('filters by each field', () => {
    const run = (patch: object) => filterTransactions(list, { ...EMPTY_FILTER, ...patch })
    expect(run({})).toHaveLength(3)
    expect(run({ type: 'in' })).toEqual([gift])
    expect(run({ category: 'Travel' })).toEqual([bus])
    expect(run({ from: '2026-12-10' })).toEqual([momos, bus])
    expect(run({ to: '2026-12-01' })).toEqual([gift])
    expect(run({ search: '  MOMO ' })).toEqual([momos])
    expect(run({ search: 'allow' })).toEqual([gift])
    expect(run({ type: 'out', search: 'nani' })).toEqual([])
  })
})
