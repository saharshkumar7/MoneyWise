import { Suspense, lazy } from 'react'
import { AlertsPanel } from '../components/AlertsPanel.tsx'
import { BudgetCard } from '../components/BudgetCard.tsx'
import { EntryRow } from '../components/EntryRow.tsx'
import { GoalCard } from '../components/GoalCard.tsx'
import { QuickAdd } from '../components/QuickAdd.tsx'
import { Button, Card, CardHeader, EmptyState } from '../components/ui.tsx'
import { formatRelativeDate } from '../lib/dates.ts'
import { categoryBreakdown, smartAlerts, sortNewestFirst, totalSpent } from '../lib/finance.ts'
import type { TransactionInput } from '../lib/validation.ts'
import type { Money } from '../state/useMoney.ts'
import { goTo } from '../state/useRoute.ts'

const CategoryChart = lazy(() => import('../components/CategoryChart.tsx'))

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
  const slices = categoryBreakdown(transactions)
  const recent = sortNewestFirst(transactions).slice(0, 4)

  return (
    <div className="space-y-10 lg:space-y-14">
      {/* Sits across the lower edge of the hero. */}
      <div className="relative z-10 mx-auto -mt-10 max-w-3xl rounded-[1.75rem] bg-white p-4 pb-2 shadow-[0_24px_60px_-20px_rgb(5_60_35/0.35)] sm:p-5 sm:pb-3 lg:-mt-16">
        <QuickAdd today={today} onFill={onQuickAdd} />
      </div>

      <AlertsPanel alerts={smartAlerts(transactions, goal, settings.monthlyBudget, today)} />

      <div className="grid gap-3 lg:grid-cols-12 lg:gap-5">
        {/* Two columns on desktop. On phones the wrappers disappear and `order` puts the goal before the chart. */}
        <div className="contents lg:col-span-7 lg:grid lg:min-w-0 lg:content-start lg:gap-5">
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
                  <CategoryChart slices={slices} total={totalSpent(transactions)} onSelect={onShowCategory} />
                </Suspense>
              </div>
            )}
          </Card>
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

        <div className="contents lg:col-span-5 lg:grid lg:min-w-0 lg:grid-rows-[1fr_auto] lg:gap-5">
          <GoalCard
            className="order-2 lg:order-none"
            goal={goal}
            transactions={transactions}
            today={today}
            onEdit={onEditGoal}
            withHistory
          />
          <BudgetCard
            className="order-4 lg:order-none"
            transactions={transactions}
            monthlyBudget={settings.monthlyBudget}
            today={today}
            onEdit={onEditBudget}
          />
        </div>
      </div>
    </div>
  )
}
