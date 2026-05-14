import type { PathSegment } from './paths'
import { pathSegmentsEqual } from './paths'
import { visibleListChildren } from './pathFilter'

export function navigateTrail(
  root: unknown,
  trail: PathSegment[],
  dir: 'left' | 'right' | 'up' | 'down',
  pathFilter: RegExp | null = null,
): PathSegment[] {
  if (dir === 'left') {
    return trail.slice(0, -1)
  }

  if (dir === 'right') {
    const kids = visibleListChildren(root, trail, pathFilter)
    if (kids.length === 0) return trail
    return [...trail, kids[0].segment]
  }

  if (trail.length === 0) {
    if (dir === 'down' || dir === 'up') {
      const sibs = visibleListChildren(root, [], pathFilter)
      if (sibs.length === 0) return trail
      if (dir === 'down') return [sibs[0].segment]
      return trail
    }
    return trail
  }

  const parentPath = trail.slice(0, -1)
  const last = trail[trail.length - 1]
  const sibs = visibleListChildren(root, parentPath, pathFilter)
  const idx = sibs.findIndex((s) => pathSegmentsEqual(s.segment, last))

  if (dir === 'down') {
    if (idx >= 0 && idx < sibs.length - 1) {
      return [...parentPath, sibs[idx + 1].segment]
    }
    if (idx === -1 && sibs.length > 0) return [...parentPath, sibs[0].segment]
    return trail
  }

  if (dir === 'up') {
    if (idx > 0) return [...parentPath, sibs[idx - 1].segment]
    if (idx === 0) return parentPath
    return trail
  }

  return trail
}
