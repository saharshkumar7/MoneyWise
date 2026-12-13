import { clsx, type ClassValue } from 'clsx'
import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from 'react'
import { twMerge } from 'tailwind-merge'

export const cn = (...classes: ClassValue[]) => twMerge(clsx(classes))

const BUTTON_STYLES = {
  primary: 'bg-ink text-white hover:bg-black',
  secondary: 'bg-white text-ink shadow-sm ring-1 ring-black/10 hover:bg-neutral-50',
  ghost: 'text-muted hover:bg-black/5 hover:text-ink',
  danger: 'bg-outflow text-white hover:bg-rose-700',
}

export function Button({
  variant = 'secondary',
  className,
  ...props
}: ComponentProps<'button'> & { variant?: keyof typeof BUTTON_STYLES }) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors disabled:opacity-50',
        BUTTON_STYLES[variant],
        className,
      )}
      {...props}
    />
  )
}

export function IconButton({ label, className, ...props }: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-black/5 hover:text-ink',
        className,
      )}
      {...props}
    />
  )
}

export function Card({ className, ...props }: ComponentProps<'section'>) {
  return <section className={cn('min-w-0 rounded-[1.75rem] bg-soft p-5 sm:p-6', className)} {...props} />
}

export function CardHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="-mt-2 mb-2 flex min-h-11 items-center justify-between gap-3">
      <h2 className="text-lg font-medium tracking-tight">{title}</h2>
      {children}
    </div>
  )
}

export const inputClass = (invalid?: boolean) =>
  cn(
    'block min-h-11 w-full min-w-0 rounded-2xl border bg-white px-3.5 text-ink placeholder:text-neutral-500',
    invalid ? 'border-outflow' : 'border-neutral-300',
  )

/** Label, control and error message, wired together for screen readers. */
export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string
  error?: string
  hint?: ReactNode
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode
}) {
  const id = useId()
  const noteId = `${id}-note`
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': error || hint ? noteId : undefined })}
      {error ? (
        <FieldError id={noteId}>{error}</FieldError>
      ) : (
        hint && (
          <p id={noteId} className="mt-1.5 text-sm text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  )
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-1.5 text-sm font-medium text-outflow-ink">
      {children}
    </p>
  )
}

/** Stands in for a date the browser could not read, such as 30 February typed by hand. */
const UNREADABLE_DATE = 'unreadable'

export function DateInput({
  value,
  onChange,
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type'> & {
  value: string
  onChange: (value: string) => void
}) {
  // An impossible date leaves `value` blank and fires no change event, so also check on key up and blur.
  const sync = ({ currentTarget: el }: { currentTarget: HTMLInputElement }) => {
    const next = el.validity.badInput ? UNREADABLE_DATE : el.value
    if (next !== value) onChange(next)
  }
  return (
    <input
      type="date"
      value={value === UNREADABLE_DATE ? '' : value}
      onChange={sync}
      onKeyUp={sync}
      onBlur={sync}
      className={cn(inputClass(props['aria-invalid'] === true), 'appearance-none', className)}
      {...props}
    />
  )
}

/** Bottom sheet on phones, centred dialog on larger screens. Focus trapping and Esc come from <dialog>. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      className="m-0 mt-auto max-h-[94dvh] w-full max-w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-white text-ink sm:m-auto sm:max-w-lg sm:rounded-3xl"
    >
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-lg font-bold">
            {title}
          </h2>
          <IconButton label="Close" onClick={onClose} className="-mr-2">
            <X className="size-5" />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function ConfirmModal({
  title,
  body,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string
  body: string
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-muted">{body}</p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="danger"
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}

export function ProgressBar({
  pct,
  label,
  className,
  trackClassName,
}: {
  pct: number
  label: string
  className?: string
  trackClassName?: string
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.floor(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('h-3 w-full overflow-hidden rounded-full bg-black/10', trackClassName)}
    >
      <div
        className={cn('h-full rounded-full bg-inflow transition-[width] duration-700 ease-out', className)}
        style={{ width: `${Math.min(100, pct)}%` }}
      />
    </div>
  )
}

export function EmptyState({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-8 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>
      {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  )
}
