import { X } from 'lucide-react'
import { Button, IconButton } from './ui.tsx'

export function DemoBanner({
  onReset,
  onClear,
  onDismiss,
}: {
  onReset: () => void
  onClear: () => void
  onDismiss: () => void
}) {
  return (
    <div
      role="region"
      aria-label="Demo data"
      className="relative flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-indigo-100 bg-accent-soft py-1.5 pr-14 pl-4 text-sm lg:px-8 lg:pr-16"
    >
      <p className="min-w-0 py-1 sm:flex-1">You’re looking at demo data for Kabir, a fictional student.</p>
      <div className="flex gap-1">
        <Button variant="ghost" className="-ml-3 px-3 text-accent sm:ml-0" onClick={onReset}>
          Reset demo data
        </Button>
        <Button variant="ghost" className="px-3 text-accent" onClick={onClear}>
          Clear all data
        </Button>
      </div>
      <IconButton label="Hide this bar" onClick={onDismiss} className="absolute top-1 right-2 lg:right-4">
        <X className="size-4" />
      </IconButton>
    </div>
  )
}
