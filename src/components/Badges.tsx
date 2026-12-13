import { Crown, Flame, Flag, Lock, Medal, PiggyBank, Trophy, type LucideIcon } from 'lucide-react'
import { milestoneBadges, noSpendStreak } from '../lib/finance.ts'
import type { SavingsGoal, Transaction } from '../types/finance.ts'
import { Card, CardHeader, Prose, cn } from './ui.tsx'

const ICONS: Record<string, LucideIcon> = {
  'first-saver': PiggyBank,
  'goal-25': Flag,
  'goal-50': Medal,
  'goal-75': Trophy,
  'goal-100': Crown,
  'no-spend-3': Flame,
}

export function Badges({
  transactions,
  goal,
  today,
  className,
}: {
  transactions: Transaction[]
  goal: SavingsGoal | null
  today: string
  className?: string
}) {
  const badges = milestoneBadges(transactions, goal, today)
  const { current, longest } = noSpendStreak(transactions, today)
  return (
    <Card className={className} data-testid="badges">
      <CardHeader title="Streak and milestones">
        <p className="text-sm text-muted">
          {badges.filter((b) => b.unlocked).length} of {badges.length} unlocked
        </p>
      </CardHeader>
      <div className="mb-4 flex items-center gap-3">
        <Flame aria-hidden className={cn('size-9', current > 0 ? 'text-orange-600' : 'text-slate-400')} />
        <div>
          <p className="font-semibold" data-testid="streak">
            <Prose>{`${current}-day no-spend streak`}</Prose>
          </p>
          <p className="text-sm text-muted">Longest so far: {longest === 1 ? '1 day' : `${longest} days`}</p>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {badges.map(({ id, title, description, unlocked }) => {
          const Icon = unlocked ? ICONS[id] : Lock
          return (
            <li
              key={id}
              data-testid={`badge-${id}`}
              data-unlocked={unlocked}
              className={cn('rounded-xl border p-3.5', unlocked ? 'border-emerald-200 bg-emerald-50' : 'border-line')}
            >
              <Icon aria-hidden className={cn('size-5', unlocked ? 'text-inflow-ink' : 'text-slate-400')} />
              <p className={cn('mt-2 text-sm font-semibold', !unlocked && 'text-muted')}>
                <Prose>{title}</Prose>
                <span className="sr-only">{unlocked ? ', unlocked' : ', locked'}</span>
              </p>
              <p className="mt-0.5 text-sm text-muted">{description}</p>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
