import { pathToString } from './paths'
import type { PathSegment } from './paths'
import { getAt, listChildren, type ChildEntry } from './treeModel'

const DEFAULT_VISIT_BUDGET = 20_000

/**
 * True if `fullPath` should appear in the tree when filtering with `re`:
 * - the path string for `fullPath` or any of its prefixes matches, or
 * - some descendant path under `fullPath` matches (so you can drill to hits), or
 * - a strict prefix matched in the loop covers the "parent match includes subtree" case
 *   together with prefix checks (prefix of `fullPath` that matches implies this node is on the path to that match).
 *
 * Prefix loop: for path `a.b.c`, tests `a`, `a.b`, `a.b.c`. If `a` matches, children under `a` are included.
 */
export function pathIncludedInFilter(
  root: unknown,
  fullPath: PathSegment[],
  re: RegExp,
  visitBudget = DEFAULT_VISIT_BUDGET,
): boolean {
  if (fullPath.length === 0) return true

  for (let i = 1; i <= fullPath.length; i++) {
    if (re.test(pathToString(fullPath.slice(0, i)))) return true
  }

  let left = visitBudget
  const walk = (val: unknown, p: PathSegment[]): boolean => {
    const children = listChildren(val)
    for (const { segment } of children) {
      if (left <= 0) return false
      left--
      const next = [...p, segment]
      if (re.test(pathToString(next))) return true
      const childVal = getAt(root, next)
      if (walk(childVal, next)) return true
    }
    return false
  }

  const nodeVal = getAt(root, fullPath)
  return walk(nodeVal, fullPath)
}

export function visibleListChildren(
  root: unknown,
  parentPath: PathSegment[],
  re: RegExp | null,
): ChildEntry[] {
  const raw = listChildren(getAt(root, parentPath))
  if (!re) return raw
  return raw.filter((e) =>
    pathIncludedInFilter(root, [...parentPath, e.segment], re),
  )
}

/** Shrink trail until the path is still allowed by the filter (or empty). */
export function normalizeTrailToFilter(
  root: unknown,
  trail: PathSegment[],
  re: RegExp | null,
): PathSegment[] {
  if (!re) return trail
  let t = [...trail]
  while (t.length > 0 && !pathIncludedInFilter(root, t, re)) {
    t = t.slice(0, -1)
  }
  return t
}
