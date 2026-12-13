import type {
  BudgetStatus,
  CategorySlice,
  FilterState,
  MilestoneBadge,
  SavingsGoal,
  SmartAlert,
  Transaction,
  TransactionType,
} from '../types/finance.ts'
import { addDays, daysBetween, daysInMonth, isWithinLast7Days, parseISODate, startOfMonth } from './dates.ts'
import { formatINR, plural } from './format.ts'

/** Adds in paise so 0.1 + 0.2 stays 0.3. */
export function sumAmounts(transactions: readonly Transaction[]): number {
  return transactions.reduce((paise, t) => paise + Math.round(t.amount * 100), 0) / 100
}

const ofType = (transactions: readonly Transaction[], type: TransactionType) =>
  transactions.filter((t) => t.type === type)

export function totalReceived(transactions: readonly Transaction[]): number {
  return sumAmounts(ofType(transactions, 'in'))
}

export function totalSpent(transactions: readonly Transaction[]): number {
  return sumAmounts(ofType(transactions, 'out'))
}

export function currentBalance(transactions: readonly Transaction[]): number {
  return Math.round((totalReceived(transactions) - totalSpent(transactions)) * 100) / 100
}

/** `Map.groupBy` is missing on phones from before 2024. */
export function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const group = groups.get(keyOf(item))
    if (group) group.push(item)
    else groups.set(keyOf(item), [item])
  }
  return groups
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export function goalProgressPct(balance: number, targetAmount: number): number {
  if (targetAmount <= 0) return 0
  return clamp((Math.max(0, balance) / targetAmount) * 100, 0, 100)
}

export function amountRemaining(balance: number, targetAmount: number): number {
  return Math.round(Math.max(0, targetAmount - Math.max(0, balance)) * 100) / 100
}

export function daysRemaining(goal: SavingsGoal, today: string): number {
  return daysBetween(today, goal.targetDate)
}

/** Expense categories only, largest first. Money in never counts towards a share. */
export function categoryBreakdown(transactions: readonly Transaction[]): CategorySlice[] {
  const byCategory = groupBy(ofType(transactions, 'out'), (t) => t.category)
  const total = totalSpent(transactions)
  return [...byCategory]
    .map(([category, entries]) => {
      const amount = sumAmounts(entries)
      return { category, amount, sharePct: (amount / total) * 100 }
    })
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category))
}

export function last7Days(transactions: readonly Transaction[], today: string): Transaction[] {
  return transactions.filter((t) => isWithinLast7Days(t.date, today))
}

export interface WeekStats {
  from: string
  to: string
  spent: number
  received: number
  /** Number of money-out entries. */
  expenseCount: number
}

export function weekStats(transactions: readonly Transaction[], today: string): WeekStats {
  const week = last7Days(transactions, today)
  return {
    from: addDays(today, -6),
    to: today,
    spent: totalSpent(week),
    received: totalReceived(week),
    expenseCount: ofType(week, 'out').length,
  }
}

export interface BudgetStats {
  status: BudgetStatus
  spent: number
  remaining: number
  usedPct: number
  /** Month-end spend if the month continues at the same daily pace. */
  projected: number
}

export function budgetStats(transactions: readonly Transaction[], monthlyBudget: number, today: string): BudgetStats {
  const first = startOfMonth(today)
  const spent = totalSpent(transactions.filter((t) => t.date >= first && t.date <= today))
  const { year, month, day } = parseISODate(today)!
  const projected = Math.round((spent / day) * daysInMonth(year, month))
  if (monthlyBudget <= 0) return { status: 'none', spent, remaining: 0, usedPct: 0, projected }
  const usedPct = (spent / monthlyBudget) * 100
  return {
    status: spent > monthlyBudget ? 'over' : usedPct >= 80 ? 'caution' : 'on-track',
    spent,
    remaining: Math.round((monthlyBudget - spent) * 100) / 100,
    usedPct,
    projected,
  }
}

export interface StreakStats {
  /** Consecutive no-spend days ending today. */
  current: number
  /** Longest run of no-spend days since the first entry. */
  longest: number
}

/** Days before the first entry are unknown, not "no-spend", so counting starts there. */
export function noSpendStreak(transactions: readonly Transaction[], today: string): StreakStats {
  const past = transactions.filter((t) => t.date <= today)
  if (past.length === 0) return { current: 0, longest: 0 }
  const firstDay = past.reduce((min, t) => (t.date < min ? t.date : min), today)
  const spendDays = [...new Set(ofType(past, 'out').map((t) => t.date))].sort()

  let longest = 0
  let runStart = firstDay
  for (const day of spendDays) {
    longest = Math.max(longest, daysBetween(runStart, day))
    runStart = addDays(day, 1)
  }
  const current = daysBetween(runStart, today) + 1
  return { current, longest: Math.max(longest, current) }
}

export interface BalancePoint {
  date: string
  balance: number
}

/** End-of-day balance for each of the last `days` days, today included. */
export function balanceHistory(transactions: readonly Transaction[], today: string, days = 14): BalancePoint[] {
  return Array.from({ length: days }, (_, index) => {
    const date = addDays(today, index - days + 1)
    return { date, balance: currentBalance(transactions.filter((t) => t.date <= date)) }
  })
}

/** Highest end-of-day balance so far. */
export function peakBalance(transactions: readonly Transaction[]): number {
  const byDay = groupBy(transactions, (t) => t.date)
  let balance = 0
  let peak = 0
  for (const day of [...byDay.keys()].sort()) {
    balance += currentBalance(byDay.get(day)!)
    peak = Math.max(peak, balance)
  }
  return Math.round(peak * 100) / 100
}

/** Category names joined with "&" read as plural: "Food & Snacks are", "Travel is". */
export function verbFor(category: string): 'is' | 'are' {
  return category.includes('&') ? 'are' : 'is'
}

export function goalAlert(transactions: readonly Transaction[], goal: SavingsGoal, today: string): SmartAlert {
  const remaining = amountRemaining(currentBalance(transactions), goal.targetAmount)
  const days = daysRemaining(goal, today)
  if (remaining === 0) {
    return {
      id: 'goal',
      tone: 'success',
      message: `Goal achieved! You have the full ${formatINR(goal.targetAmount)} for ${goal.title}.`,
    }
  }
  if (days > 0) {
    const perDay = formatINR(Math.ceil(remaining / days))
    return {
      id: 'goal',
      tone: 'info',
      message: `Save ${perDay} a day to reach your goal in ${plural(days, 'day')}.`,
    }
  }
  if (days === 0) {
    return {
      id: 'goal',
      tone: 'warning',
      message: `Goal target date is today — you still need ${formatINR(remaining)}.`,
    }
  }
  return {
    id: 'goal',
    tone: 'danger',
    message: `Target date passed ${plural(-days, 'day')} ago — ${formatINR(remaining)} left. Update your target date!`,
  }
}

export function categoryAlert(transactions: readonly Transaction[]): SmartAlert | null {
  const top = categoryBreakdown(transactions)[0]
  if (!top) return null
  return {
    id: 'category',
    tone: top.sharePct >= 50 ? 'warning' : 'info',
    message: `${top.category} ${verbFor(top.category)} ${Math.round(top.sharePct)}% of your spending.`,
  }
}

export function weekAlert(transactions: readonly Transaction[], today: string): SmartAlert | null {
  if (transactions.length === 0) return null
  const { spent, expenseCount } = weekStats(transactions, today)
  if (expenseCount === 0) {
    return { id: 'week', tone: 'success', message: 'You spent nothing in the last 7 days.' }
  }
  const entries = expenseCount === 1 ? '1 entry' : `${expenseCount} entries`
  return { id: 'week', tone: 'info', message: `You spent ${formatINR(spent)} this week across ${entries}.` }
}

/** Early in a month one purchase would swing the projection, so wait a few days. */
const MIN_DAYS_TO_PROJECT = 5

export function budgetAlert(
  transactions: readonly Transaction[],
  monthlyBudget: number,
  today: string,
): SmartAlert | null {
  const { status, spent, remaining, usedPct, projected } = budgetStats(transactions, monthlyBudget, today)
  const cap = formatINR(monthlyBudget)
  if (status === 'over') {
    return {
      id: 'budget',
      tone: 'danger',
      message: `You are ${formatINR(-remaining)} over your ${cap} monthly budget.`,
    }
  }
  if (status === 'caution') {
    return {
      id: 'budget',
      tone: 'warning',
      message: `You have used ${Math.floor(usedPct)}% of your ${cap} monthly budget. ${formatINR(remaining)} left.`,
    }
  }
  if (
    status === 'on-track' &&
    spent > 0 &&
    projected > monthlyBudget &&
    parseISODate(today)!.day >= MIN_DAYS_TO_PROJECT
  ) {
    return {
      id: 'budget',
      tone: 'warning',
      message: `At this pace you will spend ${formatINR(projected)} this month, over your ${cap} budget.`,
    }
  }
  return null
}

export function streakAlert(transactions: readonly Transaction[], today: string): SmartAlert | null {
  const { current } = noSpendStreak(transactions, today)
  if (current === 0) return null
  return {
    id: 'streak',
    tone: 'success',
    message: `${current}-day no-spend streak. ${current < 3 ? 'Reach 3 days to earn a badge.' : 'Keep it going!'}`,
  }
}

export function smartAlerts(
  transactions: readonly Transaction[],
  goal: SavingsGoal | null,
  monthlyBudget: number,
  today: string,
): SmartAlert[] {
  return [
    goal && goalAlert(transactions, goal, today),
    categoryAlert(transactions),
    budgetAlert(transactions, monthlyBudget, today),
    weekAlert(transactions, today),
    streakAlert(transactions, today),
  ].filter((alert) => alert !== null)
}

export function milestoneBadges(
  transactions: readonly Transaction[],
  goal: SavingsGoal | null,
  today: string,
): MilestoneBadge[] {
  const progress = goal ? goalProgressPct(currentBalance(transactions), goal.targetAmount) : 0
  return [
    {
      id: 'first-saver',
      title: 'First Saver',
      description: 'Save your first ₹100',
      unlocked: peakBalance(transactions) >= 100,
    },
    ...[25, 50, 75].map((pct) => ({
      id: `goal-${pct}`,
      title: `${pct}% there`,
      description: `Reach ${pct}% of your goal`,
      unlocked: progress >= pct,
    })),
    { id: 'goal-100', title: 'Goal crushed', description: 'Reach 100% of your goal', unlocked: progress >= 100 },
    {
      id: 'no-spend-3',
      title: '3-Day No-Spend',
      description: 'Go 3 days in a row without spending',
      unlocked: noSpendStreak(transactions, today).longest >= 3,
    },
  ]
}

export function sortNewestFirst(transactions: readonly Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
}

export const EMPTY_FILTER: FilterState = { type: 'all', category: 'all', from: '', to: '', search: '' }

export function filterTransactions(transactions: readonly Transaction[], filter: FilterState): Transaction[] {
  const query = filter.search.trim().toLowerCase()
  return transactions.filter(
    (t) =>
      (filter.type === 'all' || t.type === filter.type) &&
      (filter.category === 'all' || t.category === filter.category) &&
      (filter.from === '' || t.date >= filter.from) &&
      (filter.to === '' || t.date <= filter.to) &&
      (query === '' || t.note.toLowerCase().includes(query) || t.category.toLowerCase().includes(query)),
  )
}
