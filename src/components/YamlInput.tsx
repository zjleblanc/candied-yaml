import {
  useId,
  useLayoutEffect,
  useRef,
  useCallback,
  type ClipboardEvent,
  type ReactNode,
} from 'react'
import { FileCode2, Save } from 'lucide-react'
import { paneCollapseIconButtonClass } from '../lib/paneCollapseIconButtonClass'
import YAML from 'yaml'

export interface YamlInputProps {
  value: string
  onChange: (next: string) => void
  onVisualize: () => void
  onLoadSample: (yaml: string) => void
  samples: { id: string; label: string; yaml: string }[]
  disabled?: boolean
  /** Rendered after the character count on the YAML header row (e.g. collapse control) */
  headerTrailing?: ReactNode
  /** Opens save flow (e.g. name modal); omit to hide the control */
  onSaveForLater?: () => void
}

export function YamlInput({
  value,
  onChange,
  onVisualize,
  onLoadSample,
  samples,
  disabled,
  headerTrailing,
  onSaveForLater,
}: YamlInputProps) {
  const id = useId()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const selectionRestore = useRef<number | null>(null)

  useLayoutEffect(() => {
    if (selectionRestore.current === null) return
    const pos = selectionRestore.current
    selectionRestore.current = null
    const el = textareaRef.current
    if (!el) return
    el.focus()
    el.setSelectionRange(pos, pos)
  }, [value])

  const handlePaste = useCallback(
    (e: ClipboardEvent<HTMLTextAreaElement>) => {
      const text = e.clipboardData.getData('text/plain')
      if (!text) return

      let data: unknown
      try {
        data = JSON.parse(text) as unknown
      } catch {
        return
      }

      e.preventDefault()
      const ta = e.currentTarget
      const start = ta.selectionStart
      const end = ta.selectionEnd
      const yamlDoc = YAML.stringify(data, {
        indent: 2,
        lineWidth: 0,
      })
      const yamlOut = yamlDoc.endsWith('\n') ? yamlDoc : `${yamlDoc}\n`
      const next = value.slice(0, start) + yamlOut + value.slice(end)
      selectionRestore.current = start + yamlOut.length
      onChange(next)
    },
    [value, onChange],
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <label
          htmlFor={id}
          className="flex min-w-0 items-center gap-2 text-sm font-semibold text-zinc-800 dark:text-zinc-100"
        >
          <FileCode2 className="size-4 shrink-0 text-violet-600 dark:text-violet-400" />
          <span className="min-w-0">YAML input</span>
        </label>
        <span className="ml-auto shrink-0 font-mono text-xs text-zinc-500">
          {value.length.toLocaleString()} chars
        </span>
        {(onSaveForLater != null || headerTrailing != null) ? (
          <span className="flex shrink-0 items-center gap-1">
            {onSaveForLater != null ? (
              <button
                type="button"
                disabled={disabled}
                onClick={onSaveForLater}
                className={paneCollapseIconButtonClass}
                title="Save for later"
                aria-label="Save for later"
              >
                <Save className="size-3.5" aria-hidden />
              </button>
            ) : null}
            {headerTrailing != null ? headerTrailing : null}
          </span>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-inner transition-[box-shadow,border-color] focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-500/30 dark:border-zinc-600 dark:bg-zinc-950 dark:focus-within:border-violet-500">
        <textarea
          ref={textareaRef}
          id={id}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onPaste={handlePaste}
          spellCheck={false}
          className="scrollbar-interact box-border h-full min-h-[min(12.5rem,35dvh)] w-full resize-none overflow-y-auto bg-transparent p-3 font-mono text-sm leading-relaxed text-zinc-900 outline-none disabled:opacity-60 dark:text-zinc-100"
          placeholder="Paste YAML or JSON (JSON is converted to YAML)…"
        />
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={onVisualize}
          className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Visualize
        </button>
        <div className="flex flex-wrap gap-1.5">
          {samples.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={disabled}
              onClick={() => onLoadSample(s.yaml)}
              className="rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
