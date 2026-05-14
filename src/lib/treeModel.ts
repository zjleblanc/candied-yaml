import type { PathSegment } from './paths'

export function getAt(data: unknown, path: PathSegment[]): unknown {
  let cur: unknown = data
  for (const p of path) {
    if (cur === null || cur === undefined) return undefined
    if (typeof p === 'number') {
      if (!Array.isArray(cur)) return undefined
      cur = cur[p]
    } else {
      if (typeof cur !== 'object' || Array.isArray(cur)) return undefined
      cur = (cur as Record<string, unknown>)[p]
    }
  }
  return cur
}

export interface ChildEntry {
  segment: PathSegment
  label: string
}

export function listChildren(value: unknown): ChildEntry[] {
  if (value === null || value === undefined) return []
  if (Array.isArray(value)) {
    return value.map((_, i) => ({ segment: i, label: `[${i}]` }))
  }
  if (typeof value === 'object') {
    if (value instanceof Date) return []
    const keys = Object.keys(value as Record<string, unknown>)
    keys.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    return keys.map((k) => ({ segment: k, label: k }))
  }
  return []
}

export function nodeKind(value: unknown): 'map' | 'seq' | 'scalar' | 'null' {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'seq'
  if (typeof value === 'object') {
    if (value instanceof Date) return 'scalar'
    return 'map'
  }
  return 'scalar'
}

/** Short type label for nested values (map/seq/scalars). */
export function shortDataType(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'seq'
  if (typeof value === 'object') {
    if (value instanceof Date) return 'date'
    return 'map'
  }
  if (typeof value === 'number') return 'number'
  if (typeof value === 'boolean') return 'bool'
  if (typeof value === 'string') return 'string'
  if (typeof value === 'bigint') return 'bigint'
  return typeof value
}

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !(value instanceof Date)
  )
}

/** Non-empty array whose every element is a plain object map. */
export function isSeqOfMaps(value: unknown): value is Record<string, unknown>[] {
  if (!Array.isArray(value) || value.length === 0) return false
  return value.every(isPlainRecord)
}

/**
 * Merged key → type string across a sequence of maps (union of `shortDataType`
 * when a key appears with different shapes in different items).
 */
export function mergedSchemaFromSeqOfMaps(
  seq: Record<string, unknown>[],
  maxKeys = 10,
): { rows: Array<{ key: string; types: string }>; extraKeyCount: number } {
  const keyToTypes = new Map<string, Set<string>>()
  for (const obj of seq) {
    for (const k of Object.keys(obj)) {
      let set = keyToTypes.get(k)
      if (!set) {
        set = new Set()
        keyToTypes.set(k, set)
      }
      set.add(shortDataType(obj[k]))
    }
  }
  const keys = [...keyToTypes.keys()].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  )
  const slice = keys.slice(0, maxKeys)
  const rows = slice.map((key) => ({
    key,
    types: [...(keyToTypes.get(key) ?? new Set())].sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true }),
    ).join('|'),
  }))
  return {
    rows,
    extraKeyCount: Math.max(0, keys.length - maxKeys),
  }
}

/** One-line preview for nested values in the Focus panel. */
export function focusValuePreview(value: unknown, maxLen = 72): string {
  const k = nodeKind(value)
  if (k === 'scalar' || k === 'null') return scalarPreview(value, maxLen)
  if (k === 'map') {
    const n = Object.keys(value as Record<string, unknown>).length
    return `map(${n} keys)`
  }
  if (k === 'seq') {
    return `seq(${(value as unknown[]).length})`
  }
  return ''
}

export function mapEntryPreviewRows(
  value: unknown,
  maxKeys = 10,
  valueMaxLen = 72,
): { rows: Array<{ key: string; preview: string }>; extraKeyCount: number } {
  if (!isPlainRecord(value)) return { rows: [], extraKeyCount: 0 }
  const keys = Object.keys(value).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  )
  const slice = keys.slice(0, maxKeys)
  return {
    rows: slice.map((k) => ({
      key: k,
      preview: focusValuePreview(value[k], valueMaxLen),
    })),
    extraKeyCount: Math.max(0, keys.length - maxKeys),
  }
}

/**
 * One-line summary for a map: `key: type · key2: type` (sorted keys), truncated.
 */
export function mapKeysTypePreview(
  value: unknown,
  maxLen = 100,
): string {
  if (!isPlainRecord(value)) return ''
  const keys = Object.keys(value).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  )
  if (keys.length === 0) return 'empty map'
  const parts: string[] = []
  let joined = 0
  for (const k of keys) {
    const disp = k.length > 22 ? `${k.slice(0, 19)}…` : k
    const piece = `${disp}: ${shortDataType(value[k])}`
    const sep = parts.length ? ' · ' : ''
    const nextLen = joined + sep.length + piece.length
    if (nextLen > maxLen && parts.length > 0) {
      const remaining = keys.length - parts.length
      if (remaining > 0) parts.push(`+${remaining} keys`)
      break
    }
    if (parts.length === 0 && piece.length > maxLen) {
      parts.push(`${piece.slice(0, Math.max(1, maxLen - 1))}…`)
      break
    }
    parts.push(piece)
    joined = nextLen
  }
  return parts.join(' · ')
}

/**
 * Summary for a sequence: uniform `n× type` or per-index `[i] type · …`.
 */
export function seqItemTypesPreview(value: unknown, maxLen = 100): string {
  if (!Array.isArray(value)) return ''
  const n = value.length
  if (n === 0) return 'empty seq'
  const types = value.map(shortDataType)
  const first = types[0]
  if (first !== undefined && types.every((t) => t === first)) {
    return `${n}× ${first}`
  }
  const parts: string[] = []
  let joined = 0
  for (let i = 0; i < types.length; i++) {
    const piece = `[${i}] ${types[i]}`
    const sep = parts.length ? ' · ' : ''
    const nextLen = joined + sep.length + piece.length
    if (nextLen > maxLen && parts.length > 0) {
      const remaining = n - parts.length
      if (remaining > 0) parts.push(`… +${remaining}`)
      break
    }
    if (parts.length === 0 && piece.length > maxLen) {
      parts.push(`${piece.slice(0, Math.max(1, maxLen - 1))}…`)
      break
    }
    parts.push(piece)
    joined = nextLen
  }
  return parts.join(' · ')
}

/** Total nodes in the value tree (for large-document warnings). */
export function countNodes(value: unknown): number {
  if (value === null || typeof value !== 'object') return 1
  if (Array.isArray(value)) {
    return 1 + value.reduce<number>((sum, item) => sum + countNodes(item), 0)
  }
  const vals = Object.values(value as Record<string, unknown>)
  return 1 + vals.reduce<number>((sum, item) => sum + countNodes(item), 0)
}

export function scalarPreview(value: unknown, maxLen = 80): string {
  if (value === null) return 'null'
  if (value === undefined) return 'undefined'
  if (typeof value === 'string') {
    const oneLine = value.replace(/\s+/g, ' ').trim()
    return oneLine.length > maxLen ? `${oneLine.slice(0, maxLen)}…` : oneLine
  }
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value)
  try {
    const s = JSON.stringify(value)
    return s.length > maxLen ? `${s.slice(0, maxLen)}…` : s
  } catch {
    return String(value)
  }
}
