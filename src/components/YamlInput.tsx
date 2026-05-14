import {
  useId,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
  useMemo,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { FileCode2, Save } from 'lucide-react'
import { paneCollapseIconButtonClass } from '../lib/paneCollapseIconButtonClass'
import YAML from 'yaml'
import {
  getYamlSyntaxParts,
  type YamlHighlightKind,
} from '../lib/yamlSyntaxHighlight'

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
  /**
   * Increment when YAML is loaded from outside the textarea (saved YAML, sample
   * chips, etc.) to replay the candy burst over the editor.
   */
  yamlLoadBurstSignal?: number
}

const CANDY_EMOJIS = ['🍬', '🍭', '🍫', '🍡', '🍩', '🧁', '🍪'] as const

/** Pastes shorter than this skip the candy effect (avoids noise on tiny clips). */
const PASTE_CANDY_MIN_CHARS = 48

const HIGHLIGHT_CLASS: Record<YamlHighlightKind, string> = {
  mapKey: 'text-sky-800 dark:text-sky-300',
  mapValue: 'text-orange-300 dark:text-orange-200',
  comment: 'text-emerald-700 dark:text-emerald-400/90',
  directive: 'text-violet-700 dark:text-violet-300',
  anchor: 'text-amber-800 dark:text-amber-400',
  tag: 'text-sky-800 dark:text-sky-400',
  alias: 'text-amber-700 dark:text-amber-300',
  quoted: 'text-orange-400 dark:text-orange-300',
  blockHeader: 'text-emerald-600 dark:text-emerald-500',
  docBoundary: 'text-violet-600 font-semibold dark:text-violet-300',
  punct: 'text-violet-700 dark:text-violet-300',
  neutral: 'text-emerald-300 dark:text-emerald-200',
  plain: 'text-orange-300 dark:text-orange-200',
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
  yamlLoadBurstSignal,
}: YamlInputProps) {
  const id = useId()
  const [candyBurstKey, setCandyBurstKey] = useState(0)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const highlightScrollRef = useRef<HTMLDivElement>(null)
  const selectionRestore = useRef<number | null>(null)
  const lastHandledYamlLoadSignal = useRef(0)

  const syntaxParts = useMemo(() => getYamlSyntaxParts(value), [value])

  const candyParticles = useMemo(() => {
    if (candyBurstKey === 0) return []
    const count = 34
    return Array.from({ length: count }, (_, i) => {
      const emoji = CANDY_EMOJIS[i % CANDY_EMOJIS.length]
      const leftPct = (i * 17 + Math.random() * 28) % 100
      const delay = Math.random() * 0.42
      const duration = 1.9 + Math.random() * 1.45
      const driftStart = (Math.random() - 0.5) * 18
      const driftEnd = driftStart + (Math.random() - 0.5) * 110
      const spin = (Math.random() - 0.5) * 5.5
      const fontRem = 0.95 + Math.random() * 0.55
      return {
        id: `${candyBurstKey}-${i}`,
        emoji,
        leftPct,
        delay,
        duration,
        driftStart,
        driftEnd,
        spin,
        fontRem,
      }
    })
  }, [candyBurstKey])

  const triggerCandyBurst = useCallback(() => {
    if (!disabled) setCandyBurstKey((k) => k + 1)
  }, [disabled])

  useEffect(() => {
    if (yamlLoadBurstSignal == null) return
    if (yamlLoadBurstSignal <= lastHandledYamlLoadSignal.current) return
    lastHandledYamlLoadSignal.current = yamlLoadBurstSignal
    triggerCandyBurst()
  }, [yamlLoadBurstSignal, triggerCandyBurst])

  const handleVisualizeClick = useCallback(() => {
    triggerCandyBurst()
    onVisualize()
  }, [triggerCandyBurst, onVisualize])

  const syncHighlightScroll = useCallback(() => {
    const ta = textareaRef.current
    const backdrop = highlightScrollRef.current
    if (!ta || !backdrop) return
    backdrop.scrollTop = ta.scrollTop
    backdrop.scrollLeft = ta.scrollLeft
  }, [])

  useLayoutEffect(() => {
    if (selectionRestore.current === null) return
    const pos = selectionRestore.current
    selectionRestore.current = null
    const el = textareaRef.current
    if (!el) return
    el.focus()
    el.setSelectionRange(pos, pos)
  }, [value])

  useLayoutEffect(() => {
    syncHighlightScroll()
  }, [value, syntaxParts, syncHighlightScroll])

  const handlePaste = useCallback(
    (e: ClipboardEvent<HTMLTextAreaElement>) => {
      const text = e.clipboardData.getData('text/plain')
      if (!text) return

      let data: unknown
      try {
        data = JSON.parse(text) as unknown
      } catch {
        if (text.length >= PASTE_CANDY_MIN_CHARS) triggerCandyBurst()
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
      if (text.length >= PASTE_CANDY_MIN_CHARS) triggerCandyBurst()
      onChange(next)
    },
    [value, onChange, triggerCandyBurst],
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <label
          htmlFor={id}
          className="flex min-w-0 items-center gap-2 text-sm font-semibold text-zinc-800 dark:text-zinc-100"
        >
          <FileCode2 className="size-4 shrink-0 text-amber-50 dark:text-amber-100" />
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
                <Save className="size-3.5 text-amber-50 dark:text-amber-100" aria-hidden />
              </button>
            ) : null}
            {headerTrailing != null ? headerTrailing : null}
          </span>
        ) : null}
      </div>

      <div className="relative @container-size flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-inner transition-[box-shadow,border-color] focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/30 dark:border-zinc-600 dark:bg-zinc-950 dark:focus-within:border-amber-500">
        <div
          className={`grid min-h-0 flex-1 grid-cols-1 grid-rows-1 [&>*]:col-start-1 [&>*]:row-start-1 [&>*]:min-h-0${disabled ? ' opacity-60' : ''}`}
        >
          <div
            ref={highlightScrollRef}
            aria-hidden
            className="pointer-events-none z-0 overflow-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <pre className="m-0 box-border min-h-[max(100%,min(12.5rem,35dvh))] w-full whitespace-pre-wrap break-words p-3 font-mono text-sm leading-relaxed tab-size-4 text-zinc-900 dark:text-zinc-100">
              <code>
                {syntaxParts.map((part, i) => (
                  <span key={i} className={HIGHLIGHT_CLASS[part.kind]}>
                    {part.text}
                  </span>
                ))}
              </code>
            </pre>
          </div>
          <textarea
            ref={textareaRef}
            id={id}
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            onPaste={handlePaste}
            onScroll={syncHighlightScroll}
            spellCheck={false}
            className="scrollbar-interact relative z-10 box-border h-full min-h-[max(100%,min(12.5rem,35dvh))] w-full resize-none overflow-y-auto bg-transparent p-3 font-mono text-sm leading-relaxed whitespace-pre-wrap break-words tab-size-4 text-transparent caret-zinc-900 outline-none placeholder:text-zinc-400 selection:bg-amber-300/35 dark:caret-zinc-100 dark:placeholder:text-zinc-500 dark:selection:bg-amber-500/35"
            placeholder="Paste YAML or JSON (JSON is converted to YAML)…"
          />
          {candyParticles.length > 0 ? (
            <div
              className="pointer-events-none z-15 col-start-1 row-start-1 min-h-0 overflow-hidden"
              aria-hidden
            >
              {candyParticles.map((p) => {
                const style: CSSProperties = {
                  left: `${p.leftPct}%`,
                  top: 0,
                  fontSize: `${p.fontRem}rem`,
                  lineHeight: 1,
                  animation: `yaml-candy-fall ${p.duration}s cubic-bezier(0.28, 0.02, 0.62, 1) ${p.delay}s forwards`,
                  ['--drift-start' as string]: `${p.driftStart}px`,
                  ['--drift-end' as string]: `${p.driftEnd}px`,
                  ['--spin' as string]: `${p.spin}turn`,
                }
                return (
                  <span
                    key={p.id}
                    className="yaml-candy-particle absolute select-none will-change-transform"
                    style={style}
                  >
                    {p.emoji}
                  </span>
                )
              })}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={handleVisualizeClick}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100 dark:hover:bg-amber-900/40"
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
