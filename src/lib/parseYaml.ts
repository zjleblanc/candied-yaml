import YAML from 'yaml'

export type ParseResult =
  | { ok: true; value: unknown }
  | {
      ok: false
      message: string
      linePos?: number
      colPos?: number
      snippet?: string
    }

export function parseYaml(text: string): ParseResult {
  const trimmed = text.trim()
  if (trimmed === '') {
    return { ok: false, message: 'Empty YAML' }
  }
  try {
    const value = YAML.parse(text, { merge: true })
    return { ok: true, value }
  } catch (e: unknown) {
    const err = e as {
      message?: string
      linePos?: number
      colPos?: number
      snippet?: string
    }
    return {
      ok: false,
      message: err.message ?? String(e),
      linePos: err.linePos,
      colPos: err.colPos,
      snippet: err.snippet,
    }
  }
}
