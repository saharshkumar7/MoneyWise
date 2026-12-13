import { Download, Eraser, RotateCcw, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { parseBackup, toBackup, toCSV } from '../lib/portability.ts'
import type { AppState } from '../types/finance.ts'
import { Button, FieldError, Modal } from './ui.tsx'

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function DataModal({
  state,
  today,
  onImport,
  onReset,
  onClear,
  onClose,
}: {
  state: AppState
  today: string
  onImport: (state: AppState) => void
  onReset: () => void
  onClear: () => void
  onClose: () => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    const text = await file.text().catch(() => '')
    // Lets the same file be picked again after it is fixed.
    input.value = ''
    const result = parseBackup(text, today)
    if (result.ok) onImport(result.state)
    else setError(result.error)
  }

  return (
    <Modal title="Your data" onClose={onClose}>
      <p className="text-sm text-muted">Everything is saved in this browser only. Nothing is sent anywhere.</p>

      <h3 className="mt-5 mb-2 text-sm font-semibold">Export</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button
          disabled={state.transactions.length === 0}
          onClick={() => download(`moneywise-${today}.csv`, toCSV(state.transactions), 'text/csv;charset=utf-8')}
        >
          <Download aria-hidden className="size-4" /> Export CSV
        </Button>
        <Button onClick={() => download(`moneywise-backup-${today}.json`, toBackup(state), 'application/json')}>
          <Download aria-hidden className="size-4" /> Export JSON backup
        </Button>
      </div>

      <h3 className="mt-5 mb-2 text-sm font-semibold">Import</h3>
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        aria-label="Backup file"
        className="hidden"
        onChange={(event) => void readFile(event)}
      />
      <Button className="w-full" onClick={() => fileRef.current?.click()}>
        <Upload aria-hidden className="size-4" /> Import JSON backup
      </Button>
      {error && <FieldError>{error}</FieldError>}

      <h3 className="mt-5 mb-2 text-sm font-semibold">Start over</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button onClick={onReset}>
          <RotateCcw aria-hidden className="size-4" /> Reset demo data
        </Button>
        <Button onClick={onClear} className="text-outflow-ink">
          <Eraser aria-hidden className="size-4" /> Clear all data
        </Button>
      </div>
    </Modal>
  )
}
