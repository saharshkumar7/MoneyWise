import {
  CalendarDays,
  ChartPie,
  CircleCheck,
  Flame,
  Info,
  OctagonAlert,
  Target,
  TriangleAlert,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { AlertKind, AlertTone, SmartAlert } from '../types/finance.ts'
import { cn } from './ui.tsx'

export const TONES: Record<AlertTone, { icon: LucideIcon; name: string; ink: string }> = {
  success: { icon: CircleCheck, name: 'Good news', ink: 'text-inflow-ink' },
  info: { icon: Info, name: 'Info', ink: 'text-ink' },
  warning: { icon: TriangleAlert, name: 'Heads up', ink: 'text-amber-700' },
  danger: { icon: OctagonAlert, name: 'Needs attention', ink: 'text-outflow-ink' },
}

const TOPICS: Record<AlertKind, LucideIcon> = {
  goal: Target,
  category: ChartPie,
  week: CalendarDays,
  budget: Wallet,
  streak: Flame,
}

/** One tile per alert. The goal alert leads, in green. */
export function AlertsPanel({ alerts }: { alerts: SmartAlert[] }) {
  return (
    <section aria-label="Smart alerts" data-testid="smart-alerts">
      <h2 className="mb-4 text-2xl font-medium tracking-tight">Smart alerts</h2>
      {alerts.length === 0 ? (
        <p className="text-muted">Add an entry or set a goal, and alerts will show up here.</p>
      ) : (
        <ul
          aria-live="polite"
          className={cn(
            'grid grid-cols-2 gap-3 lg:gap-5',
            alerts.length === 5 ? 'lg:grid-cols-5' : alerts.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4',
          )}
        >
          {alerts.map((alert) => {
            const { name, ink } = TONES[alert.tone]
            const Icon = TOPICS[alert.id]
            return (
              <li
                key={alert.id}
                data-testid={`alert-${alert.id}`}
                className={cn(
                  'flex min-w-0 flex-col justify-between gap-6 rounded-[1.75rem] p-4 last:odd:col-span-2 sm:p-6 lg:min-h-48 lg:last:odd:col-span-1',
                  alert.id === 'goal' ? 'mint-wash' : 'bg-soft',
                )}
              >
                <span className={cn('flex size-11 items-center justify-center rounded-full bg-white', ink)}>
                  <Icon aria-label={name} className="size-5" />
                </span>
                <p className="text-[15px] leading-snug font-medium break-words sm:text-lg sm:leading-snug">
                  {alert.message}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
