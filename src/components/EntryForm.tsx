import { useRef, useState, type SyntheticEvent } from 'react'
import { MAX_NOTE_LENGTH, categoriesFor, validateTransaction, type TransactionInput } from '../lib/validation.ts'
import type { TransactionDraft } from '../state/useMoney.ts'
import type { TransactionType } from '../types/finance.ts'
import { CategoryIcon } from './categories.tsx'
import { focusFirstError } from './focus.ts'
import { QuickAdd } from './QuickAdd.tsx'
import { Button, DateInput, Field, FieldError, Modal, cn, inputClass } from './ui.tsx'

const TYPES: { value: TransactionType; label: string; selected: string }[] = [
  { value: 'out', label: 'Money out', selected: 'has-checked:bg-white has-checked:text-outflow-ink' },
  { value: 'in', label: 'Money in', selected: 'has-checked:bg-white has-checked:text-inflow-ink' },
]

export function EntryForm({
  initial,
  validateNow = false,
  mode,
  today,
  onSave,
  onClose,
}: {
  initial: TransactionInput
  /** Show any problems straight away, for an entry that arrives already filled in. */
  validateNow?: boolean
  mode: 'add' | 'edit'
  today: string
  onSave: (draft: TransactionDraft) => void
  onClose: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [input, setInput] = useState(initial)
  const [submitted, setSubmitted] = useState(validateNow)
  const result = validateTransaction(input, today)
  const errors = submitted && !result.ok ? result.errors : {}
  const set = (patch: Partial<TransactionInput>) => setInput((current) => ({ ...current, ...patch }))

  const submit = (event: SyntheticEvent) => {
    event.preventDefault()
    setSubmitted(true)
    if (result.ok) onSave(result.value)
    else focusFirstError(formRef)
  }

  return (
    <Modal title={mode === 'add' ? 'Add entry' : 'Edit entry'} onClose={onClose}>
      {mode === 'add' && !validateNow && (
        <div className="mb-5 border-b border-line pb-5">
          <QuickAdd
            today={today}
            onFill={(filled) => {
              setInput(filled)
              setSubmitted(true)
              formRef.current?.querySelector<HTMLElement>('button[type="submit"]')?.focus()
            }}
          />
        </div>
      )}
      <form ref={formRef} noValidate onSubmit={submit} className="space-y-4">
        <fieldset>
          <legend className="sr-only">Type</legend>
          <div className="grid grid-cols-2 gap-1 rounded-full bg-neutral-100 p-1">
            {TYPES.map(({ value, label, selected }) => (
              <label
                key={value}
                className={cn(
                  'relative flex min-h-11 cursor-pointer items-center justify-center rounded-full text-sm font-semibold text-muted has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-accent',
                  selected,
                )}
              >
                <input
                  type="radio"
                  name="type"
                  className="sr-only"
                  checked={input.type === value}
                  onChange={() => set({ type: value, category: '' })}
                />
                {label}
              </label>
            ))}
          </div>
          {errors.type && <FieldError>{errors.type}</FieldError>}
        </fieldset>

        <Field label="Amount (₹)" error={errors.amount}>
          {(props) => (
            <input
              {...props}
              inputMode="decimal"
              autoComplete="off"
              value={input.amount}
              onChange={(e) => set({ amount: e.target.value })}
              placeholder="0"
              className={cn(
                inputClass(Boolean(errors.amount)),
                'min-h-14 text-2xl font-bold placeholder:text-neutral-400',
              )}
            />
          )}
        </Field>

        <fieldset aria-invalid={Boolean(errors.category)} aria-describedby={errors.category && 'category-error'}>
          <legend className="mb-1.5 text-sm font-medium">Category</legend>
          <div className="flex flex-wrap gap-2">
            {categoriesFor(input.type || 'out').map((category) => (
              <label
                key={category}
                className={cn(
                  'relative flex min-h-11 cursor-pointer items-center gap-2 rounded-full border bg-white px-4 text-sm font-medium has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent has-focus-visible:outline-2 has-focus-visible:outline-accent',
                  errors.category ? 'border-outflow' : 'border-neutral-300',
                )}
              >
                <input
                  type="radio"
                  name="category"
                  className="sr-only"
                  checked={input.category === category}
                  onChange={() => set({ category })}
                />
                <CategoryIcon category={category} />
                {category}
              </label>
            ))}
          </div>
          {errors.category && <FieldError id="category-error">{errors.category}</FieldError>}
        </fieldset>

        <Field label="Date" error={errors.date}>
          {(props) => <DateInput {...props} max={today} value={input.date} onChange={(date) => set({ date })} />}
        </Field>

        <Field
          label="Note (optional)"
          error={errors.note}
          hint={input.note.length > MAX_NOTE_LENGTH - 30 && `${input.note.length} of ${MAX_NOTE_LENGTH} characters`}
        >
          {(props) => (
            <input
              {...props}
              autoComplete="off"
              maxLength={MAX_NOTE_LENGTH}
              value={input.note}
              onChange={(e) => set({ note: e.target.value })}
              placeholder="Momos with friends"
              className={inputClass(Boolean(errors.note))}
            />
          )}
        </Field>

        {/* Stays in view while the form scrolls on small screens. */}
        <div className="sticky bottom-0 -mx-5 -mb-5 bg-white px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:-mb-6 sm:px-6 sm:pb-6">
          <Button type="submit" variant="primary" className="w-full">
            {mode === 'add' ? 'Add entry' : 'Save changes'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
