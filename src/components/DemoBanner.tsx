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
      className="relative flex flex-wrap items-center gap-x-3 gap-y-1 bg-ink sm:justify-center pt-2 pr-14 pl-4 text-sm text-white sm:py-0.5"
    >
      <p className="min-w-0 max-sm:w-full">You’re looking at demo data for Kabir, a fictional student.</p>
      <div className="flex gap-1">
        <Button
          variant="ghost"
          className="-ml-3 px-3 text-mint hover:bg-white/10 hover:text-white sm:ml-0"
          onClick={onReset}
        >
          Reset demo data
        </Button>
        <Button variant="ghost" className="px-3 text-mint hover:bg-white/10 hover:text-white" onClick={onClear}>
          Clear all data
        </Button>
      </div>
      <IconButton
        label="Hide this bar"
        onClick={onDismiss}
        className="absolute top-0.5 right-2 text-white hover:bg-white/10 hover:text-white"
      >
        <X className="size-4" />
      </IconButton>
    </div>
  )
}
