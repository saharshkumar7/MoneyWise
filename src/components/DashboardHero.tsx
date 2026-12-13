import { ArrowRight, Plus } from 'lucide-react'
import { amountRemaining, currentBalance, totalReceived, totalSpent, weekStats } from '../lib/finance.ts'
import { formatShortDate } from '../lib/dates.ts'
import { formatINR } from '../lib/format.ts'
import { goTo } from '../state/useRoute.ts'
import type { AppState } from '../types/finance.ts'
import { BalanceCurve, HeroGraphic } from './HeroGraphic.tsx'
import { Button, cn } from './ui.tsx'

function headline({ transactions, goal }: AppState): string {
  const balance = currentBalance(transactions)
  if (transactions.length === 0) return 'Small savings, big plans.'
  if (balance < 0) return `You are ${formatINR(-balance)} in the red.`
  if (!goal) return `${formatINR(balance)} saved so far.`
  const missing = amountRemaining(balance, goal.targetAmount)
  return missing === 0 ? `You can afford ${goal.title}.` : `${formatINR(missing)} away from ${goal.title}.`
}

function Figure({ label, value, caption, testId }: { label: string; value: number; caption?: string; testId: string }) {
  const text = formatINR(value)
  return (
    <div className="min-w-0">
      <dt className="text-sm text-neutral-700">{label}</dt>
      <dd
        data-testid={testId}
        className={cn('mt-0.5 font-semibold tracking-tight', text.length > 10 ? 'text-xl' : 'text-[1.75rem] leading-9')}
      >
        {text}
      </dd>
      {caption && <dd className="text-sm text-neutral-700">{caption}</dd>}
    </div>
  )
}

export function DashboardHero({ state, today, onAdd }: { state: AppState; today: string; onAdd: () => void }) {
  const { transactions } = state
  const week = weekStats(transactions, today)
  const title = headline(state)
  return (
    <section
      aria-label="Overview"
      className="lg:grid lg:grid-cols-[minmax(0,1fr)_430px] lg:items-center lg:gap-10 lg:pt-1 lg:pb-24"
    >
      <div className="pt-5 lg:pt-0">
        <h1
          className={cn(
            'font-medium tracking-[-0.035em] text-balance break-words',
            title.length > 46 ? 'text-4xl/[1.06] lg:text-5xl/[1.06]' : 'text-[2.6rem]/[1.06] lg:text-[4.25rem]/[1.04]',
          )}
        >
          {title}
        </h1>
        <p className="mt-4 max-w-md text-base text-neutral-700 lg:text-lg">
          Track your pocket money, set a goal and see what to save each day.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button variant="primary" className="min-h-12 px-6" onClick={onAdd}>
            <Plus aria-hidden className="size-4" /> Add entry
          </Button>
          <Button className="min-h-12 px-6 ring-0" onClick={() => goTo('goal')}>
            {state.goal ? 'Reach it sooner' : 'Set a goal'} <ArrowRight aria-hidden className="size-4" />
          </Button>
        </div>
        <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 lg:mt-10 lg:flex lg:flex-wrap lg:gap-x-6 xl:gap-x-10">
          <Figure label="Current balance" value={currentBalance(transactions)} testId="balance" />
          <Figure label="Total received" value={totalReceived(transactions)} testId="total-received" />
          <Figure label="Total spent" value={totalSpent(transactions)} testId="total-spent" />
          <Figure
            label="This week’s spend"
            value={week.spent}
            caption={`${formatShortDate(week.from)} – ${formatShortDate(week.to)}`}
            testId="week-spent"
          />
        </dl>
      </div>
      <div className="hidden lg:block">
        <HeroGraphic state={state} today={today} />
      </div>
      {/* Phones get the balance line on its own, running edge to edge. */}
      <div className="-mx-4 mt-4 pb-12 lg:hidden">
        {transactions.length > 0 && <BalanceCurve state={state} today={today} className="h-28" />}
      </div>
    </section>
  )
}
