import { describe, expect, it } from 'vitest'
import { inferNodeHint, inferRootBanner } from './ansible-ish-hints'

const samplePlay = {
  name: 'Demo',
  hosts: 'web',
  become: true,
  tasks: [
    { name: 'Ping', ping: {} },
    { name: 'Say hi', debug: { msg: 'Hello' } },
  ],
}

const sampleInventory = {
  web: { hosts: { host1: {}, host2: {} } },
  db: { children: ['web'], vars: { pg: 5432 } },
}

describe('inferRootBanner', () => {
  it('detects play-like root', () => {
    expect(inferRootBanner(samplePlay)).toContain('play')
  })

  it('detects inventory-like root', () => {
    expect(inferRootBanner(sampleInventory)).toContain('inventory')
  })

  it('returns null for arbitrary yaml', () => {
    expect(inferRootBanner({ foo: 1 })).toBeNull()
  })
})

describe('inferNodeHint', () => {
  it('hints play at root', () => {
    expect(inferNodeHint(samplePlay, [])?.hint).toBe('play')
  })

  it('hints task list', () => {
    expect(inferNodeHint(samplePlay, ['tasks'])?.hint).toBe('tasks')
  })

  it('hints task entry', () => {
    expect(inferNodeHint(samplePlay, ['tasks', 0])?.hint).toBe('tasks')
  })

  it('hints inventory subtree', () => {
    expect(inferNodeHint(sampleInventory, ['db'])?.hint).toBe('inventory')
  })
})
