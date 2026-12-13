import { Pencil } from 'lucide-react'
import { amountRemaining, currentBalance, daysRemaining, goalProgressPct } from '../lib/finance.ts'
import { formatDate } from '../lib/dates.ts'
import { formatINR, formatProgress, plural } from '../lib/format.ts'
import type { SavingsGoal, Transaction } from '../types/finance.ts'
import { BalanceCurve } from './HeroGraphic.tsx'
import { Button, Card, CardHeader, EmptyState, ProgressBar, cn } from './ui.tsx'

function timeLeft(days: number): string {
  if (days > 0) return `${plural(days, 'day')} left`
  if (days === 0) return 'Due today'
  return `${plural(-days, 'day')} overdue`
}

export function GoalCard({
  goal,
  transactions,
  today,
  onEdit,
  withHistory = false,
  className,
}: {
  goal: SavingsGoal | null
  transactions: Transaction[]
  today: string
  onEdit: () => void
  /** Fill spare height on desktop with the balance line. */
  withHistory?: boolean
  className?: string
}) {
  if (!goal) {
    return (
      <Card className={className} data-testid="goal-card">
        <CardHeader title="Savings goal" />
        <EmptyState title="No goal yet" body="Pick something to save for and see how much to put aside each day.">
          <Button variant="primary" onClick={onEdit}>
            Set a goal
          </Button>
        </EmptyState>
      </Card>
    )
  }
  const balance = currentBalance(transactions)
  const pct = goalProgressPct(balance, goal.targetAmount)
  return (
    <Card className={cn('card-dark flex flex-col justify-between gap-6', className)} data-testid="goal-card">
      <div>
        <CardHeader title="Savings goal">
          <Button variant="ghost" className="-mr-3 px-4 text-white hover:bg-white/10 hover:text-white" onClick={onEdit}>
            <Pencil aria-hidden className="size-4" /> Edit goal
          </Button>
        </CardHeader>
        <p className="text-white/75 break-words">{goal.title}</p>
      </div>
      {withHistory && (
        <div className="-mx-6 hidden min-h-32 flex-1 flex-col gap-2 lg:flex">
          <p className="px-6 text-sm text-white/75">Balance, last 14 days</p>
          <div className="relative flex-1">
            <BalanceCurve state={{ transactions }} today={today} dark className="absolute inset-0 h-full" />
          </div>
        </div>
      )}
      <div>
        <div className="mb-4 flex items-end justify-between gap-3">
          <p className="min-w-0 text-white/75">
            <span className="text-4xl font-medium tracking-tight text-white" data-testid="goal-saved">
              {formatINR(Math.min(Math.max(0, balance), goal.targetAmount))}
            </span>{' '}
            of {formatINR(goal.targetAmount)}
          </p>
          <p className="text-2xl font-medium text-mint" data-testid="goal-pct">
            {formatProgress(pct)}
          </p>
        </div>
        <ProgressBar
          pct={pct}
          label={`Progress towards ${goal.title}`}
          className="bg-linear-to-r from-[#17b26a] to-mint"
          trackClassName="h-4 bg-white/15"
        />
        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-white/75">Still to save</dt>
            <dd className="mt-0.5 text-lg font-medium">{formatINR(amountRemaining(balance, goal.targetAmount))}</dd>
          </div>
          <div>
            <dt className="text-white/75">Target {formatDate(goal.targetDate)}</dt>
            <dd className="mt-0.5 text-lg font-medium">{timeLeft(daysRemaining(goal, today))}</dd>
          </div>
        </dl>
      </div>
    </Card>
  )
}
