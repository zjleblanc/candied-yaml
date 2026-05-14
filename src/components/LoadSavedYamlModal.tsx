import { useEffect, useId } from 'react'
import { X } from 'lucide-react'
import type { SavedYamlEntry } from '../lib/yamlStorage'

export type LoadSavedYamlModalProps = {
  open: boolean
  onClose: () => void
  entries: SavedYamlEntry[]
  onLoad: (yaml: string) => void
}

function formatSavedAt(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(ts)
  } catch {
    return new Date(ts).toLocaleString()
  }
}

export function LoadSavedYamlModal({
  open,
  onClose,
  entries,
  onLoad,
}: LoadSavedYamlModalProps) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6"
    >
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-zinc-950/75 backdrop-blur-md"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 flex max-h-[min(85vh,28rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
          <h2
            id={titleId}
            className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100"
          >
            Load saved YAML
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
            aria-label="Close"
          >
            <X className="size-4" aria-hidden />
          </button>
        </header>

        <ul className="scrollbar-interact min-h-0 flex-1 overflow-y-auto p-2">
          {entries.map((e) => (
            <li
              key={e.id}
              className="flex flex-col gap-2 rounded-lg border border-transparent p-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {e.name}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {formatSavedAt(e.savedAt)} · {e.yaml.length.toLocaleString()} chars
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onLoad(e.yaml)
                  onClose()
                }}
                className="shrink-0 self-start rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 sm:self-center"
              >
                Load
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
