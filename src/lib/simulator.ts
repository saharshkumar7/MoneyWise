import type { SavingsGoal, Transaction } from '../types/finance.ts'
import { addDays } from './dates.ts'
import { categoryBreakdown, currentBalance, totalReceived, totalSpent } from './finance.ts'

/** Pocket money usually comes once a month, so a shorter window would swing wildly. */
export const PACE_WINDOW_DAYS = 30
const MAX_PROJECTION_DAYS = 3650
const CHART_STEPS = 30

export interface Pace {
  receivedPerDay: number
  spentPerDay: number
  savedPerDay: number
  topCategory: string | null
  topCategoryPerDay: number
}

/** Daily averages over the last 30 days. Days without entries count as zero. */
export function recentPace(transactions: readonly Transaction[], today: string): Pace {
  const from = addDays(today, 1 - PACE_WINDOW_DAYS)
  const recent = transactions.filter((t) => t.date >= from && t.date <= today)
  const top = categoryBreakdown(recent)[0]
  return {
    receivedPerDay: totalReceived(recent) / PACE_WINDOW_DAYS,
    spentPerDay: totalSpent(recent) / PACE_WINDOW_DAYS,
    savedPerDay: currentBalance(recent) / PACE_WINDOW_DAYS,
    topCategory: top?.category ?? null,
    topCategoryPerDay: (top?.amount ?? 0) / PACE_WINDOW_DAYS,
  }
}

export interface Projection {
  savedPerDay: number
  /** Null when this pace never gets there. */
  days: number | null
  date: string | null
}

export function project(balance: number, target: number, savedPerDay: number, today: string): Projection {
  const missing = target - balance
  let days: number | null = null
  if (missing <= 0) days = 0
  else if (savedPerDay > 0) days = Math.ceil(missing / savedPerDay - 1e-9)
  if (days !== null && days > MAX_PROJECTION_DAYS) days = null
  return { savedPerDay, days, date: days === null ? null : addDays(today, days) }
}

export interface TrajectoryPoint {
  date: string
  current: number
  simulated: number
}

export interface Simulation {
  topCategory: string | null
  current: Projection
  simulated: Projection
  /** Null when today's pace never reaches the goal, so there is nothing to compare with. */
  daysSaved: number | null
  points: TrajectoryPoint[]
}

export interface SimulationInput {
  transactions: readonly Transaction[]
  goal: SavingsGoal
  today: string
  /** Share of the top spending category to cut, 0–100. */
  trimPct: number
  extraPerDay: number
}

export function simulate({ transactions, goal, today, trimPct, extraPerDay }: SimulationInput): Simulation {
  const balance = currentBalance(transactions)
  const pace = recentPace(transactions, today)
  const boost = pace.topCategoryPerDay * (trimPct / 100) + extraPerDay
  const current = project(balance, goal.targetAmount, pace.savedPerDay, today)
  const simulated = project(balance, goal.targetAmount, pace.savedPerDay + boost, today)

  // Show the slower line finishing when it does, but never squash the chart to fit years.
  const horizon = Math.min(365, Math.max(current.days ?? 0, simulated.days ?? 0) || 90)
  const step = Math.max(1, Math.ceil(horizon / CHART_STEPS))
  const savedAfter = (perDay: number, day: number) =>
    Math.round(Math.min(goal.targetAmount, Math.max(0, balance + perDay * day)))
  const points: TrajectoryPoint[] = []
  for (let day = 0; day < horizon + step; day += step) {
    points.push({
      date: addDays(today, day),
      current: savedAfter(current.savedPerDay, day),
      simulated: savedAfter(simulated.savedPerDay, day),
    })
  }

  return {
    topCategory: pace.topCategory,
    current,
    simulated,
    daysSaved: current.days === null || simulated.days === null ? null : current.days - simulated.days,
    points,
  }
}
