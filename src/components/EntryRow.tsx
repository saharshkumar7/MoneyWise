import { Pencil, Trash2 } from 'lucide-react'
import { formatINR } from '../lib/format.ts'
import type { Transaction } from '../types/finance.ts'
import { CategoryIcon } from './categories.tsx'
import { IconButton, Prose, cn } from './ui.tsx'

export function EntryRow({
  entry,
  detail,
  onEdit,
  onDelete,
}: {
  entry: Transaction
  /** Shown after the category, such as the date. */
  detail?: string
  onEdit?: () => void
  onDelete?: () => void
}) {
  const title = entry.note || entry.category
  const subtitle = [entry.note && entry.category, detail].filter(Boolean).join(' · ')
  const incoming = entry.type === 'in'
  return (
    <li className="flex items-center gap-3 py-2.5" data-testid="entry-row">
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-xl',
          incoming ? 'bg-emerald-50 text-inflow-ink' : 'bg-slate-100 text-slate-600',
        )}
      >
        <CategoryIcon category={entry.category} className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-medium break-words">
          <Prose>{title}</Prose>
        </p>
        {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end sm:flex-row sm:items-center sm:gap-2">
        <p className={cn('font-semibold', incoming ? 'text-inflow-ink' : 'text-ink')}>
          <span className="sr-only">{incoming ? 'Money in' : 'Money out'} </span>
          {incoming ? '+' : '−'}
          {formatINR(entry.amount)}
        </p>
        {onEdit && onDelete && (
          <div className="-mr-3 flex sm:mr-0">
            <IconButton label={`Edit ${title}`} onClick={onEdit}>
              <Pencil className="size-4" />
            </IconButton>
            <IconButton
              label={`Delete ${title}`}
              onClick={onDelete}
              className="hover:bg-rose-50 hover:text-outflow-ink"
            >
              <Trash2 className="size-4" />
            </IconButton>
          </div>
        )}
      </div>
    </li>
  )
}
