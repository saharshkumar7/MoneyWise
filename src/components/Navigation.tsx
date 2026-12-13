import { Database, LayoutDashboard, Plus, ReceiptText, Sparkles, Target } from 'lucide-react'
import { goTo, type Route } from '../state/useRoute.ts'
import { Button, IconButton, cn } from './ui.tsx'

const ITEMS = [
  { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { route: 'history', label: 'History', icon: ReceiptText },
  { route: 'goal', label: 'Goal', icon: Target },
  { route: 'coach', label: 'Coach', icon: Sparkles },
] as const

interface NavProps {
  route: Route
  onAdd: () => void
  onData: () => void
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-8" />
      <span className="text-lg font-bold tracking-tight">MoneyWise</span>
    </div>
  )
}

export function Sidebar({ route, onAdd, onData }: NavProps) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-white p-5 lg:flex">
      <Brand />
      <Button variant="primary" className="mt-7" onClick={onAdd}>
        <Plus aria-hidden className="size-4" /> Add entry
      </Button>
      <nav aria-label="Main" className="mt-5 space-y-1">
        {ITEMS.map(({ route: to, label, icon: Icon }) => (
          <button
            key={to}
            type="button"
            aria-current={route === to ? 'page' : undefined}
            onClick={() => goTo(to)}
            className={cn(
              'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium',
              route === to ? 'bg-accent-soft font-semibold text-accent' : 'text-muted hover:bg-slate-50 hover:text-ink',
            )}
          >
            <Icon aria-hidden className="size-5" />
            {label}
          </button>
        ))}
      </nav>
      <Button variant="ghost" className="mt-auto justify-start px-3" onClick={onData}>
        <Database aria-hidden className="size-5" /> Your data
      </Button>
    </aside>
  )
}

export function MobileHeader({ onData }: { onData: () => void }) {
  return (
    <header className="flex items-center justify-between border-b border-line bg-white px-4 py-2 lg:hidden">
      <Brand />
      <IconButton label="Your data" onClick={onData} className="-mr-2">
        <Database className="size-5" />
      </IconButton>
    </header>
  )
}

export function BottomNav({ route, onAdd }: Omit<NavProps, 'onData'>) {
  const item = ({ route: to, label, icon: Icon }: (typeof ITEMS)[number]) => (
    <button
      key={to}
      type="button"
      aria-current={route === to ? 'page' : undefined}
      onClick={() => goTo(to)}
      className={cn(
        'flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium',
        route === to ? 'font-semibold text-accent' : 'text-muted',
      )}
    >
      <Icon aria-hidden className="size-5" />
      {label}
    </button>
  )
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 items-center border-t border-line bg-white pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      {ITEMS.slice(0, 2).map(item)}
      <button
        type="button"
        onClick={onAdd}
        className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-accent"
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-accent text-white">
          <Plus aria-hidden className="size-5" />
        </span>
        Add
      </button>
      {ITEMS.slice(2).map(item)}
    </nav>
  )
}
