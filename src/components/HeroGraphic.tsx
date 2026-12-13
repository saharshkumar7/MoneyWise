import { useId } from 'react'
import {
  balanceHistory,
  categoryBreakdown,
  currentBalance,
  goalProgressPct,
  sortNewestFirst,
  totalSpent,
} from '../lib/finance.ts'
import { formatRelativeDate } from '../lib/dates.ts'
import { formatINR, formatProgress } from '../lib/format.ts'
import type { AppState } from '../types/finance.ts'
import { CategoryIcon, colorOf } from './categories.tsx'
import { cn } from './ui.tsx'

/** Smooth balance line for the last two weeks, stretched to its container. */
export function BalanceCurve({
  state,
  today,
  dark = false,
  className,
}: {
  state: Pick<AppState, 'transactions'>
  today: string
  dark?: boolean
  className?: string
}) {
  const gradientId = useId()
  const values = balanceHistory(state.transactions, today).map((point) => point.balance)
  const low = Math.min(...values)
  const range = Math.max(...values) - low || 1
  const points = values.map((value, i) => [(i / (values.length - 1)) * 100, 34 - ((value - low) / range) * 28] as const)
  const line = points.reduce((path, [x, y], i) => {
    if (i === 0) return `M${x},${y}`
    const [previousX, previousY] = points[i - 1]
    const middle = (previousX + x) / 2
    return `${path} C${middle},${previousY} ${middle},${y} ${x},${y}`
  }, '')
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className={cn('block w-full', className)} aria-hidden>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#17b26a" stopOpacity="0.38" />
          <stop offset="1" stopColor="#17b26a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L100,40 L0,40 Z`} fill={`url(#${gradientId})`} />
      <path
        d={line}
        fill="none"
        stroke={dark ? '#8ff0b8' : '#0b7a4b'}
        strokeWidth="2.5"
        vectorEffect="non-scaling-stroke"
        strokeLinecap="round"
      />
    </svg>
  )
}

function GoalRing({ pct }: { pct: number }) {
  return (
    <svg viewBox="0 0 48 48" className="size-14 -rotate-90">
      <circle cx="24" cy="24" r="19" fill="none" stroke="#e1ebe5" strokeWidth="7" />
      {pct > 0 && (
        <circle
          cx="24"
          cy="24"
          r="19"
          fill="none"
          stroke="#17b26a"
          strokeWidth="7"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${pct} 100`}
          className="transition-[stroke-dasharray] duration-700"
        />
      )}
    </svg>
  )
}

/** A phone showing the user's own figures. Decorative: everything in it is also on the page as text. */
export function HeroGraphic({ state, today }: { state: AppState; today: string }) {
  const { transactions, goal } = state
  const balance = currentBalance(transactions)
  const slices = categoryBreakdown(transactions)
  const latest = sortNewestFirst(transactions).slice(0, 3)
  const pct = goal ? goalProgressPct(balance, goal.targetAmount) : 0

  return (
    <div aria-hidden className="relative mx-auto h-[516px] w-[430px] select-none" data-testid="hero-graphic">
      {/* Side buttons */}
      <span className="absolute top-32 left-[81px] h-12 w-1 rounded-l bg-neutral-800" />
      <span className="absolute top-36 right-[81px] h-16 w-1 rounded-r bg-neutral-800" />

      <div className="absolute inset-y-0 left-[84px] w-[262px] rounded-[3rem] bg-linear-to-br from-neutral-600 via-neutral-950 to-neutral-700 p-[3px] shadow-[0_40px_80px_-24px_rgb(5_60_35/0.55)]">
        <div className="h-full rounded-[2.85rem] bg-black p-2">
          <div className="relative flex h-full flex-col overflow-hidden rounded-[2.4rem] bg-white">
            <span className="absolute top-2.5 left-1/2 h-6 w-20 -translate-x-1/2 rounded-full bg-black" />
            <div className="px-5 pt-12">
              <p className="text-xs text-muted">Balance</p>
              <p className={cn('font-semibold tracking-tight', balance > 999_999 ? 'text-xl' : 'text-3xl')}>
                {formatINR(balance)}
              </p>
            </div>
            <BalanceCurve state={state} today={today} className="mt-5 h-20 shrink-0" />
            <div className="flex-1 px-4 pt-3">
              <p className="mb-1.5 px-1 text-xs font-semibold">Latest</p>
              {latest.length === 0 && <p className="px-1 text-xs text-muted">Your entries will appear here.</p>}
              {latest.map((entry) => (
                <div key={entry.id} className="flex items-center gap-2.5 px-1 py-[7px]">
                  <span
                    className="flex size-8 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ background: entry.type === 'in' ? '#059669' : colorOf(entry.category) }}
                  >
                    <CategoryIcon category={entry.category} className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">{entry.note || entry.category}</span>
                    <span className="block text-[10px] text-muted">{formatRelativeDate(entry.date, today)}</span>
                  </span>
                  <span className={cn('text-xs font-semibold', entry.type === 'in' && 'text-inflow-ink')}>
                    {entry.type === 'in' ? '+' : '−'}
                    {formatINR(entry.amount)}
                  </span>
                </div>
              ))}
            </div>
            <span className="mx-auto mb-2 h-1 w-24 rounded-full bg-black" />
          </div>
        </div>
      </div>

      {goal && (
        <div className="float-a absolute top-11 right-0 flex items-center gap-3 rounded-3xl bg-white py-3 pr-5 pl-3 shadow-[0_18px_40px_-12px_rgb(5_60_35/0.35)]">
          <GoalRing pct={pct} />
          <div>
            <p className="text-xl font-semibold tracking-tight">{formatProgress(pct)}</p>
            <p className="text-xs text-muted">of your goal</p>
          </div>
        </div>
      )}

      {slices.length > 0 && (
        <div className="float-b absolute bottom-6 left-0 w-48 rounded-3xl bg-white p-4 shadow-[0_18px_40px_-12px_rgb(5_60_35/0.35)]">
          <p className="text-xs text-muted">Where it went</p>
          <p className="truncate text-xl font-semibold tracking-tight">{formatINR(totalSpent(transactions))}</p>
          <div className="mt-2.5 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
            {slices.map((slice) => (
              <span
                key={slice.category}
                className="h-full"
                style={{ width: `${slice.sharePct}%`, background: colorOf(slice.category) }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
