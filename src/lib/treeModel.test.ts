import { describe, expect, it } from 'vitest'
import { navigateTrail } from './navigation'
import { countNodes, getAt, listChildren, mapKeysTypePreview, seqItemTypesPreview } from './treeModel'

describe('treeModel', () => {
  it('getAt traverses maps and arrays', () => {
    const data = { a: [{ b: 2 }] }
    expect(getAt(data, ['a', 0, 'b'])).toBe(2)
  })

  it('listChildren orders map keys', () => {
    const data = { z: 1, a: 2 }
    expect(listChildren(data).map((c) => c.label)).toEqual(['a', 'z'])
  })

  it('countNodes sums tree size', () => {
    expect(countNodes({ x: [1, 2] })).toBeGreaterThan(3)
  })

  it('mapKeysTypePreview lists key names and types', () => {
    const m = { name: 'x', count: 1, nested: { a: 1 }, items: [1, 2] }
    expect(mapKeysTypePreview(m, 200)).toContain('name: string')
    expect(mapKeysTypePreview(m, 200)).toContain('count: number')
    expect(mapKeysTypePreview(m, 200)).toContain('nested: map')
    expect(mapKeysTypePreview(m, 200)).toContain('items: seq')
  })

  it('seqItemTypesPreview uses uniform notation when homogenous', () => {
    expect(seqItemTypesPreview([{}, {}], 80)).toBe('2× map')
    expect(seqItemTypesPreview([1, 2, 3], 80)).toBe('3× number')
  })

  it('seqItemTypesPreview lists mixed element types', () => {
    expect(seqItemTypesPreview([1, 'a', []], 120)).toMatch(/\[0\] number/)
    expect(seqItemTypesPreview([1, 'a', []], 120)).toMatch(/\[1\] string/)
    expect(seqItemTypesPreview([1, 'a', []], 120)).toMatch(/\[2\] seq/)
  })
})

describe('navigateTrail', () => {
  const root = { a: { b: 1 }, c: [10, 20] }

  it('down from root selects first key', () => {
    expect(navigateTrail(root, [], 'down')).toEqual(['a'])
  })

  it('right drills into first child', () => {
    expect(navigateTrail(root, ['a'], 'right')).toEqual(['a', 'b'])
  })

  it('left pops', () => {
    expect(navigateTrail(root, ['a', 'b'], 'left')).toEqual(['a'])
  })

  it('moves between siblings', () => {
    expect(navigateTrail(root, ['a'], 'down')).toEqual(['c'])
    expect(navigateTrail(root, ['c'], 'up')).toEqual(['a'])
  })
})
