import { Suspense, lazy, useId, useState } from 'react'
import { formatDate } from '../lib/dates.ts'
import { formatINR, plural } from '../lib/format.ts'
import { simulate, type Projection } from '../lib/simulator.ts'
import type { SavingsGoal, Transaction } from '../types/finance.ts'
import { Card, CardHeader } from './ui.tsx'

const TrajectoryChart = lazy(() => import('./TrajectoryChart.tsx'))

function Slider({
  label,
  value,
  display,
  max,
  step,
  disabled,
  onChange,
}: {
  label: string
  value: number
  display: string
  max: number
  step: number
  disabled?: boolean
  onChange: (value: number) => void
}) {
  const id = useId()
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <output htmlFor={id} className="shrink-0 font-semibold text-accent">
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={display}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-11 w-full cursor-pointer accent-accent disabled:cursor-not-allowed disabled:opacity-50"
      />
    </div>
  )
}

function Outcome({ label, projection, testId }: { label: string; projection: Projection; testId: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold" data-testid={testId}>
        {projection.date ? formatDate(projection.date) : 'Never at this pace'}
      </dd>
      <dd className="text-sm text-muted">{formatINR(Math.round(projection.savedPerDay))} a day</dd>
    </div>
  )
}

export function Simulator({
  transactions,
  goal,
  today,
  className,
}: {
  transactions: Transaction[]
  goal: SavingsGoal
  today: string
  className?: string
}) {
  const [trimPct, setTrimPct] = useState(20)
  const [extraPerDay, setExtraPerDay] = useState(20)
  const { topCategory, current, simulated, daysSaved, points } = simulate({
    transactions,
    goal,
    today,
    trimPct,
    extraPerDay,
  })

  let headline = 'Move the sliders to find a plan that reaches your goal.'
  if (simulated.days === 0) headline = 'You already have enough for this goal.'
  else if (daysSaved) headline = `You get there ${plural(daysSaved, 'day')} sooner.`
  else if (daysSaved === 0) headline = 'Move a slider to get there sooner.'
  else if (simulated.days !== null) headline = `This plan gets you there in ${plural(simulated.days, 'day')}.`

  return (
    <Card className={className} data-testid="simulator">
      <CardHeader title="What-if simulator" />
      <div className="grid gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-3">
          <Slider
            label={topCategory ? `Trim ${topCategory}` : 'Trim your top category'}
            value={trimPct}
            display={`${trimPct}%`}
            max={60}
            step={5}
            disabled={!topCategory}
            onChange={setTrimPct}
          />
          <Slider
            label="Save extra every day"
            value={extraPerDay}
            display={formatINR(extraPerDay)}
            max={100}
            step={5}
            onChange={setExtraPerDay}
          />
          <div aria-live="polite">
            <p className="text-3xl font-medium tracking-tight" data-testid="days-saved">
              {headline}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              <Outcome label="Current pace" projection={current} testId="current-date" />
              <Outcome label="Your plan" projection={simulated} testId="simulated-date" />
            </dl>
          </div>
        </div>
        <Suspense fallback={<div className="h-72" />}>
          <TrajectoryChart points={points} target={goal.targetAmount} />
        </Suspense>
      </div>
      <p className="mt-4 text-sm text-muted">Your current pace is the average of your last 30 days.</p>
    </Card>
  )
}
