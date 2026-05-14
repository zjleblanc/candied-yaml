import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  ChevronLeft,
  Compass,
  CornerDownRight,
  Search,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import type { NodeHint } from '../lib/ansible-ish-hints'
import { inferNodeHint } from '../lib/ansible-ish-hints'
import { pathToString } from '../lib/paths'
import type { PathSegment } from '../lib/paths'
import {
  getAt,
  listChildren,
  mapKeysTypePreview,
  nodeKind,
  scalarPreview,
  seqItemTypesPreview,
  shortDataType,
} from '../lib/treeModel'

/** Show key filter once there are more than this many siblings (avoids overwhelming lists). */
const KEY_FILTER_MIN_COUNT = 10

function valueSpotlight(value: unknown, kind: ReturnType<typeof nodeKind>) {
  if (kind === 'scalar' || kind === 'null') {
    const text = scalarPreview(value, 12_000)
    const big = text.length <= 120
    return (
      <motion.div
        layout
        initial={{ opacity: 0, y: 12, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
        className="relative overflow-hidden rounded-2xl border border-violet-400/45 bg-gradient-to-br from-violet-500/12 via-white to-amber-400/10 p-6 shadow-inner dark:from-violet-500/18 dark:via-zinc-900 dark:to-amber-500/10"
      >
        <div
          className="pointer-events-none absolute -right-8 -top-8 size-44 rounded-full bg-violet-400/25 blur-3xl dark:bg-violet-500/30"
          aria-hidden
        />
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-violet-700 dark:text-violet-300">
          Value
        </p>
        <pre
          className={`mt-3 whitespace-pre-wrap break-words font-mono text-zinc-900 dark:text-zinc-50 ${big ? 'text-xl leading-snug sm:text-2xl' : 'text-sm leading-relaxed'}`}
        >
          {text}
        </pre>
      </motion.div>
    )
  }

  const json =
    kind === 'seq' || kind === 'map'
      ? (() => {
          try {
            return JSON.stringify(value, null, 2)
          } catch {
            return String(value)
          }
        })()
      : ''

  const clipped = json.length > 8000 ? `${json.slice(0, 8000)}\n…` : json

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative max-h-[40vh] overflow-hidden rounded-2xl border border-sky-500/40 bg-gradient-to-br from-sky-500/10 via-white to-violet-400/10 dark:from-sky-500/15 dark:via-zinc-900 dark:to-violet-500/10"
    >
      <div className="scrollbar-interact max-h-[40vh] overflow-auto p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-sky-800 dark:text-sky-200">
          {kind === 'seq' ? 'Sequence preview' : 'Object preview'}
        </p>
        <pre className="mt-2 font-mono text-[11px] leading-relaxed text-zinc-800 dark:text-zinc-100 sm:text-xs">
          {clipped}
        </pre>
      </div>
    </motion.div>
  )
}

function entryMatchesFilter(
  label: string,
  segment: PathSegment,
  q: string,
): boolean {
  if (!q.trim()) return true
  const needle = q.trim().toLowerCase()
  if (label.toLowerCase().includes(needle)) return true
  if (String(segment).toLowerCase().includes(needle)) return true
  return false
}

export interface TourModalProps {
  open: boolean
  onClose: () => void
  root: unknown
  spotlightPath: PathSegment[]
  onSpotlightPathChange: (path: PathSegment[]) => void
}

export function TourModal({
  open,
  onClose,
  root,
  spotlightPath,
  onSpotlightPathChange,
}: TourModalProps) {
  const titleId = useId()
  const filterId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const [keyFilter, setKeyFilter] = useState('')

  const pathStr = pathToString(spotlightPath)

  const { container, containerKind, allEntries, filteredEntries } =
    useMemo(() => {
      const c = getAt(root, spotlightPath)
      const ck = nodeKind(c)
      const all = listChildren(c)
      const filtered = all.filter((e) =>
        entryMatchesFilter(e.label, e.segment, keyFilter),
      )
      return {
        container: c,
        containerKind: ck,
        allEntries: all,
        filteredEntries: filtered,
      }
    }, [root, spotlightPath, keyFilter])

  useEffect(() => {
    if (!open) return
    const id = window.requestAnimationFrame(() => setKeyFilter(''))
    return () => cancelAnimationFrame(id)
  }, [open, spotlightPath])

  const hint: NodeHint | null = inferNodeHint(root, spotlightPath)
  const showKeyFilter = allEntries.length >= KEY_FILTER_MIN_COUNT

  const dive = useCallback(
    (segment: PathSegment) => {
      onSpotlightPathChange([...spotlightPath, segment])
    },
    [spotlightPath, onSpotlightPathChange],
  )

  const goUp = useCallback(() => {
    onSpotlightPathChange(spotlightPath.slice(0, -1))
  }, [spotlightPath, onSpotlightPathChange])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key === 'Backspace' && e.altKey && spotlightPath.length > 0) {
        e.preventDefault()
        goUp()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, spotlightPath.length, goUp])

  if (!open) return null

  const atLeafLike =
    containerKind === 'scalar' ||
    containerKind === 'null' ||
    allEntries.length === 0

  return (
    <motion.div
      ref={dialogRef}
      role="presentation"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6"
    >
      <motion.button
        type="button"
        aria-label="Close spotlight"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-zinc-950/75 backdrop-blur-md"
        onClick={onClose}
      />

      <motion.div
        role="dialog"
        aria-modal
        aria-labelledby={titleId}
        initial={{ opacity: 0, scale: 0.94, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 16 }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 flex max-h-[min(92vh,44rem)] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-2 border-violet-500/50 bg-white shadow-[0_0_0_1px_rgba(139,92,246,0.18),0_28px_90px_-14px_rgba(0,0,0,0.4)] dark:border-violet-400/40 dark:bg-zinc-900 dark:shadow-[0_0_0_1px_rgba(167,139,250,0.14),0_28px_90px_-14px_rgba(0,0,0,0.55)]"
      >
        <header className="flex items-start gap-3 border-b border-violet-200/80 bg-gradient-to-r from-violet-600/14 via-fuchsia-500/12 to-amber-400/12 px-4 py-3 dark:border-violet-900/50 dark:from-violet-500/22 dark:via-fuchsia-500/18 dark:to-amber-500/12">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white shadow-lg shadow-violet-600/35">
            <Compass className="size-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <p
              id={titleId}
              className="text-sm font-bold tracking-tight text-violet-950 dark:text-violet-100"
            >
              Explore
            </p>
            <p className="text-[11px] leading-snug text-violet-900/85 dark:text-violet-200/90">
              Browse one depth at a time. Click a key to open it.{' '}
              <kbd className="rounded bg-white/70 px-1 font-mono text-[10px] dark:bg-zinc-800/90">
                Esc
              </kbd>{' '}
              closes.{' '}
              <kbd className="rounded bg-white/70 px-1 font-mono text-[10px] dark:bg-zinc-800/90">
                Alt+Backspace
              </kbd>{' '}
              goes up.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg border border-violet-300/80 bg-white/90 p-2 text-violet-900 hover:bg-white dark:border-violet-700 dark:bg-zinc-800 dark:text-violet-100 dark:hover:bg-zinc-700"
            aria-label="Close spotlight"
          >
            <X className="size-5" />
          </button>
        </header>

        <div className="scrollbar-interact min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <nav
            className="mb-3 flex flex-wrap items-center gap-1 text-xs"
            aria-label="Spotlight path"
          >
            <button
              type="button"
              onClick={() => onSpotlightPathChange([])}
              className={`rounded-md px-2 py-1 font-mono hover:bg-violet-100 dark:hover:bg-violet-950/50 ${spotlightPath.length === 0 ? 'bg-violet-200/80 font-semibold text-violet-950 dark:bg-violet-900/60 dark:text-violet-100' : 'text-zinc-600 dark:text-zinc-400'}`}
            >
              (root)
            </button>
            {spotlightPath.map((seg, i) => {
              const prefix = spotlightPath.slice(0, i + 1)
              const label = typeof seg === 'number' ? `[${seg}]` : seg
              return (
                <span key={i} className="flex items-center gap-1">
                  <span className="text-zinc-400">/</span>
                  <button
                    type="button"
                    onClick={() => onSpotlightPathChange(prefix)}
                    className={`rounded-md px-2 py-1 font-mono hover:bg-violet-100 dark:hover:bg-violet-950/50 ${i === spotlightPath.length - 1 ? 'bg-violet-200/80 font-semibold text-violet-950 dark:bg-violet-900/60 dark:text-violet-100' : 'text-zinc-600 dark:text-zinc-400'}`}
                  >
                    {label}
                  </button>
                </span>
              )
            })}
          </nav>

          <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Current path
          </p>
          <p className="mb-3 break-all font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            {pathStr}
          </p>

          {hint && (
            <div className="mb-3 rounded-lg border border-amber-200/90 bg-amber-50/90 px-3 py-2 dark:border-amber-900/50 dark:bg-amber-950/40">
              <p className="text-[10px] font-bold uppercase tracking-wide text-amber-900 dark:text-amber-200">
                Hint
              </p>
              <p className="text-sm text-amber-950 dark:text-amber-50">
                {hint.label}
              </p>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={pathStr}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              {atLeafLike ? (
                <div className="space-y-3">
                  {containerKind !== 'scalar' && containerKind !== 'null' && (
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      No keys at this level — this node is a leaf in the tree.
                    </p>
                  )}
                  {valueSpotlight(container, containerKind)}
                </div>
              ) : (
                <>
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                      {allEntries.length} key{allEntries.length === 1 ? '' : 's'}{' '}
                      at this depth
                    </p>
                    {showKeyFilter && (
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {filteredEntries.length} shown
                      </span>
                    )}
                  </div>

                  {showKeyFilter && (
                    <div className="mb-3">
                      <label
                        htmlFor={filterId}
                        className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                      >
                        <Search className="size-3.5 shrink-0" aria-hidden />
                        Filter keys at this depth
                      </label>
                      <input
                        id={filterId}
                        type="search"
                        value={keyFilter}
                        onChange={(e) => setKeyFilter(e.target.value)}
                        placeholder="Type to narrow…"
                        className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm text-zinc-900 outline-none ring-violet-500/0 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                    </div>
                  )}

                  {filteredEntries.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-3 py-6 text-center text-sm text-zinc-600 dark:border-zinc-600 dark:bg-zinc-900/40 dark:text-zinc-400">
                      No keys match your filter. Clear the search or go up a
                      level.
                    </p>
                  ) : (
                    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {filteredEntries.map((e) => {
                        const childPath = [...spotlightPath, e.segment]
                        const childVal = getAt(root, childPath)
                        const ck = nodeKind(childVal)
                        const preview =
                          ck === 'map'
                            ? mapKeysTypePreview(childVal, 72)
                            : ck === 'seq'
                              ? seqItemTypesPreview(childVal, 72)
                              : scalarPreview(childVal, 48)
                        const canDive = ck === 'map' || ck === 'seq'

                        return (
                          <li key={String(e.segment)}>
                            <button
                              type="button"
                              onClick={() => dive(e.segment)}
                              className="flex w-full flex-col gap-1 rounded-xl border border-zinc-200/90 bg-zinc-50/90 p-3 text-left transition hover:border-violet-400/60 hover:bg-violet-50/50 hover:shadow-md dark:border-zinc-700 dark:bg-zinc-800/50 dark:hover:border-violet-500/40 dark:hover:bg-violet-950/20"
                            >
                              <div className="flex items-center gap-2">
                                <CornerDownRight className="size-4 shrink-0 text-violet-500 dark:text-violet-400" />
                                <span className="truncate font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                                  {e.label}
                                </span>
                                <span className="ml-auto shrink-0 rounded-md bg-zinc-200/80 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">
                                  {shortDataType(childVal)}
                                </span>
                              </div>
                              <p className="line-clamp-2 pl-6 text-left font-mono text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                                {preview}
                              </p>
                              {canDive && (
                                <span className="pl-6 text-[10px] font-medium text-violet-600 dark:text-violet-400">
                                  Open →
                                </span>
                              )}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="flex flex-wrap items-center gap-2 border-t border-zinc-200 bg-zinc-50/95 px-3 py-3 dark:border-zinc-800 dark:bg-zinc-950/85">
          <button
            type="button"
            data-tour-primary="true"
            disabled={spotlightPath.length === 0}
            onClick={goUp}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          >
            <ChevronLeft className="size-4" aria-hidden />
            Up one level
          </button>
          <p className="ml-auto max-w-[14rem] text-right text-[10px] leading-snug text-zinc-500 dark:text-zinc-400">
            Columns stay synced with this path.
          </p>
        </footer>
      </motion.div>
    </motion.div>
  )
}
