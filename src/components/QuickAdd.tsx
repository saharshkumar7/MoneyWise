import { Zap } from 'lucide-react'
import { useState, type ReactNode, type SyntheticEvent } from 'react'
import { formatRelativeDate } from '../lib/dates.ts'
import { formatINR } from '../lib/format.ts'
import { parseQuickAdd } from '../lib/quickAddParser.ts'
import type { TransactionInput } from '../lib/validation.ts'
import { Button, Prose, cn, inputClass } from './ui.tsx'

function Chip({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <li className={cn('max-w-full truncate rounded-lg bg-slate-100 px-2.5 py-1 font-medium', className)}>{children}</li>
  )
}

/** One-line entry: type it, check the preview, then fill the form. */
export function QuickAdd({ today, onFill }: { today: string; onFill: (input: TransactionInput) => void }) {
  const [text, setText] = useState('')
  const result = parseQuickAdd(text, today)

  const submit = (event: SyntheticEvent) => {
    event.preventDefault()
    if (!result) return
    onFill(result.input)
    setText('')
  }

  return (
    <form onSubmit={submit} data-testid="quick-add">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Zap aria-hidden className="absolute top-3.5 left-3 size-4 text-accent" />
          <input
            aria-label="Quick add"
            autoComplete="off"
            enterKeyHint="go"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="85 momos today"
            className={cn(inputClass(), 'pl-9')}
          />
        </div>
        <Button type="submit" variant={result ? 'primary' : 'secondary'} disabled={!result} className="shrink-0">
          Fill form
        </Button>
      </div>
      <div aria-live="polite" className="mt-2 min-h-7 text-sm">
        {result ? (
          <ul className="flex flex-wrap items-center gap-1.5" data-testid="quick-preview">
            <Chip
              className={result.input.type === 'in' ? 'bg-emerald-50 text-inflow-ink' : 'bg-rose-50 text-outflow-ink'}
            >
              {result.input.type === 'in' ? 'Money in' : 'Money out'}
            </Chip>
            {result.amount !== null && <Chip>{formatINR(result.amount)}</Chip>}
            <Chip>{result.input.category}</Chip>
            {result.input.date && <Chip>{formatRelativeDate(result.input.date, today)}</Chip>}
            {result.input.note && (
              <Chip>
                “<Prose>{result.input.note}</Prose>”
              </Chip>
            )}
            {result.problem && <li className="px-1 font-medium text-outflow-ink">{result.problem}</li>}
          </ul>
        ) : (
          <p className="py-1 text-muted">Type an entry in your own words, like “+500 pocket money today”.</p>
        )}
      </div>
    </form>
  )
}
