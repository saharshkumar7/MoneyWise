import { describe, expect, it } from 'vitest'
import type { Transaction } from '../types/finance.ts'
import {
  QUICK_QUESTIONS,
  answerOffline,
  coachInsights,
  coachSummary,
  safeToSpendToday,
  weekSplit,
  type CoachData,
} from './coach.ts'
import { addDays } from './dates.ts'
import { createDemoState } from './storage.ts'

/** A Sunday. */
const TODAY = '2026-12-13'
const tx = (type: 'in' | 'out', amount: number, daysAgo = 0, category = 'Travel'): Transaction => ({
  id: `${type}-${amount}-${daysAgo}`,
  type,
  amount,
  date: addDays(TODAY, -daysAgo),
  category: type === 'in' ? 'Pocket Money' : category,
  note: '',
  createdAt: 0,
})
const demoState = createDemoState(TODAY)
const demo: CoachData = {
  transactions: demoState.transactions,
  goal: demoState.goal,
  monthlyBudget: demoState.settings.monthlyBudget,
  today: TODAY,
}
const empty: CoachData = { transactions: [], goal: null, monthlyBudget: 0, today: TODAY }
const card = (data: CoachData, id: string) => coachInsights(data).find((i) => i.id === id)

describe('coachInsights', () => {
  it('gives 3 to 5 complete cards in every situation', () => {
    const cases: CoachData[] = [
      empty,
      demo,
      { ...empty, transactions: [tx('in', 500)] },
      { ...empty, transactions: [tx('out', 500)], goal: demo.goal, monthlyBudget: 100 },
      { ...empty, transactions: [1, 2, 3, 4, 5].map((n) => tx('in', 10, n)), goal: demo.goal, monthlyBudget: 10 },
    ]
    for (const data of cases) {
      const cards = coachInsights(data)
      expect(cards.length).toBeGreaterThanOrEqual(3)
      expect(cards.length).toBeLessThanOrEqual(5)
      for (const c of cards) expect([c.title, c.body, c.action].every(Boolean)).toBe(true)
    }
  })
  it('puts exact rupees on trimming the top category', () => {
    expect(card(demo, 'trim')).toMatchObject({
      title: 'Trim Food & Snacks by 20%',
      body: 'You spent ₹350 on Food & Snacks in the last 30 days. Cutting a fifth keeps ₹70 a month. You would reach your goal 2 days sooner.',
    })
    expect(card({ ...demo, goal: null }, 'trim')?.body).not.toContain('sooner')
  })

  it('judges the goal from the real pace', () => {
    const withGoal = (transactions: Transaction[], targetDate = '2026-12-23') =>
      card({ ...empty, transactions, goal: { title: 'Headphones', targetAmount: 1000, targetDate } }, 'goal')
    expect(card(demo, 'goal')).toMatchObject({ tone: 'success', title: 'Your goal is on track' })
    expect(withGoal([tx('in', 1000)])?.title).toBe('Headphones is covered')
    expect(withGoal([tx('in', 300)], TODAY)?.title).toBe('Your goal needs a new date')
    expect(withGoal([tx('in', 300)])?.body).toBe('You need ₹70 a day but have been saving about ₹10.')
    expect(withGoal([tx('out', 300)])?.body).toContain('you spent as much as you received')
    expect(card(empty, 'goal')?.action).toContain('Set a goal')
  })

  it('covers each budget state', () => {
    const budget = (spent: number, monthlyBudget: number) =>
      card({ ...empty, transactions: spent ? [tx('out', spent)] : [], monthlyBudget }, 'budget')
    expect(budget(0, 0)?.body).toContain('A cap tells you')
    expect(budget(50, 0)?.body).toContain('₹50 this month')
    expect(budget(50, 1000)?.tone).toBe('success')
    expect(budget(850, 1000)?.tone).toBe('warning')
    expect(budget(1100, 1000)?.body).toContain('₹100 more')
  })

  it('celebrates a streak and flags small buys', () => {
    const list = [10, 11, 12, 13, 14].map((n) => tx('out', 10, n))
    const data = { ...empty, transactions: [...list.slice(0, 2), tx('in', 5, 20), tx('in', 6, 21), tx('in', 7, 22)] }
    expect(card(data, 'habit')?.title).toBe('10 days without spending')
    expect(card({ ...empty, transactions: list }, 'small')?.body).toBe(
      '5 purchases of ₹100 or less came to ₹50 in the last 30 days.',
    )
  })
})

describe('weekSplit', () => {
  it('averages over every day, not only days with entries', () => {
    // 14 days back from a Sunday hold 4 weekend days and 10 weekdays.
    expect(weekSplit({ ...empty, transactions: [tx('out', 40, 0), tx('out', 100, 13)] })).toEqual({
      weekend: 10,
      weekday: 10,
    })
  })
  it('waits for a full week', () => {
    expect(weekSplit({ ...empty, transactions: [tx('out', 40, 5)] })).toBeNull()
    expect(weekSplit({ ...empty, transactions: [tx('in', 40, 25)] })).toBeNull()
  })
  it('titles the card by which side is higher', () => {
    const title = (weekendSpend: number, weekdaySpend: number) =>
      answerOffline('When do I spend the most?', {
        ...empty,
        transactions: [tx('out', weekendSpend, 0), tx('out', weekdaySpend, 13)],
      })
    expect(title(400, 10)).toContain('Weekends cost you more')
    expect(title(10, 400)).toContain('Weekdays cost you more')
    expect(title(40, 100)).toContain('steady all week')
  })
})

describe('safeToSpendToday', () => {
  it('spreads what is left over the rest of the month', () => {
    expect(safeToSpendToday({ ...empty, transactions: [tx('out', 50)], monthlyBudget: 1000 })).toBe(50)
    expect(safeToSpendToday({ ...empty, transactions: [tx('out', 2000)], monthlyBudget: 1000 })).toBe(0)
    expect(safeToSpendToday(empty)).toBeNull()
  })
})

describe('answerOffline', () => {
  it('answers each suggested question from the demo figures', () => {
    const answers = QUICK_QUESTIONS.map((q) => answerOffline(q.text, demo))
    expect(answers[0]).toContain('cutting it by 20% keeps ₹70 a month and gets you there 2 days sooner')
    expect(answers[1]).toContain('Food & Snacks are your biggest spend: ₹350')
    expect(answers[2]).toContain('a day until the month ends')
    expect(answers[3]).toContain('on a weekday')
  })
  it('stays helpful with no data', () => {
    const answers = [...QUICK_QUESTIONS.map((q) => q.text), 'What is my balance?'].map((q) => answerOffline(q, empty))
    expect(answers).toEqual([
      expect.stringContaining('Set a goal first'),
      expect.stringContaining('Add a few entries first'),
      expect.stringContaining('Set a monthly budget'),
      expect.stringContaining('about a week of entries'),
      expect.stringContaining('Add a few entries first'),
    ])
  })
  it('skips the trim tip when nothing was spent, and the days when they do not change', () => {
    const goal = { title: 'Pen', targetAmount: 100, targetDate: '2027-01-31' }
    expect(answerOffline('reach my goal', { ...empty, goal })).not.toContain('quickest win')
    expect(answerOffline('reach my goal', { ...empty, goal, transactions: [tx('out', 10)] })).not.toContain('sooner')
  })
  it('checks whether something is affordable', () => {
    const afford = (question: string, goal = demo.goal) => answerOffline(question, { ...demo, goal })
    expect(afford('Can I afford ₹5,000 shoes?')).toBe('Not yet. You have ₹1,051, so you are ₹3,949 short.')
    expect(afford('Can I buy a ₹51 pen?', null)).toBe('Yes. You would have ₹1,000 left.')
    expect(afford('Can I buy a ₹51 pen?')).toContain('need ₹1,000 more for Wireless Headphones')
    expect(afford('Can I buy a ₹51 pen?', { ...demo.goal!, targetAmount: 900 })).toContain('still covers')
  })
  it('reports being over budget, a summary, and what it can do', () => {
    expect(answerOffline('Is it safe to spend?', { ...demo, monthlyBudget: 100 })).toContain('Try not to spend more')
    expect(answerOffline('How am I doing?', demo)).toContain('received ₹2,050 and spent ₹999, which leaves ₹1,051')
    expect(answerOffline('Tell me a joke', demo)).toContain('I can answer questions about')
  })
  it('leaves out small buys when there are few', () => {
    expect(answerOffline('Where is it leaking?', { ...empty, transactions: [tx('out', 500)] })).not.toContain(
      'Small buys',
    )
  })
})

describe('coachSummary', () => {
  it('matches the dashboard and leaves notes out', () => {
    const summary = coachSummary(demo)
    expect(summary).toMatchObject({
      balance: 1051,
      spentLast7Days: 414,
      goal: { progressPct: 52, amountRemaining: 949, daysRemaining: 49 },
      monthlyBudget: { cap: 2500 },
    })
    expect(JSON.stringify(summary)).not.toContain('Nani')
    expect(coachSummary(empty)).toMatchObject({ goal: null, monthlyBudget: null })
  })
})
