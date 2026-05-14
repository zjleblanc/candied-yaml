export type PathSegment = string | number

const IDENT = /^[a-zA-Z_][a-zA-Z0-9_]*$/

function quoteKey(k: string): string {
  if (IDENT.test(k)) return k
  return JSON.stringify(k)
}

/** Human / copy-friendly path like `tasks[0].copy` */
export function pathToString(path: PathSegment[]): string {
  if (path.length === 0) return '(root)'
  let out = ''
  for (const seg of path) {
    if (typeof seg === 'number') out += `[${seg}]`
    else out += (out ? '.' : '') + quoteKey(seg)
  }
  return out
}

export function pathSegmentsEqual(a: PathSegment, b: PathSegment): boolean {
  return a === b
}
