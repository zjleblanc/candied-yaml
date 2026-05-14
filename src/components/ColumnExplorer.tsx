import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, ChevronRight, ChevronUp, Filter, Home, X } from 'lucide-react'
import { motion } from 'motion/react'
import { inferNodeHint } from '../lib/ansible-ish-hints'
import { navigateTrail } from '../lib/navigation'
import { pathSegmentsEqual } from '../lib/paths'
import type { PathSegment } from '../lib/paths'
import { visibleListChildren } from '../lib/pathFilter'
import { paneCollapseIconButtonClass } from '../lib/paneCollapseIconButtonClass'
import { getAt } from '../lib/treeModel'
import { NodeRow } from './NodeRow'

export interface ColumnExplorerProps {
  root: unknown
  trail: PathSegment[]
  onTrailChange: (next: PathSegment[]) => void
  pathFilterPattern: string
  pathFilterError: string | null
  pathFilterRe: RegExp | null
  onPathFilterChange: (pattern: string) => void
}

export function ColumnExplorer({
  root,
  trail,
  onTrailChange,
  pathFilterPattern,
  pathFilterError,
  pathFilterRe,
  onPathFilterChange,
}: ColumnExplorerProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [pathHeaderCollapsed, setPathHeaderCollapsed] = useState(false)
  const colCount = Math.max(1, trail.length + 1)

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' })
  }, [trail.length])

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        onTrailChange(navigateTrail(root, trail, 'left', pathFilterRe))
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        onTrailChange(navigateTrail(root, trail, 'right', pathFilterRe))
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        onTrailChange(navigateTrail(root, trail, 'down', pathFilterRe))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        onTrailChange(navigateTrail(root, trail, 'up', pathFilterRe))
      }
    },
    [root, trail, onTrailChange, pathFilterRe],
  )

  const crumbs: { path: PathSegment[]; label: string }[] = [{ path: [], label: 'root' }]
  for (let i = 0; i < trail.length; i++) {
    const seg = trail[i]
    crumbs.push({
      path: trail.slice(0, i + 1),
      label: typeof seg === 'number' ? `[${seg}]` : seg,
    })
  }

  const filterActive = pathFilterPattern.trim() !== ''

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {pathHeaderCollapsed ? (
        <button
          type="button"
          onClick={() => setPathHeaderCollapsed(false)}
          className="flex w-full shrink-0 items-center gap-2 border-b border-zinc-200 bg-zinc-50/80 px-2 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-200 dark:hover:bg-zinc-800"
          title="Expand path filter and root breadcrumb"
          aria-expanded={false}
        >
          <ChevronDown className="size-4 shrink-0 text-amber-50 dark:text-amber-100" aria-hidden />
          <Filter className="size-3.5 shrink-0 text-amber-50 dark:text-amber-100" aria-hidden />
          <span className="min-w-0 truncate">Path filter & root</span>
          {filterActive && (
            <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:bg-amber-950/80 dark:text-amber-200">
              Filter
            </span>
          )}
          {pathFilterError && (
            <span
              className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
              title={pathFilterError}
            >
              Regex error
            </span>
          )}
        </button>
      ) : (
        <>
          <div className="border-b border-zinc-200 px-2 py-2 dark:border-zinc-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <label
                htmlFor="path-filter-input"
                className="flex shrink-0 items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400"
              >
                <Filter className="size-3.5 text-amber-50 dark:text-amber-100" aria-hidden />
                Path filter
              </label>
              <input
                id="path-filter-input"
                type="text"
                value={pathFilterPattern}
                onChange={(e) => onPathFilterChange(e.target.value)}
                spellCheck={false}
                placeholder="Regex on paths, e.g. tasks|vars"
                className="min-w-[8rem] flex-1 rounded-md border border-zinc-300 bg-white px-2 py-1 font-mono text-xs text-zinc-900 outline-none ring-amber-500/0 focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100"
              />
              {filterActive && (
                <button
                  type="button"
                  onClick={() => onPathFilterChange('')}
                  className="rounded-md border border-zinc-300 p-1 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  title="Clear filter"
                >
                  <X className="size-3.5 text-amber-50 dark:text-amber-100" aria-hidden />
                </button>
              )}
              <button
                type="button"
                onClick={() => setPathHeaderCollapsed(true)}
                className={`ml-auto ${paneCollapseIconButtonClass}`}
                title="Collapse path filter and breadcrumb"
                aria-label="Collapse path filter and breadcrumb"
                aria-expanded={true}
              >
                <ChevronUp className="size-3.5 text-amber-50 dark:text-amber-100" aria-hidden />
              </button>
            </div>
            {pathFilterError && (
              <p
                className="mt-1 text-[11px] text-rose-600 dark:text-rose-400"
                role="alert"
              >
                Invalid regex — filter disabled until fixed: {pathFilterError}
              </p>
            )}
          </div>
          <nav
            className="flex flex-wrap items-center gap-1 border-b border-zinc-200 px-2 py-2 text-xs dark:border-zinc-800"
            aria-label="Breadcrumb"
          >
            {crumbs.map((c, i) => (
              <span key={c.path.join('/') || 'root'} className="flex items-center gap-1">
                {i > 0 && (
                  <ChevronRight
                    className="size-3.5 shrink-0 text-amber-50 dark:text-amber-100"
                    aria-hidden
                  />
                )}
                <button
                  type="button"
                  onClick={() => onTrailChange(c.path)}
                  className={[
                    'rounded px-1.5 py-0.5 font-mono hover:bg-zinc-200/80 dark:hover:bg-zinc-800',
                    i === crumbs.length - 1
                      ? 'font-semibold text-amber-700 dark:text-amber-300'
                      : 'text-zinc-600 dark:text-zinc-400',
                  ].join(' ')}
                >
                  {i === 0 ? (
                    <span className="inline-flex items-center gap-1">
                      <Home className="size-3.5 text-amber-50 dark:text-amber-100" aria-hidden />
                      root
                    </span>
                  ) : (
                    c.label
                  )}
                </button>
              </span>
            ))}
          </nav>
        </>
      )}

      <div
        ref={scrollRef}
        role="tree"
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="scrollbar-interact flex min-h-0 flex-1 gap-0 overflow-x-auto overflow-y-hidden outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-zinc-950"
      >
        {Array.from({ length: colCount }, (_, j) => {
          const parentPath = trail.slice(0, j)
          const entries = visibleListChildren(root, parentPath, pathFilterRe)
          const selectedSeg = j < trail.length ? trail[j] : undefined

          return (
            <motion.div
              layout
              key={j}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              className="flex min-h-0 w-[13.5rem] shrink-0 flex-col gap-1 border-r border-zinc-200 bg-zinc-50/50 p-2 dark:border-zinc-800 dark:bg-zinc-900/30"
            >
              <p className="shrink-0 px-1 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                {j === 0 ? 'Document' : `Depth ${j}`}
              </p>
              <div className="scrollbar-interact flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
                {entries.length === 0 ? (
                  <p className="px-1 text-xs text-zinc-500">No children</p>
                ) : (
                  entries.map((e) => {
                    const childPath = [...parentPath, e.segment]
                    const hint = inferNodeHint(root, childPath)?.hint ?? null
                    const selected =
                      selectedSeg !== undefined &&
                      pathSegmentsEqual(e.segment, selectedSeg)

                    return (
                      <NodeRow
                        key={String(e.segment)}
                        label={e.label}
                        value={getAt(root, childPath)}
                        selected={selected}
                        hint={hint}
                        onSelect={() => onTrailChange(childPath)}
                      />
                    )
                  })
                )}
              </div>
            </motion.div>
          )
        })}
      </div>
      <p className="border-t border-zinc-200 px-2 py-1.5 text-[10px] text-zinc-500 dark:border-zinc-800">
        Columns: click a row or use arrow keys when this area is focused (Tab
        into the explorer).
      </p>
    </div>
  )
}
