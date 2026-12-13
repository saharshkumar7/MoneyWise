import { CircleCheck, Info, OctagonAlert, TriangleAlert } from 'lucide-react'
import type { AlertTone, SmartAlert } from '../types/finance.ts'
import { Card, CardHeader, Prose, cn } from './ui.tsx'

export const TONES: Record<AlertTone, { icon: typeof Info; name: string; box: string; ink: string }> = {
  success: { icon: CircleCheck, name: 'Good news', box: 'bg-emerald-50', ink: 'text-inflow-ink' },
  info: { icon: Info, name: 'Info', box: 'bg-accent-soft', ink: 'text-accent' },
  warning: { icon: TriangleAlert, name: 'Heads up', box: 'bg-amber-50', ink: 'text-amber-800' },
  danger: { icon: OctagonAlert, name: 'Needs attention', box: 'bg-rose-50', ink: 'text-outflow-ink' },
}

export function AlertsPanel({ alerts, className }: { alerts: SmartAlert[]; className?: string }) {
  return (
    <Card className={className} aria-label="Smart alerts" data-testid="smart-alerts">
      <CardHeader title="Smart alerts" />
      {alerts.length === 0 ? (
        <p className="text-sm text-muted">Add an entry or set a goal, and alerts will show up here.</p>
      ) : (
        <ul className="space-y-2" aria-live="polite">
          {alerts.map((alert) => {
            const { icon: Icon, name, box, ink } = TONES[alert.tone]
            return (
              <li
                key={alert.id}
                data-testid={`alert-${alert.id}`}
                className={cn('flex items-start gap-3 rounded-xl px-3.5 py-3', box)}
              >
                <Icon aria-label={name} className={cn('mt-0.5 size-4 shrink-0', ink)} />
                <p className="min-w-0 text-sm font-medium">
                  <Prose>{alert.message}</Prose>
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
