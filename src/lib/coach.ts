import type { CoachInsight, SavingsGoal, Transaction } from '../types/finance.ts'
import { addDays, daysBetween, daysInMonth, formatDate, isWeekend, parseISODate } from './dates.ts'
import {
  amountRemaining,
  budgetStats,
  categoryBreakdown,
  currentBalance,
  daysRemaining,
  goalProgressPct,
  noSpendStreak,
  sumAmounts,
  totalReceived,
  totalSpent,
  verbFor,
  weekStats,
} from './finance.ts'
import { formatINR, formatProgress, plural } from './format.ts'
import { PACE_WINDOW_DAYS, project, recentPace, simulate } from './simulator.ts'

export interface CoachData {
  transactions: readonly Transaction[]
  goal: SavingsGoal | null
  monthlyBudget: number
  today: string
}

const TRIM_PCT = 20
const SMALL_PURCHASE = 100

const CATEGORY_TIPS: Record<string, string> = {
  'Food & Snacks': 'Carry a snack from home on two days each week.',
  Travel: 'Ask about a student pass, or share an auto with a friend.',
  'Books & Study': 'Check the library or a senior before buying new.',
  Entertainment: 'Choose one paid outing a month and make the rest free ones.',
  Shopping: 'Wait two days before buying anything you did not plan.',
  Other: 'Give these entries a clearer category so you can see where they go.',
}

const rupees = (amount: number) => formatINR(Math.round(amount))

/** Expenses from the last 30 days, today included. */
function recentExpenses({ transactions, today }: CoachData): Transaction[] {
  const from = addDays(today, 1 - PACE_WINDOW_DAYS)
  return transactions.filter((t) => t.type === 'out' && t.date >= from && t.date <= today)
}

interface TrimPlan {
  category: string
  spent: number
  saving: number
  daysSooner: number
}

function trimPlan(data: CoachData): TrimPlan | null {
  const top = categoryBreakdown(recentExpenses(data))[0]
  if (!top) return null
  const { transactions, goal, today } = data
  const result = goal && simulate({ transactions, goal, today, trimPct: TRIM_PCT, extraPerDay: 0 })
  return {
    category: top.category,
    spent: top.amount,
    saving: (top.amount * TRIM_PCT) / 100,
    daysSooner: result?.daysSaved ?? 0,
  }
}

interface WeekSplit {
  weekday: number
  weekend: number
}

/** Average spend per weekday and per weekend day. Null until there is a full week to compare. */
export function weekSplit(data: CoachData): WeekSplit | null {
  const expenses = recentExpenses(data)
  if (expenses.length === 0) return null
  const firstEntry = data.transactions.reduce((min, t) => (t.date < min ? t.date : min), data.today)
  const span = Math.min(PACE_WINDOW_DAYS, daysBetween(firstEntry, data.today) + 1)
  if (span < 7) return null
  const weekendDays = Array.from({ length: span }, (_, i) => addDays(data.today, -i)).filter(isWeekend).length
  const weekendSpend = sumAmounts(expenses.filter((t) => isWeekend(t.date)))
  return {
    weekend: weekendSpend / weekendDays,
    weekday: (sumAmounts(expenses) - weekendSpend) / (span - weekendDays),
  }
}

/** What can be spent each day for the rest of the month. Null without a budget. */
export function safeToSpendToday({ transactions, monthlyBudget, today }: CoachData): number | null {
  if (monthlyBudget <= 0) return null
  const { year, month, day } = parseISODate(today)!
  const daysLeft = daysInMonth(year, month) - day + 1
  return Math.max(0, Math.floor(budgetStats(transactions, monthlyBudget, today).remaining / daysLeft))
}

function trimInsight(data: CoachData): CoachInsight | null {
  const plan = trimPlan(data)
  if (!plan) return null
  const sooner = plan.daysSooner > 0 ? ` You would reach your goal ${plural(plan.daysSooner, 'day')} sooner.` : ''
  return {
    id: 'trim',
    tone: 'info',
    title: `Trim ${plan.category} by ${TRIM_PCT}%`,
    body: `You spent ${formatINR(plan.spent)} on ${plan.category} in the last 30 days. Cutting a fifth keeps ${rupees(plan.saving)} a month.${sooner}`,
    action: CATEGORY_TIPS[plan.category],
  }
}

function goalInsight({ transactions, goal, today }: CoachData): CoachInsight {
  if (!goal) {
    return {
      id: 'goal',
      tone: 'info',
      title: 'Give your savings a target',
      body: 'A goal with a date turns into a daily amount you can plan around.',
      action: 'Set a goal in the Goal tab.',
    }
  }
  const balance = currentBalance(transactions)
  const missing = amountRemaining(balance, goal.targetAmount)
  if (missing === 0) {
    return {
      id: 'goal',
      tone: 'success',
      title: `${goal.title} is covered`,
      body: `Your balance covers the full ${formatINR(goal.targetAmount)}.`,
      action: 'Buy it, or set a bigger goal while the habit is strong.',
    }
  }
  const days = daysRemaining(goal, today)
  if (days <= 0) {
    return {
      id: 'goal',
      tone: 'warning',
      title: 'Your goal needs a new date',
      body: `You have reached ${formatProgress(goalProgressPct(balance, goal.targetAmount))}, with ${formatINR(missing)} left to save.`,
      action: 'Edit the goal and pick a date you can reach.',
    }
  }
  const needed = Math.ceil(missing / days)
  const { savedPerDay } = recentPace(transactions, today)
  const projection = project(balance, goal.targetAmount, savedPerDay, today)
  if (projection.date !== null && projection.date <= goal.targetDate) {
    return {
      id: 'goal',
      tone: 'success',
      title: 'Your goal is on track',
      body: `You have been saving about ${rupees(savedPerDay)} a day and need ${formatINR(needed)}. At this pace you finish by ${formatDate(projection.date)}.`,
      action: 'Keep going. Put any extra money in straight away.',
    }
  }
  return {
    id: 'goal',
    tone: 'warning',
    title: 'Your goal needs a faster pace',
    body:
      savedPerDay > 0
        ? `You need ${formatINR(needed)} a day but have been saving about ${rupees(savedPerDay)}.`
        : `You need ${formatINR(needed)} a day, but over the last 30 days you spent as much as you received.`,
    action: 'Try the What-if simulator in the Goal tab to find a plan that fits.',
  }
}

function weekendInsight(data: CoachData): CoachInsight | null {
  const split = weekSplit(data)
  if (!split) return null
  const { weekday, weekend } = split
  const title =
    weekend > weekday * 1.15
      ? 'Weekends cost you more'
      : weekday > weekend * 1.15
        ? 'Weekdays cost you more'
        : 'Your spending is steady all week'
  return {
    id: 'weekend',
    tone: 'info',
    title,
    body: `You spend about ${rupees(weekday)} on a weekday and ${rupees(weekend)} on a weekend day.`,
    action:
      weekend > weekday
        ? 'Decide on a weekend limit on Friday, before plans come up.'
        : 'Plan two no-spend school days this week.',
  }
}

interface SmallPurchases {
  count: number
  total: number
}

function smallPurchases(data: CoachData): SmallPurchases {
  const small = recentExpenses(data).filter((t) => t.amount <= SMALL_PURCHASE)
  return { count: small.length, total: sumAmounts(small) }
}

function smallPurchaseInsight(data: CoachData): CoachInsight | null {
  const { count, total } = smallPurchases(data)
  if (count < 3) return null
  return {
    id: 'small',
    tone: 'warning',
    title: 'Small buys add up',
    body: `${count} purchases of ${formatINR(SMALL_PURCHASE)} or less came to ${formatINR(total)} in the last 30 days.`,
    action: 'Skip one small buy a week and move that money to your goal.',
  }
}

function budgetInsight(data: CoachData): CoachInsight {
  const { transactions, monthlyBudget, today } = data
  const safe = safeToSpendToday(data)
  const { status, spent, remaining } = budgetStats(transactions, monthlyBudget, today)
  if (safe === null) {
    return {
      id: 'budget',
      tone: 'info',
      title: 'Set a monthly budget',
      body: spent > 0 ? `You have spent ${formatINR(spent)} this month so far.` : 'A cap tells you when to slow down.',
      action: 'Add a monthly budget in the Goal tab to get an early warning.',
    }
  }
  if (status === 'over') {
    return {
      id: 'budget',
      tone: 'danger',
      title: 'You are over budget',
      body: `You have spent ${formatINR(-remaining)} more than your ${formatINR(monthlyBudget)} budget this month.`,
      action: 'Stick to essentials until the month ends.',
    }
  }
  return {
    id: 'budget',
    tone: status === 'caution' ? 'warning' : 'success',
    title: `${formatINR(safe)} a day is safe to spend`,
    body: `You have ${formatINR(remaining)} left of your ${formatINR(monthlyBudget)} budget this month.`,
    action: 'Check this number before you buy something.',
  }
}

function habitInsight({ transactions, today }: CoachData): CoachInsight | null {
  if (transactions.length < 5) {
    return {
      id: 'habit',
      tone: 'info',
      title: 'Log a full week',
      body: 'With about a week of entries, the coach can spot your spending patterns.',
      action: 'Add each purchase right after you make it.',
    }
  }
  const { current } = noSpendStreak(transactions, today)
  if (current < 3) return null
  return {
    id: 'habit',
    tone: 'success',
    title: `${current} days without spending`,
    body: 'Each no-spend day moves your goal closer.',
    action: 'See if you can add one more day.',
  }
}

/** Three to five cards, most useful first. */
export function coachInsights(data: CoachData): CoachInsight[] {
  return [
    goalInsight(data),
    trimInsight(data),
    budgetInsight(data),
    smallPurchaseInsight(data),
    weekendInsight(data),
    habitInsight(data),
  ]
    .filter((insight) => insight !== null)
    .slice(0, 5)
}

export const QUICK_QUESTIONS = [
  { id: 'faster', text: 'How do I reach my goal faster?' },
  { id: 'leak', text: 'Where is my money leaking?' },
  { id: 'safe', text: 'How much can I spend today?' },
  { id: 'when', text: 'When do I spend the most?' },
] as const

export type QuestionId = (typeof QUICK_QUESTIONS)[number]['id'] | 'afford' | 'summary'

const QUESTION_PATTERNS: [QuestionId, RegExp][] = [
  ['afford', /\b(afford|buy)\b.*\d/i],
  ['safe', /\b(safe|can i spend|budget|limit)\b/i],
  ['when', /\b(when|weekends?|weekdays?|which days?)\b/i],
  ['leak', /\b(leak\w*|wast\w*|where|most on|categor\w*|cut|spending on)\b/i],
  ['faster', /\b(faster|goal|save more|saving|sooner|target|reach|on track)\b/i],
  ['summary', /\b(summary|summar\w+|balance|how am i|overview|doing)\b/i],
]

const NO_ENTRIES = 'Add a few entries first, and I can answer this from your own numbers.'

function answerFaster(data: CoachData): string {
  if (!data.goal) return 'Set a goal first. Then I can work out a daily amount and what would speed it up.'
  const goal = goalInsight(data)
  const plan = trimPlan(data)
  const trim = plan
    ? ` Your quickest win is ${plan.category}: cutting it by ${TRIM_PCT}% keeps ${rupees(plan.saving)} a month${
        plan.daysSooner > 0 ? ` and gets you there ${plural(plan.daysSooner, 'day')} sooner` : ''
      }.`
    : ''
  return `${goal.body}${trim}`
}

function answerLeak(data: CoachData): string {
  const top = categoryBreakdown(recentExpenses(data))[0]
  if (!top) return NO_ENTRIES
  const { count, total } = smallPurchases(data)
  const small =
    count >= 3
      ? ` Small buys matter too: ${count} of ${formatINR(SMALL_PURCHASE)} or less add up to ${formatINR(total)}.`
      : ''
  return `${top.category} ${verbFor(top.category)} your biggest spend: ${formatINR(top.amount)} in the last 30 days, or ${Math.round(top.sharePct)}% of everything you spent.${small} ${CATEGORY_TIPS[top.category]}`
}

function answerSafe(data: CoachData): string {
  const safe = safeToSpendToday(data)
  if (safe === null) return 'Set a monthly budget in the Goal tab, and I can give you a safe amount for each day.'
  return `${budgetInsight(data).body} ${
    safe > 0
      ? `That is about ${formatINR(safe)} a day until the month ends.`
      : 'Try not to spend more until next month.'
  }`
}

function answerWhen(data: CoachData): string {
  const insight = weekendInsight(data)
  return insight
    ? `${insight.title}. ${insight.body} ${insight.action}`
    : 'I need about a week of entries to compare your days.'
}

function answerAfford(data: CoachData, question: string): string {
  const price = Number(/\d[\d,]*(?:\.\d+)?/.exec(question)?.[0].replaceAll(',', ''))
  const balance = currentBalance(data.transactions)
  if (price > balance) return `Not yet. You have ${formatINR(balance)}, so you are ${formatINR(price - balance)} short.`
  const left = balance - price
  if (!data.goal) return `Yes. You would have ${formatINR(left)} left.`
  const missing = amountRemaining(left, data.goal.targetAmount)
  return missing === 0
    ? `Yes. You would have ${formatINR(left)} left, which still covers ${data.goal.title}.`
    : `You have enough, and would keep ${formatINR(left)}. You would then need ${formatINR(missing)} more for ${data.goal.title}.`
}

function answerSummary({ transactions, today }: CoachData): string {
  if (transactions.length === 0) return NO_ENTRIES
  return `You have received ${formatINR(totalReceived(transactions))} and spent ${formatINR(totalSpent(transactions))}, which leaves ${formatINR(currentBalance(transactions))}. You spent ${formatINR(weekStats(transactions, today).spent)} this week.`
}

/** Answers from the user's own entries, with no network or AI model. */
export function answerOffline(question: string, data: CoachData): string {
  const id = QUESTION_PATTERNS.find(([, pattern]) => pattern.test(question))?.[0]
  switch (id) {
    case 'faster':
      return answerFaster(data)
    case 'leak':
      return answerLeak(data)
    case 'safe':
      return answerSafe(data)
    case 'when':
      return answerWhen(data)
    case 'afford':
      return answerAfford(data, question)
    case 'summary':
      return answerSummary(data)
    case undefined:
      return 'I can answer questions about your goal, spending, budget and balance. Try “Can I afford ₹500?” or one of the suggestions.'
  }
}

/** Figures only, no notes: enough to ground an on-device model in what the dashboard shows. */
export function coachSummary(data: CoachData) {
  const { transactions, goal, monthlyBudget, today } = data
  const balance = currentBalance(transactions)
  const budget = budgetStats(transactions, monthlyBudget, today)
  const pace = recentPace(transactions, today)
  return {
    currency: 'INR',
    today,
    balance,
    totalReceived: totalReceived(transactions),
    totalSpent: totalSpent(transactions),
    spentLast7Days: weekStats(transactions, today).spent,
    averageSavedPerDayLast30Days: Math.round(pace.savedPerDay),
    spendingByCategory: categoryBreakdown(transactions).map(({ category, amount, sharePct }) => ({
      category,
      amount,
      sharePct: Math.round(sharePct),
    })),
    goal: goal && {
      ...goal,
      progressPct: Math.floor(goalProgressPct(balance, goal.targetAmount)),
      amountRemaining: amountRemaining(balance, goal.targetAmount),
      daysRemaining: daysRemaining(goal, today),
    },
    monthlyBudget: monthlyBudget > 0 ? { cap: monthlyBudget, spent: budget.spent, status: budget.status } : null,
    noSpendStreakDays: noSpendStreak(transactions, today).current,
  }
}
