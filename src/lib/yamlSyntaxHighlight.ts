import { Lexer, CST } from 'yaml'

export type YamlHighlightKind =
  | 'comment'
  | 'directive'
  | 'anchor'
  | 'tag'
  | 'alias'
  | 'quoted'
  | 'blockHeader'
  | 'docBoundary'
  | 'punct'
  | 'neutral'
  | 'plain'
  /** Block / flow map key (scalar immediately before `:`) */
  | 'mapKey'
  /** Map value scalar after `:` when not a nested key */
  | 'mapValue'

export type YamlSyntaxPart = { text: string; kind: YamlHighlightKind }

function isLexerControlToken(s: string): boolean {
  return (
    s === CST.BOM ||
    s === CST.DOCUMENT ||
    s === CST.FLOW_END ||
    s === CST.SCALAR
  )
}

function classifyToken(tt: CST.TokenType | null): YamlHighlightKind {
  if (tt === null) return 'plain'
  switch (tt) {
    case 'comment':
      return 'comment'
    case 'directive-line':
      return 'directive'
    case 'anchor':
      return 'anchor'
    case 'tag':
      return 'tag'
    case 'alias':
      return 'alias'
    case 'single-quoted-scalar':
    case 'double-quoted-scalar':
      return 'quoted'
    case 'block-scalar-header':
      return 'blockHeader'
    case 'doc-start':
    case 'doc-end':
      return 'docBoundary'
    case 'flow-map-start':
    case 'flow-map-end':
    case 'flow-seq-start':
    case 'flow-seq-end':
    case 'comma':
    case 'map-value-ind':
    case 'seq-item-ind':
    case 'explicit-key-ind':
    case 'flow-error-end':
      return 'punct'
    case 'space':
    case 'newline':
    case 'byte-order-mark':
      return 'neutral'
    case 'doc-mode':
    case 'scalar':
      return 'neutral'
    default:
      return 'plain'
  }
}

function nextIndexSkippingSpaceTab(parts: YamlSyntaxPart[], from: number): number {
  let j = from
  while (j < parts.length) {
    const p = parts[j]
    if (p.kind === 'neutral' && /^[ \t]*$/.test(p.text)) j++
    else break
  }
  return j
}

function nextIndexSkippingNeutral(parts: YamlSyntaxPart[], from: number): number {
  let j = from
  while (j < parts.length && parts[j].kind === 'neutral') j++
  return j
}

/** True if this plain/quoted token is a map key (only spaces/tabs before the next `:`). */
function isMapKeyScalarAt(parts: YamlSyntaxPart[], i: number): boolean {
  const p = parts[i]
  if (p.kind !== 'plain' && p.kind !== 'quoted') return false
  const j = nextIndexSkippingSpaceTab(parts, i + 1)
  return (
    j < parts.length && parts[j].kind === 'punct' && parts[j].text === ':'
  )
}

/**
 * After a `:` token, the next scalar is a value unless it is itself a nested map key
 * (e.g. `parent:\n  child: 1`).
 */
function applyMapKeyAndValueKinds(parts: YamlSyntaxPart[]): void {
  for (let i = 0; i < parts.length; i++) {
    if (isMapKeyScalarAt(parts, i)) parts[i].kind = 'mapKey'
  }

  for (let i = 0; i < parts.length; i++) {
    if (parts[i].kind !== 'punct' || parts[i].text !== ':') continue
    const j = nextIndexSkippingNeutral(parts, i + 1)
    if (j >= parts.length) continue
    const q = parts[j]
    if (q.kind !== 'plain' && q.kind !== 'quoted') continue
    if (isMapKeyScalarAt(parts, j)) continue
    q.kind = 'mapValue'
  }
}

/**
 * Lexes YAML source using the same `yaml` package lexer used for parsing,
 * and assigns a coarse highlight bucket per token for editor overlay coloring.
 */
export function getYamlSyntaxParts(value: string): YamlSyntaxPart[] {
  if (value.length === 0) return []

  const parts: YamlSyntaxPart[] = []
  const lexer = new Lexer()

  try {
    for (const raw of lexer.lex(value, false)) {
      if (isLexerControlToken(raw)) continue
      parts.push({ text: raw, kind: classifyToken(CST.tokenType(raw)) })
    }
  } catch {
    return [{ text: value, kind: 'plain' }]
  }

  if (parts.length === 0 && value.length > 0) {
    return [{ text: value, kind: 'plain' }]
  }

  applyMapKeyAndValueKinds(parts)
  return parts
}
