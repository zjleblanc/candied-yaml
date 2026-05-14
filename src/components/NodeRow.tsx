import type { LucideIcon } from 'lucide-react'
import {
  Boxes,
  Braces,
  Hash,
  List,
  type LucideProps,
  Package,
  ScrollText,
  Server,
  Tag,
  Variable,
} from 'lucide-react'
import type { AnsibleHint } from '../lib/ansible-ish-hints'
import { nodeKind, scalarPreview, mapKeysTypePreview, seqItemTypesPreview } from '../lib/treeModel'

const hintIcon: Record<AnsibleHint, LucideIcon> = {
  play: ScrollText,
  tasks: List,
  vars: Variable,
  handler: Tag,
  role: Package,
  inventory: Server,
  unknown: Boxes,
}

const hintStyles: Record<
  AnsibleHint,
  { badge: string; icon: LucideProps['className'] }
> = {
  play: {
    badge:
      'bg-violet-500/15 text-violet-700 dark:text-violet-300 ring-violet-500/30',
    icon: 'text-violet-600 dark:text-violet-400',
  },
  tasks: {
    badge:
      'bg-sky-500/15 text-sky-800 dark:text-sky-200 ring-sky-500/30',
    icon: 'text-sky-600 dark:text-sky-400',
  },
  vars: {
    badge:
      'bg-amber-500/15 text-amber-900 dark:text-amber-200 ring-amber-500/30',
    icon: 'text-amber-600 dark:text-amber-400',
  },
  handler: {
    badge:
      'bg-rose-500/15 text-rose-800 dark:text-rose-200 ring-rose-500/30',
    icon: 'text-rose-600 dark:text-rose-400',
  },
  role: {
    badge:
      'bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 ring-emerald-500/30',
    icon: 'text-emerald-600 dark:text-emerald-400',
  },
  inventory: {
    badge:
      'bg-cyan-500/15 text-cyan-900 dark:text-cyan-200 ring-cyan-500/30',
    icon: 'text-cyan-600 dark:text-cyan-400',
  },
  unknown: {
    badge: 'bg-zinc-500/10 text-zinc-700 dark:text-zinc-300 ring-zinc-500/25',
    icon: 'text-zinc-500',
  },
}

const KIND_ICONS = {
  map: Braces,
  seq: List,
  scalar: Hash,
  null: Hash,
} as const satisfies Record<
  ReturnType<typeof nodeKind>,
  LucideIcon
>

const KIND_ICON_CLASS: Record<
  ReturnType<typeof nodeKind>,
  NonNullable<LucideProps['className']>
> = {
  map: 'text-sky-600 dark:text-sky-400',
  seq: 'text-amber-600 dark:text-amber-400',
  scalar: 'text-teal-600 dark:text-teal-400',
  null: 'text-rose-600 dark:text-rose-400',
}

export interface NodeRowProps {
  label: string
  value: unknown
  selected: boolean
  onSelect: () => void
  hint: AnsibleHint | null
  rowRef?: React.Ref<HTMLButtonElement>
}

export function NodeRow({
  label,
  value,
  selected,
  onSelect,
  hint,
  rowRef,
}: NodeRowProps) {
  const kind = nodeKind(value)
  const KindIc = KIND_ICONS[kind]
  const preview =
    kind === 'scalar' || kind === 'null'
      ? scalarPreview(value, 56)
      : kind === 'seq'
        ? seqItemTypesPreview(value, 120) ||
          `${(value as unknown[]).length} items`
        : mapKeysTypePreview(value, 120) ||
          `${Object.keys((value as Record<string, unknown>) ?? {}).length} keys`

  const HintIc = hint ? hintIcon[hint] : null
  const styles = hint ? hintStyles[hint] : null

  return (
    <button
      ref={rowRef}
      type="button"
      onClick={onSelect}
      className={[
        'flex w-full min-w-[11rem] max-w-[16rem] flex-col gap-0.5 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors',
        selected
          ? 'border-violet-500 bg-violet-500/10 ring-1 ring-violet-500/40'
          : 'border-zinc-200/80 bg-white hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900/40 dark:hover:bg-zinc-800/60',
      ].join(' ')}
    >
      <div className="flex items-center gap-2">
        <KindIc
          className={`size-4 shrink-0 ${KIND_ICON_CLASS[kind]}`}
          aria-hidden
        />
        <span className="truncate font-mono text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
          {label}
        </span>
        {hint && HintIc && styles && (
          <span
            className={[
              'ml-auto inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset',
              styles.badge,
            ].join(' ')}
          >
            <HintIc className={`size-3 ${styles.icon}`} aria-hidden />
            {hint}
          </span>
        )}
      </div>
      <p className="line-clamp-2 break-words pl-6 font-mono text-xs leading-snug text-zinc-500 dark:text-zinc-400">
        {preview}
      </p>
    </button>
  )
}
