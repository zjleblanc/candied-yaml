/**
 * Structure-based hints for demo UX only — not semantic analysis of Ansible
 * or guaranteed classification of real playbooks/inventories.
 */
import type { PathSegment } from './paths'
import { getAt, nodeKind } from './treeModel'

export type AnsibleHint =
  | 'play'
  | 'tasks'
  | 'vars'
  | 'handler'
  | 'role'
  | 'inventory'
  | 'unknown'

export type HintConfidence = 'low' | 'medium'

export interface NodeHint {
  hint: AnsibleHint
  label: string
  confidence: HintConfidence
}

const PLAY_KEYS = new Set([
  'hosts',
  'tasks',
  'handlers',
  'vars',
  'vars_files',
  'roles',
  'gather_facts',
  'become',
  'name',
  'serial',
  'strategy',
  'environment',
])

const MODULE_KEYS = new Set([
  'ping',
  'assert',
  'debug',
  'copy',
  'template',
  'command',
  'shell',
  'file',
  'stat',
  'set_fact',
  'include_tasks',
  'import_tasks',
  'include_role',
  'import_role',
  'meta',
  'fail',
  'pause',
  'block',
  'rescue',
  'always',
  'notify',
  'listen',
  'when',
  'register',
  'loop',
  'until',
  'retries',
  'delay',
  'changed_when',
  'failed_when',
])

const VARS_KEYS = new Set(['vars', 'vars_files', 'environment'])

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return (
    v !== null &&
    typeof v === 'object' &&
    !Array.isArray(v) &&
    !(v instanceof Date)
  )
}

function isTaskLikeMap(m: Record<string, unknown>): boolean {
  const keys = Object.keys(m)
  const hasModule = keys.some((k) => MODULE_KEYS.has(k))
  const hasName = typeof m.name === 'string'
  const hasBlock = m.block !== undefined || m.rescue !== undefined
  return (hasName && hasModule) || hasBlock || (hasModule && keys.length <= 8)
}

function seqOfTaskLikeMaps(seq: unknown[]): boolean {
  if (seq.length === 0) return false
  const maps = seq.filter(isPlainObject) as Record<string, unknown>[]
  if (maps.length < Math.max(1, Math.floor(seq.length * 0.6))) return false
  const taskish = maps.filter(isTaskLikeMap).length
  return taskish >= Math.max(1, Math.floor(maps.length * 0.5))
}

function looksLikePlayMap(m: Record<string, unknown>): boolean {
  const keys = new Set(Object.keys(m))
  const hasHosts = keys.has('hosts')
  const hasTasks = keys.has('tasks')
  const playishHits = [...keys].filter((k) => PLAY_KEYS.has(k)).length
  return (hasHosts && hasTasks) || (hasHosts && playishHits >= 3)
}

function looksLikeInventoryGroup(m: Record<string, unknown>): boolean {
  return (
    m.children !== undefined ||
    m.hosts !== undefined ||
    (m.vars !== undefined && (m.children !== undefined || m.hosts !== undefined))
  )
}

function looksLikeInventoryMap(m: Record<string, unknown>): boolean {
  const entries = Object.entries(m)
  if (entries.length === 0) return false
  let score = 0
  for (const [, v] of entries) {
    if (!isPlainObject(v)) continue
    const vk = Object.keys(v)
    if (vk.includes('children') || vk.includes('hosts')) score += 2
    if (vk.includes('vars')) score += 1
  }
  return score >= 2 && score >= Math.min(entries.length, 2)
}

function pathHasStringKey(path: PathSegment[], key: string): boolean {
  return path.some((p) => p === key)
}

export function inferRootBanner(value: unknown): string | null {
  if (!isPlainObject(value)) return null
  if (looksLikePlayMap(value)) {
    return 'Top-level shape resembles an Ansible play or playbook fragment (hint only).'
  }
  if (looksLikeInventoryMap(value)) {
    return 'Top-level shape resembles an inventory-style map of groups (hint only).'
  }
  return null
}

export function inferNodeHint(
  root: unknown,
  path: PathSegment[],
): NodeHint | null {
  const value = getAt(root, path)

  if (path.length === 0) {
    if (isPlainObject(value) && looksLikePlayMap(value)) {
      return {
        hint: 'play',
        label: 'Looks like a play / playbook section',
        confidence: 'medium',
      }
    }
    if (isPlainObject(value) && looksLikeInventoryMap(value)) {
      return {
        hint: 'inventory',
        label: 'Looks like inventory groups',
        confidence: 'medium',
      }
    }
    return null
  }

  const underTasks = pathHasStringKey(path, 'tasks')
  const underHandlers = pathHasStringKey(path, 'handlers')
  const underRoles = pathHasStringKey(path, 'roles')
  const underVars = [...VARS_KEYS].some((k) => pathHasStringKey(path, k))

  if (underTasks) {
    if (isPlainObject(value) && isTaskLikeMap(value)) {
      return {
        hint: 'tasks',
        label: 'Looks like a task entry',
        confidence: 'medium',
      }
    }
    if (Array.isArray(value) && seqOfTaskLikeMaps(value)) {
      return {
        hint: 'tasks',
        label: 'Looks like a task list',
        confidence: 'medium',
      }
    }
  }

  if (underHandlers) {
    if (isPlainObject(value) && isTaskLikeMap(value)) {
      return {
        hint: 'handler',
        label: 'Looks like a handler',
        confidence: 'medium',
      }
    }
  }

  if (underRoles && (typeof value === 'string' || isPlainObject(value))) {
    return {
      hint: 'role',
      label: 'Looks like a role reference',
      confidence: 'low',
    }
  }

  if (underVars) {
    return {
      hint: 'vars',
      label: 'Variables context',
      confidence: 'low',
    }
  }

  if (isPlainObject(value) && looksLikeInventoryGroup(value)) {
    return {
      hint: 'inventory',
      label: 'Looks like an inventory group',
      confidence: 'low',
    }
  }

  if (isPlainObject(value) && looksLikeInventoryMap(value)) {
    return {
      hint: 'inventory',
      label: 'Looks like a group / inventory subtree',
      confidence: 'low',
    }
  }

  if (Array.isArray(value) && seqOfTaskLikeMaps(value)) {
    return {
      hint: 'tasks',
      label: 'Looks like a list of tasks',
      confidence: 'low',
    }
  }

  if (isPlainObject(value) && isTaskLikeMap(value)) {
    const parentPath = path.slice(0, -1)
    const parentVal = getAt(root, parentPath)
    if (Array.isArray(parentVal)) {
      return {
        hint: 'tasks',
        label: 'Could be a task or handler entry',
        confidence: 'low',
      }
    }
  }

  if (nodeKind(value) === 'scalar' && underTasks) {
    return {
      hint: 'tasks',
      label: 'Task field value',
      confidence: 'low',
    }
  }

  return null
}
