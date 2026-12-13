import { Database, LayoutGrid, MessageCircle, Plus, ReceiptText, Target } from 'lucide-react'
import { goTo, type Route } from '../state/useRoute.ts'
import { Button, IconButton, cn } from './ui.tsx'

const ITEMS = [
  { route: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { route: 'history', label: 'History', icon: ReceiptText },
  { route: 'goal', label: 'Goal', icon: Target },
  { route: 'coach', label: 'Coach', icon: MessageCircle },
] as const

interface NavProps {
  route: Route
  onAdd: () => void
  onData: () => void
}

export function TopBar({ route, onAdd, onData }: NavProps) {
  return (
    <header className="flex items-center justify-between gap-4 py-3 lg:py-5">
      <div className="flex items-center gap-2.5 lg:w-60">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-9" />
        <span className="text-xl font-semibold tracking-tight">MoneyWise</span>
      </div>
      <nav aria-label="Main" className="hidden gap-1 rounded-full bg-white/60 p-1 lg:flex">
        {ITEMS.map(({ route: to, label }) => (
          <button
            key={to}
            type="button"
            aria-current={route === to ? 'page' : undefined}
            onClick={() => goTo(to)}
            className={cn(
              'min-h-11 rounded-full px-5 text-sm font-medium transition-colors',
              route === to ? 'bg-white shadow-sm' : 'text-neutral-700 hover:bg-white/60 hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="flex items-center justify-end gap-2 lg:w-60">
        <IconButton label="Your data" onClick={onData} className="bg-white/60 text-ink hover:bg-white">
          <Database className="size-[18px]" />
        </IconButton>
        <Button variant="primary" className="hidden lg:inline-flex" onClick={onAdd}>
          <Plus aria-hidden className="size-4" /> Add entry
        </Button>
      </div>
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
        route === to ? 'text-mint' : 'text-neutral-300',
      )}
    >
      <Icon aria-hidden className="size-5" />
      {label}
    </button>
  )
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 grid grid-cols-5 items-center rounded-[1.75rem] bg-ink px-1 py-1 shadow-[0_16px_36px_-8px_rgb(5_40_25/0.55)] lg:hidden"
    >
      {ITEMS.slice(0, 2).map(item)}
      <button
        type="button"
        aria-label="Add"
        onClick={onAdd}
        className="mx-auto flex size-13 items-center justify-center rounded-full bg-mint text-ink"
      >
        <Plus aria-hidden className="size-6" />
      </button>
      {ITEMS.slice(2).map(item)}
    </nav>
  )
}
