import { describe, expect, it } from 'vitest'
import { navigateTrail } from './navigation'
import {
  countNodes,
  getAt,
  isSeqOfMaps,
  listChildren,
  mapEntryPreviewRows,
  mapKeysTypePreview,
  mergedSchemaFromSeqOfMaps,
  seqItemTypesPreview,
} from './treeModel'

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

  it('isSeqOfMaps is true only for non-empty arrays of plain objects', () => {
    expect(isSeqOfMaps([{ a: 1 }, { b: 2 }])).toBe(true)
    expect(isSeqOfMaps([])).toBe(false)
    expect(isSeqOfMaps([1, {}])).toBe(false)
    expect(isSeqOfMaps([[]])).toBe(false)
  })

  it('mergedSchemaFromSeqOfMaps unions types per key and caps rows', () => {
    const seq = [{ x: 1, z: true }, { x: 'hi', y: null }]
    const full = mergedSchemaFromSeqOfMaps(seq, 10)
    expect(full.rows.find((r) => r.key === 'x')?.types).toBe('number|string')
    expect(full.rows.find((r) => r.key === 'y')?.types).toBe('null')
    expect(full.rows.find((r) => r.key === 'z')?.types).toBe('bool')
    expect(full.extraKeyCount).toBe(0)

    const capped = mergedSchemaFromSeqOfMaps(seq, 2)
    expect(capped.rows).toHaveLength(2)
    expect(capped.extraKeyCount).toBe(1)
  })

  it('mapEntryPreviewRows lists sorted keys with previews', () => {
    const m = { z: 1, a: { b: 1 }, items: [1] }
    const { rows, extraKeyCount } = mapEntryPreviewRows(m, 10)
    expect(extraKeyCount).toBe(0)
    expect(rows.map((r) => r.key)).toEqual(['a', 'items', 'z'])
    expect(rows.find((r) => r.key === 'z')?.preview).toBe('1')
    expect(rows.find((r) => r.key === 'a')?.preview).toBe('map(1 keys)')
    expect(rows.find((r) => r.key === 'items')?.preview).toBe('seq(1)')
  })

  it('mapEntryPreviewRows truncates to maxKeys', () => {
    const m = Object.fromEntries(
      Array.from({ length: 15 }, (_, i) => [`k${i}`, i]),
    )
    const { rows, extraKeyCount } = mapEntryPreviewRows(m, 10)
    expect(rows).toHaveLength(10)
    expect(extraKeyCount).toBe(5)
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
