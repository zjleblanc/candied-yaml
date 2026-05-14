const LAST_YAML_KEY = 'candied-yaml:last-yaml'
const SAVED_YAMLS_KEY = 'candied-yaml:saved-yamls-v1'

export type SavedYamlEntry = {
  id: string
  name: string
  yaml: string
  savedAt: number
}

function safeGet(key: string): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key: string, value: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // quota or private mode
  }
}

/** Last edited YAML (draft), restored on next visit. */
export function readLastYaml(): string | null {
  return safeGet(LAST_YAML_KEY)
}

export function writeLastYaml(yaml: string): void {
  safeSet(LAST_YAML_KEY, yaml)
}

export function readSavedYamls(): SavedYamlEntry[] {
  const raw = safeGet(SAVED_YAMLS_KEY)
  if (raw == null || raw === '') return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    const out: SavedYamlEntry[] = []
    for (const row of parsed) {
      if (
        row &&
        typeof row === 'object' &&
        typeof (row as SavedYamlEntry).id === 'string' &&
        typeof (row as SavedYamlEntry).name === 'string' &&
        typeof (row as SavedYamlEntry).yaml === 'string' &&
        typeof (row as SavedYamlEntry).savedAt === 'number'
      ) {
        out.push(row as SavedYamlEntry)
      }
    }
    return out
  } catch {
    return []
  }
}

function writeSavedYamls(entries: SavedYamlEntry[]): void {
  safeSet(SAVED_YAMLS_KEY, JSON.stringify(entries))
}

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
}

export function appendSavedYaml(entry: {
  name: string
  yaml: string
  savedAt: number
}): SavedYamlEntry[] {
  const next: SavedYamlEntry = {
    id: newId(),
    name: entry.name.trim(),
    yaml: entry.yaml,
    savedAt: entry.savedAt,
  }
  const list = readSavedYamls()
  const updated = [next, ...list]
  writeSavedYamls(updated)
  return updated
}
