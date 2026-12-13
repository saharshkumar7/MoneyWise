import { X } from 'lucide-react'
import { useEffect } from 'react'
import { IconButton, Prose } from './ui.tsx'

export interface ToastMessage {
  id: number
  text: string
  onUndo?: () => void
}

export function Toast({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss: () => void }) {
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(onDismiss, toast.onUndo ? 8000 : 4000)
    return () => clearTimeout(timer)
  }, [toast, onDismiss])

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex justify-center lg:bottom-6"
    >
      {toast && (
        <div className="pointer-events-auto flex min-h-12 max-w-full items-center gap-1 rounded-xl bg-ink py-0.5 pr-1 pl-4 text-sm font-medium text-white shadow-lg">
          <span className="min-w-0 py-2 break-words">
            <Prose>{toast.text}</Prose>
          </span>
          {toast.onUndo && (
            <button
              type="button"
              className="min-h-11 shrink-0 rounded-lg px-3 font-bold text-indigo-300 hover:text-white"
              onClick={() => {
                toast.onUndo!()
                onDismiss()
              }}
            >
              Undo
            </button>
          )}
          <IconButton
            label="Dismiss"
            onClick={onDismiss}
            className="text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="size-4" />
          </IconButton>
        </div>
      )}
    </div>
  )
}
