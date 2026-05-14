import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { appIconUrl } from './installAppIcons'
import { inferNodeHint, inferRootBanner } from './lib/ansible-ish-hints'
import { parseYaml } from './lib/parseYaml'
import type { PathSegment } from './lib/paths'
import { normalizeTrailToFilter } from './lib/pathFilter'
import { countNodes, getAt, listChildren } from './lib/treeModel'
import { ColumnExplorer } from './components/ColumnExplorer'
import { NodeDetail } from './components/NodeDetail'
import { YamlInput } from './components/YamlInput'
import {
  SAMPLE_INVENTORY,
  SAMPLE_NESTED,
  SAMPLE_PLAY,
} from './samples'

const NODE_WARN_THRESHOLD = 2500
const DEBOUNCE_MS = 420
const TOUR_MS = 900

const SAMPLES = [
  { id: 'play', label: 'Sample play', yaml: SAMPLE_PLAY },
  { id: 'inv', label: 'Sample inventory', yaml: SAMPLE_INVENTORY },
  { id: 'nested', label: 'Nested API', yaml: SAMPLE_NESTED },
]

function buildTourSteps(root: unknown, maxSteps = 16): PathSegment[][] {
  const steps: PathSegment[][] = []
  const queue: PathSegment[][] = [[]]
  const seen = new Set<string>()
  while (queue.length > 0 && steps.length < maxSteps) {
    const p = queue.shift()!
    const key = JSON.stringify(p)
    if (seen.has(key)) continue
    seen.add(key)
    steps.push(p)
    const kids = listChildren(getAt(root, p))
    for (const c of kids.slice(0, 4)) {
      queue.push([...p, c.segment])
    }
  }
  return steps
}

export default function App() {
  const [yamlText, setYamlText] = useState(SAMPLE_PLAY)
  const [parsed, setParsed] = useState<unknown | null>(null)
  const [parseError, setParseError] = useState<string | null>(null)
  const [trail, setTrail] = useState<PathSegment[]>([])
  const [nodeCount, setNodeCount] = useState(0)
  const [touring, setTouring] = useState(false)
  const [pathFilterPattern, setPathFilterPattern] = useState('')
  const pathFilterCompiled = useMemo(() => {
    const t = pathFilterPattern.trim()
    if (!t) return { re: null as RegExp | null, error: null as string | null }
    try {
      return { re: new RegExp(t), error: null as string | null }
    } catch (e) {
      return {
        re: null as RegExp | null,
        error: (e as Error).message,
      }
    }
  }, [pathFilterPattern])

  useEffect(() => {
    if (parsed === null) return
    const re = pathFilterCompiled.re
    if (!re) return
    const id = window.requestAnimationFrame(() => {
      setTrail((t) => normalizeTrailToFilter(parsed, t, re))
    })
    return () => cancelAnimationFrame(id)
  }, [parsed, pathFilterPattern, pathFilterCompiled.re])

  const debounceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  )
  const tourIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const applyParsed = useCallback((value: unknown) => {
    setParsed(value)
    setParseError(null)
    setTrail([])
    setNodeCount(countNodes(value))
  }, [])

  const runParse = useCallback(
    (text: string) => {
      const result = parseYaml(text)
      if (result.ok) {
        applyParsed(result.value)
      } else {
        setParsed(null)
        setParseError(
          [
            result.message,
            result.linePos != null
              ? `line ${result.linePos + 1}, col ${(result.colPos ?? 0) + 1}`
              : '',
          ]
            .filter(Boolean)
            .join(' — '),
        )
        setTrail([])
        setNodeCount(0)
      }
    },
    [applyParsed],
  )

  const firstParse = useRef(true)

  useEffect(() => {
    if (firstParse.current) {
      firstParse.current = false
      runParse(yamlText)
      return
    }
    if (debounceTimer.current) clearTimeout(debounceTimer.current)
    debounceTimer.current = setTimeout(() => {
      runParse(yamlText)
    }, DEBOUNCE_MS)
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current)
    }
  }, [yamlText, runParse])

  useEffect(() => {
    if (!touring || parsed === null) {
      if (tourIntervalRef.current != null) {
        clearInterval(tourIntervalRef.current)
        tourIntervalRef.current = null
      }
      return
    }

    const steps = buildTourSteps(parsed)
    const bootId = window.setTimeout(() => {
      if (steps.length === 0) {
        setTouring(false)
        return
      }
      let idx = 0
      setTrail(steps[idx] ?? [])
      tourIntervalRef.current = window.setInterval(() => {
        idx = (idx + 1) % steps.length
        setTrail(steps[idx] ?? [])
      }, TOUR_MS)
    }, 0)

    return () => {
      clearTimeout(bootId)
      if (tourIntervalRef.current != null) {
        clearInterval(tourIntervalRef.current)
        tourIntervalRef.current = null
      }
    }
  }, [touring, parsed])

  const loadSample = useCallback(
    (yaml: string) => {
      setYamlText(yaml)
      runParse(yaml)
    },
    [runParse],
  )

  const banner = parsed ? inferRootBanner(parsed) : null
  const hint = parsed ? inferNodeHint(parsed, trail) : null
  const largeDoc = nodeCount > NODE_WARN_THRESHOLD

  return (
    <div className="flex min-h-screen flex-col bg-zinc-100 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white/90 px-4 py-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-3 sm:items-center">
            <img
              src={appIconUrl}
              alt=""
              width={48}
              height={48}
              className="size-12 shrink-0 rounded-xl shadow-md ring-1 ring-zinc-200/90 dark:ring-zinc-600/80"
              decoding="async"
            />
            <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-2xl">
              Candied YAML
            </h1>
            <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
              Explore YAML interactively for demos. Hints are structural guesses
              only; nothing leaves your browser.
            </p>
            </div>
          </div>
          <button
            type="button"
            disabled={parsed === null}
            onClick={() => {
              setTouring((v) => !v)
            }}
            className="mt-2 inline-flex items-center justify-center gap-2 self-start rounded-lg border border-violet-300 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-900 hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-100 dark:hover:bg-violet-900/40 sm:mt-0"
          >
            <Sparkles className="size-4" aria-hidden />
            {touring ? 'Stop tour' : 'Tour'}
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 p-4 lg:flex-row lg:gap-0">
        <section className="flex min-h-[320px] min-w-0 flex-1 flex-col rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/40 lg:rounded-r-none lg:border-r-0">
          <YamlInput
            value={yamlText}
            onChange={setYamlText}
            onVisualize={() => runParse(yamlText)}
            onLoadSample={loadSample}
            samples={SAMPLES}
          />
          {parseError && (
            <div
              className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-100"
              role="alert"
            >
              {parseError}
            </div>
          )}
          {largeDoc && parsed !== null && (
            <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
              Large tree (~{nodeCount.toLocaleString()} nodes). Navigation may
              feel heavy; consider trimming for smoother demos.
            </p>
          )}
        </section>

        <section className="flex min-h-[420px] min-w-0 flex-[1.4] flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900/40 lg:rounded-l-none">
          {parsed === null ? (
            <div className="flex flex-1 items-center justify-center p-6 text-sm text-zinc-500">
              Fix YAML errors or paste valid YAML to explore.
            </div>
          ) : (
            <>
              {banner && (
                <div className="border-b border-violet-200 bg-violet-50/90 px-3 py-2 text-xs text-violet-950 dark:border-violet-900/40 dark:bg-violet-950/30 dark:text-violet-100">
                  {banner}
                </div>
              )}
              <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                <div className="min-h-[280px] min-w-0 flex-1 lg:min-h-[360px]">
                  <ColumnExplorer
                    root={parsed}
                    trail={trail}
                    onTrailChange={setTrail}
                    pathFilterPattern={pathFilterPattern}
                    pathFilterError={pathFilterCompiled.error}
                    pathFilterRe={pathFilterCompiled.re}
                    onPathFilterChange={setPathFilterPattern}
                  />
                </div>
                <div className="min-h-[200px] w-full shrink-0 lg:w-[min(100%,20rem)]">
                  <NodeDetail root={parsed} trail={trail} hint={hint} />
                </div>
              </div>
            </>
          )}
        </section>
      </main>

      <footer className="border-t border-zinc-200 px-4 py-3 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-500">
        All processing happens in your browser.
      </footer>
    </div>
  )
}
