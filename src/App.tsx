import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  FileCode2,
  FolderOpen,
} from 'lucide-react'
import candiedYamlTextUrl from './assets/candied_yaml_text.png'
import { appIconUrl } from './installAppIcons'
import { inferNodeHint, inferRootBanner } from './lib/ansible-ish-hints'
import { parseYaml } from './lib/parseYaml'
import type { PathSegment } from './lib/paths'
import { normalizeTrailToFilter } from './lib/pathFilter'
import { paneCollapseIconButtonClass } from './lib/paneCollapseIconButtonClass'
import { countNodes } from './lib/treeModel'
import {
  appendSavedYaml,
  readLastYaml,
  readSavedYamls,
  writeLastYaml,
} from './lib/yamlStorage'
import { ColumnExplorer } from './components/ColumnExplorer'
import { LoadSavedYamlModal } from './components/LoadSavedYamlModal'
import { NodeDetail } from './components/NodeDetail'
import { SaveYamlModal } from './components/SaveYamlModal'
import { TourModal } from './components/TourModal'
import { YamlInput } from './components/YamlInput'
import {
  SAMPLE_INVENTORY,
  SAMPLE_NESTED,
  SAMPLE_PLAY,
} from './samples'

const NODE_WARN_THRESHOLD = 2500
const DEBOUNCE_MS = 420
const LAST_YAML_PERSIST_MS = 500

const SAMPLES = [
  { id: 'play', label: 'Sample play', yaml: SAMPLE_PLAY },
  { id: 'inv', label: 'Sample inventory', yaml: SAMPLE_INVENTORY },
  { id: 'nested', label: 'Nested API', yaml: SAMPLE_NESTED },
]

function getInitialYamlText(): string {
  const last = readLastYaml()
  if (last != null) return last
  return SAMPLE_PLAY
}

export default function App() {
  const [yamlText, setYamlText] = useState(getInitialYamlText)
  const [yamlLoadBurstSignal, setYamlLoadBurstSignal] = useState(0)
  const [savedSnapshots, setSavedSnapshots] = useState(readSavedYamls)
  const [saveModalOpen, setSaveModalOpen] = useState(false)
  const [loadModalOpen, setLoadModalOpen] = useState(false)
  const [parsed, setParsed] = useState<unknown | null>(null)
  const [parseError, setParseError] = useState<string | null>(null)
  const [trail, setTrail] = useState<PathSegment[]>([])
  const [nodeCount, setNodeCount] = useState(0)
  const [tourOpen, setTourOpen] = useState(false)
  const [yamlPaneCollapsed, setYamlPaneCollapsed] = useState(false)
  const [focusPaneCollapsed, setFocusPaneCollapsed] = useState(false)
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
  const lastYamlPersistTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  )

  useEffect(() => {
    if (lastYamlPersistTimer.current) clearTimeout(lastYamlPersistTimer.current)
    lastYamlPersistTimer.current = setTimeout(() => {
      writeLastYaml(yamlText)
    }, LAST_YAML_PERSIST_MS)
    return () => {
      if (lastYamlPersistTimer.current) clearTimeout(lastYamlPersistTimer.current)
    }
  }, [yamlText])

  const yamlTextRef = useRef(yamlText)
  yamlTextRef.current = yamlText

  useEffect(() => {
    const flush = () => {
      writeLastYaml(yamlTextRef.current)
    }
    window.addEventListener('pagehide', flush)
    window.addEventListener('beforeunload', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('beforeunload', flush)
    }
  }, [])

  const handleSpotlightPathChange = useCallback((path: PathSegment[]) => {
    setTrail(path)
  }, [])

  const openSpotlight = useCallback(() => {
    setTrail([])
    setTourOpen(true)
  }, [])

  const applyParsed = useCallback((value: unknown) => {
    setTourOpen(false)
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

  const loadSample = useCallback(
    (yaml: string) => {
      setYamlText(yaml)
      runParse(yaml)
      setYamlLoadBurstSignal((n) => n + 1)
    },
    [runParse],
  )

  const handleNamedSave = useCallback(
    (name: string) => {
      const next = appendSavedYaml({
        name,
        yaml: yamlText,
        savedAt: Date.now(),
      })
      setSavedSnapshots(next)
      setSaveModalOpen(false)
    },
    [yamlText],
  )

  const banner = parsed ? inferRootBanner(parsed) : null
  const hint = parsed ? inferNodeHint(parsed, trail) : null
  const largeDoc = nodeCount > NODE_WARN_THRESHOLD

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-zinc-100 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="shrink-0 border-b border-zinc-200 bg-white/90 px-4 py-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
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
            <div className="min-w-0">
              <img
                src={candiedYamlTextUrl}
                alt="Candied YAML"
                className="h-12 w-auto max-w-[calc(100vw-5.5rem)] object-contain object-left sm:max-w-none"
                decoding="async"
              />
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 self-start sm:mt-0 sm:self-end">
            {savedSnapshots.length > 0 ? (
              <button
                type="button"
                onClick={() => setLoadModalOpen(true)}
                title="Load saved YAML"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                <FolderOpen className="size-4 text-amber-50 dark:text-amber-100" aria-hidden />
                Load
              </button>
            ) : null}
            <button
              type="button"
              disabled={parsed === null}
              onClick={openSpotlight}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100 dark:hover:bg-amber-900/40"
            >
              <Compass className="size-4 text-amber-50 dark:text-amber-100" aria-hidden />
              Explore
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col gap-4 overflow-hidden p-4 lg:flex-row lg:gap-0">
        <section
          className={[
            'relative flex min-w-0 flex-col rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900/40 lg:rounded-r-none lg:border-r-0',
            yamlPaneCollapsed
              ? 'min-h-0 shrink-0 p-1 lg:w-12 lg:min-h-[min(100%,28rem)] lg:self-stretch lg:p-1'
              : 'min-h-0 flex-1 flex-col overflow-hidden p-4',
          ].join(' ')}
        >
          {yamlPaneCollapsed ? (
            <div className="flex min-h-0 flex-1 flex-col lg:items-center lg:py-2">
              <button
                type="button"
                onClick={() => setYamlPaneCollapsed(false)}
                className="flex w-full flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 lg:flex-col lg:gap-3 lg:px-1 lg:py-4"
                title="Expand YAML input"
                aria-expanded={false}
              >
                <ChevronRight className="size-4 shrink-0 text-amber-50 dark:text-amber-100" aria-hidden />
                <FileCode2 className="size-5 text-amber-50 dark:text-amber-100" aria-hidden />
                <span className="lg:[writing-mode:vertical-rl] lg:rotate-180 lg:text-[11px] lg:font-semibold lg:uppercase lg:tracking-wide lg:text-zinc-500">
                  YAML
                </span>
              </button>
            </div>
          ) : (
            <>
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <YamlInput
                  value={yamlText}
                  onChange={setYamlText}
                  onVisualize={() => runParse(yamlText)}
                  onLoadSample={loadSample}
                  samples={SAMPLES}
                  yamlLoadBurstSignal={yamlLoadBurstSignal}
                  onSaveForLater={() => setSaveModalOpen(true)}
                  headerTrailing={
                    <button
                      type="button"
                      onClick={() => setYamlPaneCollapsed(true)}
                      className={paneCollapseIconButtonClass}
                      title="Collapse YAML input"
                      aria-label="Collapse YAML input"
                      aria-expanded={true}
                    >
                      <ChevronLeft className="size-3.5 text-amber-50 dark:text-amber-100" aria-hidden />
                    </button>
                  }
                />
              </div>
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
            </>
          )}
        </section>

        <section className="relative flex min-h-0 min-w-0 flex-[1.4] flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900/40 lg:rounded-l-none">
          {parsed === null ? (
            <div className="flex flex-1 items-center justify-center p-6 text-sm text-zinc-500">
              Fix YAML errors or paste valid YAML to explore.
            </div>
          ) : (
            <>
              {banner && (
                <div className="border-b border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
                  {banner}
                </div>
              )}
              <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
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
                <div
                  className={[
                    'flex min-h-[200px] shrink-0 flex-col border-t border-zinc-200 dark:border-zinc-800 lg:min-h-0 lg:border-t-0 lg:border-l',
                    focusPaneCollapsed
                      ? 'w-full lg:w-12 lg:self-stretch'
                      : 'w-full lg:w-[min(100%,20rem)]',
                  ].join(' ')}
                >
                  {focusPaneCollapsed ? (
                    <button
                      type="button"
                      onClick={() => setFocusPaneCollapsed(false)}
                      className="flex w-full flex-1 items-center justify-center gap-2 rounded-none bg-zinc-50/80 px-2 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:bg-zinc-950/50 dark:text-zinc-200 dark:hover:bg-zinc-900 lg:min-h-0 lg:flex-col lg:gap-3 lg:py-4"
                      title="Expand Focus panel"
                      aria-expanded={false}
                    >
                      <ChevronLeft className="size-4 shrink-0 text-amber-50 dark:text-amber-100 lg:rotate-180" aria-hidden />
                      <span className="lg:[writing-mode:vertical-rl] lg:text-[11px] lg:font-semibold lg:uppercase lg:tracking-wide lg:text-zinc-500">
                        Focus
                      </span>
                    </button>
                  ) : (
                    <div className="flex min-h-0 flex-1 flex-col">
                      <NodeDetail
                        root={parsed}
                        trail={trail}
                        hint={hint}
                        headerTrailing={
                          <button
                            type="button"
                            onClick={() => setFocusPaneCollapsed(true)}
                            className={paneCollapseIconButtonClass}
                            title="Collapse Focus panel"
                            aria-label="Collapse Focus panel"
                            aria-expanded={true}
                          >
                            <ChevronRight className="size-3.5 text-amber-50 dark:text-amber-100" aria-hidden />
                          </button>
                        }
                      />
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </main>

      <footer className="shrink-0 border-t border-zinc-200 px-4 py-3 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-500">
        All processing happens in your browser.
      </footer>

      <AnimatePresence>
        {tourOpen && parsed !== null && (
          <TourModal
            key="spotlight"
            open
            onClose={() => setTourOpen(false)}
            root={parsed}
            spotlightPath={trail}
            onSpotlightPathChange={handleSpotlightPathChange}
          />
        )}
      </AnimatePresence>

      <SaveYamlModal
        open={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        onConfirm={handleNamedSave}
      />
      <LoadSavedYamlModal
        open={loadModalOpen}
        onClose={() => setLoadModalOpen(false)}
        entries={savedSnapshots}
        onLoad={loadSample}
      />
    </div>
  )
}
