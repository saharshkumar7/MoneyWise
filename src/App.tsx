import { useCallback, useState } from 'react'
import { BudgetForm } from './components/BudgetCard.tsx'
import { DashboardHero } from './components/DashboardHero.tsx'
import { DataModal } from './components/DataModal.tsx'
import { DemoBanner } from './components/DemoBanner.tsx'
import { EntryForm } from './components/EntryForm.tsx'
import { GoalForm } from './components/GoalForm.tsx'
import { HeroPanel } from './components/HeroPanel.tsx'
import { BottomNav, TopBar } from './components/Navigation.tsx'
import { Toast, type ToastMessage } from './components/Toast.tsx'
import { ConfirmModal } from './components/ui.tsx'
import { EMPTY_FILTER } from './lib/finance.ts'
import { formatINR } from './lib/format.ts'
import type { TransactionInput } from './lib/validation.ts'
import { useMoney } from './state/useMoney.ts'
import { goTo, useRoute } from './state/useRoute.ts'
import type { AppState, FilterState, Transaction } from './types/finance.ts'
import { Coach } from './views/Coach.tsx'
import { Dashboard } from './views/Dashboard.tsx'
import { Goal } from './views/Goal.tsx'
import { History } from './views/History.tsx'

type SimpleDialog = 'goal' | 'budget' | 'data' | 'reset' | 'clear'
type Dialog =
  | { kind: 'entry'; initial: TransactionInput; editing?: Transaction; prefilled?: boolean }
  | { kind: 'import'; state: AppState }
  | { kind: SimpleDialog }

const LOAD_NOTICES = {
  new: null,
  loaded: null,
  repaired: 'Some saved entries could not be read and were left out. A backup copy was kept in this browser.',
  unreadable: 'Your saved data could not be read, so demo data was loaded. A backup copy was kept in this browser.',
}

const PAGE_INTROS = {
  history: { title: 'History', text: 'Every rupee in and out, newest first.' },
  goal: { title: 'Goal', text: 'Your target, your budget and the quickest way there.' },
  coach: { title: 'Coach', text: 'Advice worked out from your own entries.' },
}

export default function App() {
  const money = useMoney()
  const route = useRoute()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [filter, setFilter] = useState<FilterState>(EMPTY_FILTER)
  const [bannerHidden, setBannerHidden] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(() => {
    const text = LOAD_NOTICES[money.loadStatus]
    return text ? { id: 0, text } : null
  })

  const notify = (text: string, onUndo?: () => void) => setToast({ id: Date.now(), text, onUndo })
  const dismissToast = useCallback(() => setToast(null), [])
  const open = (kind: SimpleDialog) => () => setDialog({ kind })
  const close = () => setDialog(null)

  const addEntry = () =>
    setDialog({ kind: 'entry', initial: { date: money.today, type: 'out', category: '', amount: '', note: '' } })
  const editEntry = (entry: Transaction) =>
    setDialog({ kind: 'entry', editing: entry, initial: { ...entry, amount: String(entry.amount) } })
  const deleteEntry = (entry: Transaction) => {
    money.remove(entry.id)
    notify(`Deleted ${entry.note || entry.category}, ${formatINR(entry.amount)}.`, () => money.restore(entry))
  }
  const resetDemo = () => {
    money.resetDemo()
    setFilter(EMPTY_FILTER)
    setBannerHidden(false)
    notify('Demo data loaded.')
  }
  const showCategory = (category: string) => {
    setFilter({ ...EMPTY_FILTER, type: 'out', category })
    goTo('history')
  }

  return (
    <div className="min-h-dvh">
      {money.state.isDemo && !bannerHidden && (
        <DemoBanner onReset={open('reset')} onClear={open('clear')} onDismiss={() => setBannerHidden(true)} />
      )}
      {money.saveFailed && (
        <p role="alert" className="bg-rose-50 px-4 py-3 text-center text-sm font-medium">
          Your browser is blocking storage, so changes will be lost when you close this tab.
        </p>
      )}
      <HeroPanel>
        <TopBar route={route} onAdd={addEntry} onData={open('data')} />
        {route === 'dashboard' ? (
          <DashboardHero state={money.state} today={money.today} onAdd={addEntry} />
        ) : (
          <section aria-label={PAGE_INTROS[route].title} className="pt-4 pb-9 lg:pt-8 lg:pb-14">
            <h1 className="text-[2.6rem] leading-tight font-medium tracking-[-0.035em] lg:text-6xl">
              {PAGE_INTROS[route].title}
            </h1>
            <p className="mt-2 text-neutral-700 lg:text-lg">{PAGE_INTROS[route].text}</p>
          </section>
        )}
      </HeroPanel>
      <main className="mx-auto max-w-[1240px] px-4 pt-5 pb-32 lg:px-8 lg:pt-8 lg:pb-16">
        {route === 'dashboard' && (
          <Dashboard
            money={money}
            onAdd={addEntry}
            onQuickAdd={(initial) => setDialog({ kind: 'entry', initial, prefilled: true })}
            onEditGoal={open('goal')}
            onEditBudget={open('budget')}
            onShowCategory={showCategory}
            onLoadDemo={resetDemo}
          />
        )}
        {route === 'history' && (
          <History
            money={money}
            filter={filter}
            onFilter={setFilter}
            onAdd={addEntry}
            onEdit={editEntry}
            onDelete={deleteEntry}
            onLoadDemo={resetDemo}
          />
        )}
        {route === 'goal' && <Goal money={money} onEditGoal={open('goal')} onEditBudget={open('budget')} />}
        {route === 'coach' && <Coach money={money} />}
      </main>
      <BottomNav route={route} onAdd={addEntry} />
      <Toast toast={toast} onDismiss={dismissToast} />

      {dialog?.kind === 'entry' && (
        <EntryForm
          mode={dialog.editing ? 'edit' : 'add'}
          initial={dialog.initial}
          validateNow={dialog.prefilled}
          today={money.today}
          onClose={close}
          onSave={(draft) => {
            if (dialog.editing) money.update(dialog.editing.id, draft)
            else money.add(draft)
            notify(`${dialog.editing ? 'Saved' : 'Added'} ${formatINR(draft.amount)} for ${draft.category}.`)
            close()
          }}
        />
      )}
      {dialog?.kind === 'goal' && (
        <GoalForm
          goal={money.state.goal}
          today={money.today}
          onClose={close}
          onSave={(goal) => {
            money.setGoal(goal)
            notify('Goal saved.')
            close()
          }}
        />
      )}
      {dialog?.kind === 'budget' && (
        <BudgetForm
          monthlyBudget={money.state.settings.monthlyBudget}
          onClose={close}
          onSave={(monthlyBudget) => {
            money.setBudget(monthlyBudget)
            notify(monthlyBudget > 0 ? 'Budget saved.' : 'Budget removed.')
            close()
          }}
        />
      )}
      {dialog?.kind === 'data' && (
        <DataModal
          state={money.state}
          today={money.today}
          onImport={(state) => setDialog({ kind: 'import', state })}
          onReset={open('reset')}
          onClear={open('clear')}
          onClose={close}
        />
      )}
      {dialog?.kind === 'import' && (
        <ConfirmModal
          title="Import this backup?"
          body={`It has ${dialog.state.transactions.length === 1 ? '1 entry' : `${dialog.state.transactions.length} entries`} and replaces everything in the app now.`}
          confirmLabel="Import"
          onConfirm={() => {
            money.replaceAll(dialog.state)
            setFilter(EMPTY_FILTER)
            notify('Backup imported.')
          }}
          onClose={close}
        />
      )}
      {dialog?.kind === 'reset' && (
        <ConfirmModal
          title="Reset demo data?"
          body="This replaces everything in the app with the demo entries. It can't be undone."
          confirmLabel="Reset"
          onConfirm={resetDemo}
          onClose={close}
        />
      )}
      {dialog?.kind === 'clear' && (
        <ConfirmModal
          title="Clear all data?"
          body="This deletes every entry, your goal and your budget from this browser. It can't be undone."
          confirmLabel="Clear all"
          onConfirm={() => {
            money.clearAll()
            setFilter(EMPTY_FILTER)
            notify('All data cleared.')
          }}
          onClose={close}
        />
      )}
    </div>
  )
}
