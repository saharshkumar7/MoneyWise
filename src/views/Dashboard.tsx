import { Suspense, lazy } from 'react'
import { AlertsPanel } from '../components/AlertsPanel.tsx'
import { BudgetCard } from '../components/BudgetCard.tsx'
import { EntryRow } from '../components/EntryRow.tsx'
import { GoalCard } from '../components/GoalCard.tsx'
import { QuickAdd } from '../components/QuickAdd.tsx'
import { Button, Card, CardHeader, EmptyState, Prose, amountSize, cn } from '../components/ui.tsx'
import { formatRelativeDate, formatShortDate } from '../lib/dates.ts'
import {
  amountRemaining,
  categoryBreakdown,
  currentBalance,
  smartAlerts,
  sortNewestFirst,
  totalReceived,
  totalSpent,
  weekStats,
} from '../lib/finance.ts'
import { formatINR } from '../lib/format.ts'
import type { TransactionInput } from '../lib/validation.ts'
import type { Money } from '../state/useMoney.ts'
import { goTo } from '../state/useRoute.ts'

const CategoryChart = lazy(() => import('../components/CategoryChart.tsx'))

function Stat({
  label,
  value,
  caption,
  testId,
  wideOnMobile = false,
}: {
  label: string
  value: number
  caption: string
  testId: string
  /** Full-width row on phones, with the amount on the right. */
  wideOnMobile?: boolean
}) {
  return (
    <Card
      className={cn(
        'grid content-between gap-x-3 gap-y-2 p-4 sm:p-5',
        wideOnMobile && 'max-lg:col-span-2 max-lg:grid-cols-[1fr_auto] max-lg:items-center max-lg:gap-y-0.5',
      )}
    >
      <h2 className="text-sm font-medium text-muted">{label}</h2>
      <p
        className={cn(
          'min-w-0 self-center font-bold tracking-tight',
          amountSize(formatINR(value)),
          wideOnMobile && 'max-lg:col-start-2 max-lg:row-span-2 max-lg:row-start-1',
        )}
        data-testid={testId}
      >
        {formatINR(value)}
      </p>
      <p className="text-sm text-muted">{caption}</p>
    </Card>
  )
}

const entries = (count: number) => (count === 1 ? '1 entry' : `${count} entries`)

export function Dashboard({
  money,
  onAdd,
  onQuickAdd,
  onEditBudget,
  onEditGoal,
  onShowCategory,
  onLoadDemo,
}: {
  money: Money
  onAdd: () => void
  onQuickAdd: (input: TransactionInput) => void
  onEditBudget: () => void
  onEditGoal: () => void
  onShowCategory: (category: string) => void
  onLoadDemo: () => void
}) {
  const { state, today } = money
  const { transactions, goal, settings } = state
  const balance = currentBalance(transactions)
  const spent = totalSpent(transactions)
  const week = weekStats(transactions, today)
  const slices = categoryBreakdown(transactions)
  const countIn = transactions.filter((t) => t.type === 'in').length
  const recent = sortNewestFirst(transactions).slice(0, 3)
  const toGo = goal && amountRemaining(balance, goal.targetAmount)

  let balanceNote = `From ${entries(transactions.length)}`
  if (transactions.length === 0) balanceNote = 'Add your first entry to get started.'
  else if (balance < 0) balanceNote = 'You have spent more than you received.'
  else if (goal) balanceNote = toGo ? `${formatINR(toGo)} to go for ${goal.title}` : `You can afford ${goal.title}`

  return (
    <>
      <h1 className="sr-only lg:not-sr-only lg:mb-5 lg:text-2xl lg:font-bold lg:tracking-tight">Dashboard</h1>
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <div className="grid min-w-0 grid-cols-2 gap-4 lg:col-span-12 lg:grid-cols-5 lg:gap-5">
          <section className="col-span-2 flex min-w-0 flex-col justify-between gap-3 rounded-2xl bg-ink p-5 text-white">
            <h2 className="text-sm font-medium text-slate-300">Current balance</h2>
            <p className="text-4xl font-bold tracking-tight break-words" data-testid="balance">
              {formatINR(balance)}
            </p>
            <p className="text-sm text-slate-300">
              <Prose>{balanceNote}</Prose>
            </p>
          </section>
          <Stat
            label="Total received"
            value={totalReceived(transactions)}
            caption={entries(countIn)}
            testId="total-received"
          />
          <Stat
            label="Total spent"
            value={spent}
            caption={entries(transactions.length - countIn)}
            testId="total-spent"
          />
          <Stat
            label="This week’s spend"
            value={week.spent}
            caption={`${formatShortDate(week.from)} – ${formatShortDate(week.to)}`}
            testId="week-spent"
            wideOnMobile
          />
        </div>

        <Card className="pb-3 lg:col-span-12">
          <QuickAdd today={today} onFill={onQuickAdd} />
        </Card>

        {/* Two columns on desktop. On phones the wrappers disappear and `order` puts the goal before the chart. */}
        <div className="contents lg:col-span-7 lg:grid lg:min-w-0 lg:grid-rows-[auto_1fr] lg:gap-5">
          <AlertsPanel
            className="order-1 lg:order-none"
            alerts={smartAlerts(transactions, goal, settings.monthlyBudget, today)}
          />
          <Card className="order-3 flex flex-col lg:order-none" data-testid="category-chart">
            <CardHeader title="Spending by category" />
            {slices.length === 0 ? (
              <EmptyState
                title="Nothing spent yet"
                body="Your spending will be split by category here once you add some."
              >
                <Button variant="primary" onClick={onAdd}>
                  Add entry
                </Button>
                {transactions.length === 0 && <Button onClick={onLoadDemo}>Load demo data</Button>}
              </EmptyState>
            ) : (
              <div className="my-auto">
                <Suspense fallback={<div className="h-64" />}>
                  <CategoryChart slices={slices} total={spent} onSelect={onShowCategory} />
                </Suspense>
              </div>
            )}
          </Card>
        </div>

        <div className="contents lg:col-span-5 lg:grid lg:min-w-0 lg:content-start lg:gap-5">
          <GoalCard
            className="order-2 lg:order-none"
            goal={goal}
            transactions={transactions}
            today={today}
            onEdit={onEditGoal}
          />
          <BudgetCard
            className="order-4 lg:order-none"
            transactions={transactions}
            monthlyBudget={settings.monthlyBudget}
            today={today}
            onEdit={onEditBudget}
          />
          <Card className="order-5 lg:order-none">
            <CardHeader title="Recent entries">
              {recent.length > 0 && (
                <Button variant="ghost" className="-mr-3 px-3" onClick={() => goTo('history')}>
                  See all
                </Button>
              )}
            </CardHeader>
            {recent.length === 0 ? (
              <p className="text-sm text-muted">Your latest entries will show up here.</p>
            ) : (
              <ul className="-my-2 divide-y divide-line">
                {recent.map((entry) => (
                  <EntryRow key={entry.id} entry={entry} detail={formatRelativeDate(entry.date, today)} />
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}
