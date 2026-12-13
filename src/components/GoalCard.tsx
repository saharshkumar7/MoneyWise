import { Pencil } from 'lucide-react'
import { amountRemaining, currentBalance, daysRemaining, goalProgressPct } from '../lib/finance.ts'
import { formatDate } from '../lib/dates.ts'
import { formatINR, formatProgress, plural } from '../lib/format.ts'
import type { SavingsGoal, Transaction } from '../types/finance.ts'
import { Button, Card, CardHeader, EmptyState, ProgressBar, Prose } from './ui.tsx'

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
  className,
}: {
  goal: SavingsGoal | null
  transactions: Transaction[]
  today: string
  onEdit: () => void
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
    <Card className={className} data-testid="goal-card">
      <CardHeader title="Savings goal">
        <Button variant="ghost" className="-mr-3 px-3" onClick={onEdit}>
          <Pencil aria-hidden className="size-4" /> Edit goal
        </Button>
      </CardHeader>
      <p className="font-medium break-words">
        <Prose>{goal.title}</Prose>
      </p>
      <div className="mt-1 mb-3 flex items-end justify-between gap-3">
        <p className="min-w-0 text-sm text-muted">
          <span className="text-2xl font-bold text-ink" data-testid="goal-saved">
            {formatINR(Math.min(Math.max(0, balance), goal.targetAmount))}
          </span>{' '}
          of {formatINR(goal.targetAmount)}
        </p>
        <p className="font-semibold text-inflow-ink" data-testid="goal-pct">
          {formatProgress(pct)}
        </p>
      </div>
      <ProgressBar pct={pct} label={`Progress towards ${goal.title}`} />
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-muted">Still to save</dt>
          <dd className="font-semibold">{formatINR(amountRemaining(balance, goal.targetAmount))}</dd>
        </div>
        <div>
          <dt className="text-muted">Target {formatDate(goal.targetDate)}</dt>
          <dd className="font-semibold">{timeLeft(daysRemaining(goal, today))}</dd>
        </div>
      </dl>
    </Card>
  )
}
