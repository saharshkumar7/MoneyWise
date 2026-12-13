import { useRef, useState, type SyntheticEvent } from 'react'
import { validateGoal, type GoalInput } from '../lib/validation.ts'
import type { SavingsGoal } from '../types/finance.ts'
import { Button, DateInput, Field, Modal, inputClass } from './ui.tsx'
import { focusFirstError } from './focus.ts'

export function GoalForm({
  goal,
  today,
  onSave,
  onClose,
}: {
  goal: SavingsGoal | null
  today: string
  onSave: (goal: SavingsGoal) => void
  onClose: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [input, setInput] = useState<GoalInput>({
    title: goal?.title ?? '',
    targetAmount: goal ? String(goal.targetAmount) : '',
    targetDate: goal?.targetDate ?? '',
  })
  const [submitted, setSubmitted] = useState(false)
  const result = validateGoal(input)
  const errors = submitted && !result.ok ? result.errors : {}
  const set = (patch: Partial<GoalInput>) => setInput((current) => ({ ...current, ...patch }))

  const submit = (event: SyntheticEvent) => {
    event.preventDefault()
    setSubmitted(true)
    if (result.ok) onSave(result.value)
    else focusFirstError(formRef)
  }

  return (
    <Modal title={goal ? 'Edit goal' : 'Set a goal'} onClose={onClose}>
      <form ref={formRef} noValidate onSubmit={submit} className="space-y-4">
        <Field label="What are you saving for?" error={errors.title}>
          {(props) => (
            <input
              {...props}
              value={input.title}
              onChange={(e) => set({ title: e.target.value })}
              placeholder="Wireless Headphones"
              className={inputClass(Boolean(errors.title))}
            />
          )}
        </Field>
        <Field label="Target amount (₹)" error={errors.targetAmount}>
          {(props) => (
            <input
              {...props}
              inputMode="decimal"
              autoComplete="off"
              value={input.targetAmount}
              onChange={(e) => set({ targetAmount: e.target.value })}
              placeholder="2000"
              className={inputClass(Boolean(errors.targetAmount))}
            />
          )}
        </Field>
        <Field
          label="Target date"
          error={errors.targetDate}
          hint={result.ok && result.value.targetDate < today && 'This date has already passed.'}
        >
          {(props) => <DateInput {...props} value={input.targetDate} onChange={(targetDate) => set({ targetDate })} />}
        </Field>
        <Button type="submit" variant="primary" className="w-full">
          Save goal
        </Button>
      </form>
    </Modal>
  )
}
