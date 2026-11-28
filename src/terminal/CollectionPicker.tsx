// "Which one am I editing, or am I making a new one?" (user 2026-11-21: the top of Entities cards and Events logs
// was confusing; then "the cards are too chunky, someone might add a bunch"). Your things as a row of slim chips
// (name and a small count; the one being edited filled, with a pencil), and a dashed "+ New …" chip that opens its
// own small panel. Under it, EditingBar: one slim line with the name to rename in place, what's in it, a hint and
// its actions.
import { Pencil, Plus, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { ui } from './settingsUi'

/** short: the little count on the chip; meta: the longer description (its tooltip). */
export type PickerItem = { id: string; name: string; short?: ReactNode; meta?: string; dot?: string }

export function CollectionPicker({ items, active, onPick, newLabel, creating, onNew, onCancelNew, newPanel, label }: {
  items: PickerItem[]
  active: string | null
  onPick: (id: string) => void
  newLabel: string
  /** The "new" panel is open. */
  creating: boolean
  onNew: () => void
  onCancelNew: () => void
  /** What making a new one needs (a name, other ways to start one). */
  newPanel: ReactNode
  label: string
}) {
  return (
    <div className="flex flex-col gap-3">
      <div role="list" aria-label={label} className="flex flex-wrap items-center gap-1.5">
        {items.map((it) => {
          const on = it.id === active && !creating
          return (
            <button
              key={it.id}
              role="listitem"
              type="button"
              aria-current={on ? 'true' : undefined}
              title={it.meta}
              onClick={() => onPick(it.id)}
              className={cn(
                'inline-flex h-9 max-w-64 items-center gap-2 rounded-full border px-3.5 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]',
                on ? 'border-[var(--t-cyan)] bg-[var(--t-sel)] font-semibold text-[var(--t-text)]' : 'border-[var(--t-border-strong)] bg-[var(--t-raised)] text-[var(--t-text)] hover:bg-[var(--t-hover)]',
              )}
            >
              {on ? <Pencil className="size-3.5 shrink-0 text-[var(--t-cyan)]" /> : it.dot && <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: it.dot }} />}
              <span className="truncate">{it.name}</span>
              {it.short !== undefined && <span className="shrink-0 text-[12px] font-normal text-[var(--t-muted)]">{it.short}</span>}
            </button>
          )
        })}
        <button
          type="button"
          onClick={creating ? onCancelNew : onNew}
          aria-expanded={creating}
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed px-3.5 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]',
            creating ? 'border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_10%,transparent)] text-[var(--t-text)]' : 'border-[var(--t-border-strong)] text-[var(--t-cyan)] hover:border-[var(--t-cyan)]',
          )}
        >
          <Plus className="size-4" /> {newLabel}
        </button>
      </div>
      {creating && (
        <div className="flex flex-col gap-4 rounded-xl border border-[var(--t-cyan)] bg-[var(--t-surface)] p-4">
          <div className="flex items-center gap-2">
            <span className="flex-1 text-[15px] font-semibold text-[var(--t-text)]">{newLabel}</span>
            <button type="button" className={ui.icon} onClick={onCancelNew} aria-label="Cancel">
              <X className="size-4" />
            </button>
          </div>
          {newPanel}
        </div>
      )}
    </div>
  )
}

/** The thing picked above, as one slim line: its name (click to rename), what's in it, a hint, and its actions. */
export function EditingBar({ name, onRename, meta, actions, hint }: { name: string; onRename: (n: string) => void; meta?: ReactNode; actions?: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--t-border)] pb-3">
      <Pencil aria-hidden className="size-4 shrink-0 text-[var(--t-cyan)]" />
      <input
        key={name}
        defaultValue={name}
        onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== name && onRename(e.target.value.trim())}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        aria-label="Name"
        title="click to rename"
        size={Math.max(6, name.length + 2)}
        className="-ml-1 h-9 min-w-0 rounded-lg border border-transparent bg-transparent px-1.5 text-[17px] font-semibold text-[var(--t-text)] outline-none hover:border-[var(--t-border)] focus:border-[var(--t-cyan)] focus:bg-[var(--t-raised)]"
      />
      {meta && <span className={ui.hint}>{meta}</span>}
      {hint && <span className={ui.hint}>· {hint}</span>}
      <span className="flex-1" />
      <span className="flex items-center gap-1">{actions}</span>
    </div>
  )
}

/** A quiet text button for the editing line's actions. */
export const barAction = 'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13.5px] text-[var(--t-muted)] outline-none hover:bg-[var(--t-hover)] hover:text-[var(--t-text)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]'
