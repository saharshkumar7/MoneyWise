import { CircleCheck, OctagonAlert, Pencil, TriangleAlert } from 'lucide-react'
import { useRef, useState, type SyntheticEvent } from 'react'
import { budgetStats } from '../lib/finance.ts'
import { formatINR } from '../lib/format.ts'
import { validateBudget } from '../lib/validation.ts'
import type { Transaction } from '../types/finance.ts'
import { focusFirstError } from './focus.ts'
import { Button, Card, CardHeader, Field, Modal, ProgressBar, cn, inputClass } from './ui.tsx'

const STATUS = {
  'on-track': { label: 'On track', icon: CircleCheck, ink: 'text-inflow-ink', bar: 'bg-inflow' },
  caution: { label: 'Caution', icon: TriangleAlert, ink: 'text-amber-800', bar: 'bg-amber-500' },
  over: { label: 'Over budget', icon: OctagonAlert, ink: 'text-outflow-ink', bar: 'bg-outflow' },
}

export function BudgetCard({
  transactions,
  monthlyBudget,
  today,
  onEdit,
  className,
}: {
  transactions: Transaction[]
  monthlyBudget: number
  today: string
  onEdit: () => void
  className?: string
}) {
  const { status, spent, remaining, usedPct } = budgetStats(transactions, monthlyBudget, today)
  if (status === 'none') {
    return (
      <Card className={className} data-testid="budget-card">
        <CardHeader title="Monthly budget">
          <Button className="px-3" onClick={onEdit}>
            Set a budget
          </Button>
        </CardHeader>
        <p className="text-sm text-muted">
          You have spent {formatINR(spent)} this month. Set a cap to get a warning in time.
        </p>
      </Card>
    )
  }
  const { label, icon: Icon, ink, bar } = STATUS[status]
  return (
    <Card className={cn('flex flex-col justify-between gap-4', className)} data-testid="budget-card">
      <CardHeader title="Monthly budget">
        <Button variant="ghost" className="-mr-3 px-3" onClick={onEdit}>
          <Pencil aria-hidden className="size-4" /> Edit budget
        </Button>
      </CardHeader>
      <div>
        <div className="mb-3 flex items-end justify-between gap-3">
          <p className="min-w-0 text-sm text-muted">
            <span className="text-3xl font-medium tracking-tight text-ink">{formatINR(spent)}</span> of{' '}
            {formatINR(monthlyBudget)}
          </p>
          <p
            className={cn('flex shrink-0 items-center gap-1.5 text-sm font-semibold', ink)}
            data-testid="budget-status"
          >
            <Icon aria-hidden className="size-4" />
            {label}
          </p>
        </div>
        <ProgressBar pct={Math.min(100, usedPct)} label="Monthly budget used" className={bar} />
        <p className="mt-3 text-sm text-muted">
          {Math.floor(usedPct)}% used this month ·{' '}
          {remaining < 0 ? `${formatINR(-remaining)} over` : `${formatINR(remaining)} left`}
        </p>
      </div>
    </Card>
  )
}

export function BudgetForm({
  monthlyBudget,
  onSave,
  onClose,
}: {
  monthlyBudget: number
  onSave: (monthlyBudget: number) => void
  onClose: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [raw, setRaw] = useState(monthlyBudget > 0 ? String(monthlyBudget) : '')
  const [submitted, setSubmitted] = useState(false)
  const result = validateBudget(raw)
  const error = submitted && !result.ok ? result.error : undefined

  const submit = (event: SyntheticEvent) => {
    event.preventDefault()
    setSubmitted(true)
    if (result.ok) onSave(result.value)
    else focusFirstError(formRef)
  }

  return (
    <Modal title="Monthly budget" onClose={onClose}>
      <form ref={formRef} noValidate onSubmit={submit} className="space-y-4">
        <Field
          label="Most you want to spend in a month (₹)"
          error={error}
          hint="Leave this blank to remove the budget."
        >
          {(props) => (
            <input
              {...props}
              inputMode="decimal"
              autoComplete="off"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder="2500"
              className={inputClass(Boolean(error))}
            />
          )}
        </Field>
        <Button type="submit" variant="primary" className="w-full">
          Save budget
        </Button>
      </form>
    </Modal>
  )
}
