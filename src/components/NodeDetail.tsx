import { useCallback, useState, type ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'
import type { NodeHint } from '../lib/ansible-ish-hints'
import { pathToString } from '../lib/paths'
import type { PathSegment } from '../lib/paths'
import {
  getAt,
  isSeqOfMaps,
  mapEntryPreviewRows,
  mergedSchemaFromSeqOfMaps,
  nodeKind,
  scalarPreview,
} from '../lib/treeModel'

export interface NodeDetailProps {
  root: unknown
  trail: PathSegment[]
  hint: NodeHint | null
  /** Same row as the Focus heading (e.g. collapse control) */
  headerTrailing?: ReactNode
}

const previewListClass =
  'list-none space-y-1 rounded-md bg-zinc-100 p-2 font-mono text-xs leading-snug text-zinc-800 dark:bg-zinc-900 dark:text-zinc-200'

export function NodeDetail({ root, trail, hint, headerTrailing }: NodeDetailProps) {
  const [copied, setCopied] = useState(false)
  const value = getAt(root, trail)
  const kind = nodeKind(value)
  const pathStr = pathToString(trail)
  const seqItems = kind === 'seq' ? (value as unknown[]) : null
  const seqSchema =
    seqItems !== null && isSeqOfMaps(seqItems)
      ? mergedSchemaFromSeqOfMaps(seqItems, 10)
      : null
  const mapPreview = kind === 'map' ? mapEntryPreviewRows(value, 10) : null

  const copyPath = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(pathStr)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }, [pathStr])

  return (
    <aside className="flex h-full min-h-0 flex-col border-t border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-950/50 lg:border-l lg:border-t-0">
      <div className="flex min-w-0 items-center gap-2">
        <h2 className="min-w-0 flex-1 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Focus
        </h2>
        {headerTrailing != null ? (
          <span className="flex shrink-0 items-center">{headerTrailing}</span>
        ) : null}
      </div>
      <p className="mt-1 break-all font-mono text-sm text-zinc-900 dark:text-zinc-100">
        {pathStr}
      </p>
      <button
        type="button"
        onClick={() => void copyPath()}
        className="mt-2 inline-flex items-center gap-1.5 self-start rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
      >
        {copied ? (
          <Check className="size-3.5 text-emerald-600" aria-hidden />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
        {copied ? 'Copied' : 'Copy path'}
      </button>

      <div className="mt-4 rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900/60">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Structure
        </p>
        <p className="mt-1 font-mono text-sm capitalize text-zinc-800 dark:text-zinc-200">
          {kind}
        </p>
      </div>

      {hint && (
        <div className="mt-3 rounded-lg border border-violet-200 bg-violet-50/80 p-3 dark:border-violet-900/50 dark:bg-violet-950/40">
          <p className="text-xs font-medium text-violet-700 dark:text-violet-300">
            Hint ({hint.confidence} confidence)
          </p>
          <p className="mt-1 text-sm text-violet-950 dark:text-violet-100">
            {hint.label}
          </p>
        </div>
      )}

      <div className="scrollbar-interact mt-4 min-h-0 flex-1 overflow-auto">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Value
        </p>
        {kind === 'scalar' || kind === 'null' ? (
          <pre className="mt-2 whitespace-pre-wrap break-words rounded-md bg-zinc-100 p-2 font-mono text-xs leading-relaxed text-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
            {scalarPreview(value, 4000)}
          </pre>
        ) : kind === 'seq' ? (
          <div className="mt-2 space-y-3">
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              Sequence of {(value as unknown[]).length} item(s). Use the columns
              to open an element.
            </p>
            {seqSchema !== null && seqSchema.rows.length > 0 ? (
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Merged schema (key: type)
                </p>
                <ul className={previewListClass}>
                  {seqSchema.rows.map(({ key, types }) => (
                    <li key={key}>
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {key}
                      </span>
                      <span className="text-zinc-400">: </span>
                      <span>{types}</span>
                    </li>
                  ))}
                </ul>
                {seqSchema.extraKeyCount > 0 ? (
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    +{seqSchema.extraKeyCount} more key(s) across items
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : mapPreview !== null ? (
          <div className="mt-2 space-y-2">
            {mapPreview.rows.length === 0 ? (
              <p className="text-sm text-zinc-700 dark:text-zinc-300">Empty map.</p>
            ) : (
              <>
                <ul className={previewListClass}>
                  {mapPreview.rows.map(({ key, preview }) => (
                    <li key={key} className="break-words">
                      <span className="text-sky-800 dark:text-sky-300">{key}</span>
                      <span className="text-zinc-400">: </span>
                      <span>{preview}</span>
                    </li>
                  ))}
                </ul>
                {mapPreview.extraKeyCount > 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    +{mapPreview.extraKeyCount} more key(s). Pick a key in the
                    column to the left.
                  </p>
                ) : (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Pick a key in the column to the left.
                  </p>
                )}
              </>
            )}
          </div>
        ) : null}
      </div>

      <p className="mt-4 text-[11px] leading-snug text-zinc-400 dark:text-zinc-500">
        YAML anchors and merges are resolved in the parser for a single
        navigable tree.
      </p>
    </aside>
  )
}
