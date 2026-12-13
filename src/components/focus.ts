import type { RefObject } from 'react'

/** Moves focus to the first invalid control once React has rendered the errors. */
export function focusFirstError(form: RefObject<HTMLFormElement | null>) {
  requestAnimationFrame(() => {
    const invalid = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    const target = invalid?.matches('input, select') ? invalid : invalid?.querySelector<HTMLElement>('input')
    target?.focus()
  })
}
