import { Badges } from '../components/Badges.tsx'
import { BudgetCard } from '../components/BudgetCard.tsx'
import { GoalCard } from '../components/GoalCard.tsx'
import { Simulator } from '../components/Simulator.tsx'
import { PageTitle } from '../components/ui.tsx'
import type { Money } from '../state/useMoney.ts'

export function Goal({
  money,
  onEditGoal,
  onEditBudget,
}: {
  money: Money
  onEditGoal: () => void
  onEditBudget: () => void
}) {
  const { state, today } = money
  const { transactions, goal, settings } = state
  return (
    <>
      <PageTitle title="Goal" />
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        <GoalCard goal={goal} transactions={transactions} today={today} onEdit={onEditGoal} />
        <BudgetCard
          transactions={transactions}
          monthlyBudget={settings.monthlyBudget}
          today={today}
          onEdit={onEditBudget}
        />
        {goal && <Simulator className="lg:col-span-2" goal={goal} transactions={transactions} today={today} />}
        <Badges className="lg:col-span-2" goal={goal} transactions={transactions} today={today} />
      </div>
    </>
  )
}
