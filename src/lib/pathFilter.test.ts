import { describe, expect, it } from 'vitest'
import type { PathSegment } from './paths'
import {
  normalizeTrailToFilter,
  pathIncludedInFilter,
  visibleListChildren,
} from './pathFilter'

const tree = {
  tasks: [{ name: 'a', debug: { msg: 'hi' } }, { name: 'b' }],
  vars: { x: 1 },
}

describe('pathIncludedInFilter', () => {
  it('includes node when its path matches', () => {
    expect(pathIncludedInFilter(tree, ['vars'], /vars/)).toBe(true)
  })

  it('includes descendants when an ancestor path matches', () => {
    expect(pathIncludedInFilter(tree, ['tasks', 0, 'name'], /^tasks$/)).toBe(
      true,
    )
    expect(pathIncludedInFilter(tree, ['tasks', 0, 'debug'], /^tasks$/)).toBe(
      true,
    )
  })

  it('includes parent when only a descendant path matches', () => {
    expect(pathIncludedInFilter(tree, ['tasks'], /msg/)).toBe(true)
    expect(pathIncludedInFilter(tree, ['tasks', 0], /msg/)).toBe(true)
  })

  it('excludes non-matching branches', () => {
    expect(pathIncludedInFilter(tree, ['vars'], /^tasks/)).toBe(false)
  })
})

describe('visibleListChildren', () => {
  it('filters root keys', () => {
    const v = visibleListChildren(tree, [], /^tasks/)
    expect(v.map((c) => c.label)).toEqual(['tasks'])
  })

  it('returns all when filter is null', () => {
    expect(visibleListChildren(tree, [], null).length).toBe(2)
  })
})

describe('normalizeTrailToFilter', () => {
  it('drops invisible suffix segments', () => {
    const trail: PathSegment[] = ['tasks', 0, 'debug', 'msg']
    expect(normalizeTrailToFilter(tree, trail, /^vars$/)).toEqual([])
  })
})
