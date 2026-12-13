import { Search, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { EntryRow } from '../components/EntryRow.tsx'
import { Button, Card, DateInput, EmptyState, Field, FieldError, PageTitle, cn, inputClass } from '../components/ui.tsx'
import { addDays, formatRelativeDate, isValidISODate, startOfMonth } from '../lib/dates.ts'
import {
  EMPTY_FILTER,
  filterTransactions,
  groupBy,
  sortNewestFirst,
  totalReceived,
  totalSpent,
} from '../lib/finance.ts'
import { formatINR } from '../lib/format.ts'
import { categoriesFor } from '../lib/validation.ts'
import type { Money } from '../state/useMoney.ts'
import { IN_CATEGORIES, OUT_CATEGORIES, type FilterState, type Transaction } from '../types/finance.ts'

const TYPE_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'in', label: 'Money in' },
  { value: 'out', label: 'Money out' },
] as const

function rangeProblem({ from, to }: FilterState): string | null {
  if ([from, to].some((date) => date !== '' && !isValidISODate(date))) {
    return "That date doesn't exist. Check the day and month."
  }
  return from !== '' && to !== '' && from > to ? 'The From date is after the To date.' : null
}

export function History({
  money,
  filter,
  onFilter,
  onAdd,
  onEdit,
  onDelete,
  onLoadDemo,
}: {
  money: Money
  filter: FilterState
  onFilter: (filter: FilterState) => void
  onAdd: () => void
  onEdit: (entry: Transaction) => void
  onDelete: (entry: Transaction) => void
  onLoadDemo: () => void
}) {
  const { state, today } = money
  const set = (patch: Partial<FilterState>) => onFilter({ ...filter, ...patch })

  const ranges = [
    { label: 'All time', from: '', to: '' },
    { label: 'This week', from: addDays(today, -6), to: today },
    { label: 'This month', from: startOfMonth(today), to: today },
  ]
  const rangeError = rangeProblem(filter)
  const matches = rangeError ? [] : sortNewestFirst(filterTransactions(state.transactions, filter))
  const hiddenFilters = Number(filter.category !== 'all') + Number(filter.from !== '' || filter.to !== '')
  const [showAll, setShowAll] = useState(false)
  const days = [...groupBy(matches, (t) => t.date)]
  const filtered = (Object.keys(EMPTY_FILTER) as (keyof FilterState)[]).some((key) => filter[key] !== EMPTY_FILTER[key])

  return (
    <>
      <PageTitle title="History" />
      <div className="grid items-start gap-4 lg:grid-cols-12 lg:gap-5">
        <Card className="space-y-4 lg:sticky lg:top-6 lg:col-span-4" aria-label="Filters">
          <Field label="Search">
            {(props) => (
              <div className="relative">
                <Search aria-hidden className="absolute top-3.5 left-3 size-4 text-muted" />
                <input
                  {...props}
                  type="search"
                  value={filter.search}
                  onChange={(e) => set({ search: e.target.value })}
                  placeholder="Notes and categories"
                  className={cn(inputClass(), 'pl-9')}
                />
              </div>
            )}
          </Field>

          <div role="group" aria-label="Type" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            {TYPE_OPTIONS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter.type === value}
                onClick={() => {
                  const keep = value === 'all' || categoriesFor(value).includes(filter.category)
                  set({ type: value, category: keep ? filter.category : 'all' })
                }}
                className={cn(
                  'min-h-11 rounded-lg text-sm font-semibold',
                  filter.type === value ? 'bg-white shadow-sm' : 'text-muted',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <Button className="w-full lg:hidden" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
            <SlidersHorizontal aria-hidden className="size-4" />
            {showAll ? 'Fewer filters' : 'Category and dates'}
            {!showAll && hiddenFilters > 0 && (
              <span className="rounded-full bg-accent px-2 text-xs leading-5 text-white">{hiddenFilters} on</span>
            )}
          </Button>

          <div className={cn('space-y-4 lg:block', !showAll && 'max-lg:hidden')}>
            <Field label="Category">
              {(props) => (
                <select
                  {...props}
                  value={filter.category}
                  onChange={(e) => set({ category: e.target.value })}
                  className={inputClass()}
                >
                  <option value="all">All categories</option>
                  {filter.type !== 'in' && (
                    <optgroup label="Money out">
                      {OUT_CATEGORIES.map((category) => (
                        <option key={category}>{category}</option>
                      ))}
                    </optgroup>
                  )}
                  {filter.type !== 'out' && (
                    <optgroup label="Money in">
                      {IN_CATEGORIES.map((category) => (
                        <option key={category}>{category}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              )}
            </Field>

            <div>
              <div role="group" aria-label="Date range" className="mb-3 grid grid-cols-3 gap-2">
                {ranges.map(({ label, from, to }) => {
                  const active = filter.from === from && filter.to === to
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => set({ from, to })}
                      className={cn(
                        'min-h-11 rounded-xl border text-sm font-medium',
                        active ? 'border-accent bg-accent-soft text-accent' : 'border-slate-300 bg-white',
                      )}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="From">
                  {(props) => <DateInput {...props} value={filter.from} onChange={(from) => set({ from })} />}
                </Field>
                <Field label="To">
                  {(props) => <DateInput {...props} value={filter.to} onChange={(to) => set({ to })} />}
                </Field>
              </div>
              {rangeError && <FieldError>{rangeError}</FieldError>}
            </div>
          </div>

          {filtered && (
            <Button className="w-full" onClick={() => onFilter(EMPTY_FILTER)}>
              Clear filters
            </Button>
          )}
        </Card>

        <div className="min-w-0 lg:col-span-8">
          <div className="mb-3 flex flex-wrap justify-between gap-x-4 gap-y-1 px-1 text-sm" aria-live="polite">
            <p className="font-semibold" data-testid="result-count">
              {matches.length === 1 ? '1 entry' : `${matches.length} entries`}
            </p>
            <p className="text-muted">
              In {formatINR(totalReceived(matches))} · Out {formatINR(totalSpent(matches))}
            </p>
          </div>
          <Card className="py-3">
            {days.map(([date, entries]) => (
              <section key={date} className="border-b border-line py-2 last:border-0">
                <h2 className="text-sm font-semibold text-muted">{formatRelativeDate(date, today)}</h2>
                <ul>
                  {entries.map((entry) => (
                    <EntryRow
                      key={entry.id}
                      entry={entry}
                      onEdit={() => onEdit(entry)}
                      onDelete={() => onDelete(entry)}
                    />
                  ))}
                </ul>
              </section>
            ))}
            {matches.length === 0 &&
              (state.transactions.length === 0 ? (
                <EmptyState title="No entries yet" body="Add the first thing you earned or spent.">
                  <Button variant="primary" onClick={onAdd}>
                    Add entry
                  </Button>
                  <Button onClick={onLoadDemo}>Load demo data</Button>
                </EmptyState>
              ) : (
                <EmptyState title="No matching entries" body="Try a wider date range or fewer filters." />
              ))}
          </Card>
        </div>
      </div>
    </>
  )
}
