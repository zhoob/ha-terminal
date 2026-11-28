// The one look for every part of a card window (user 2026-11-19: "make a template for this and all cards, and way
// more contrast"). Each part is a solid panel with a header (an icon, its name and one line on what it's for)
// over its settings, so the window reads as a few clear blocks instead of loose controls. Every card's own
// options use it too, so all card windows look and read the same.
import { ui } from './settingsUi'
import type { LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ChevronDown, FolderOpen } from 'lucide-react'
import type { HassEntity } from 'home-assistant-js-websocket'
import { formatValue } from './topLayout'
import { cn } from '@/lib/utils'

/** Each section's own colour, from its name (the same name always gets the same one). Only the Dark flat menu style shows it. */
const HUES = ['cyan', 'violet', 'green', 'amber', 'pink'] as const
const hueOf = (title: ReactNode) => {
  const t = typeof title === 'string' ? title : ''
  let h = 0
  for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return HUES[h % HUES.length]
}

// Collapsible like Home Assistant's card editor sections (user 2026-11-19): the header is a button with a chevron.
// overflow-clip (not hidden): clips the same, but lets something inside stay pinned while you scroll (the
// command line preview).
// fixed: always open, no chevron (a section that's the only thing on screen, like one tab of Appearance).
export function CardSection({ icon: Icon, title, help, children, className, defaultOpen = true, fixed }: { icon?: LucideIcon; title: ReactNode; help?: ReactNode; children: ReactNode; className?: string; defaultOpen?: boolean; fixed?: boolean }) {
  const [folded, setOpen] = useState(defaultOpen)
  const open = fixed || folded
  return (
    <section style={{ ['--sec' as string]: `var(--t-${hueOf(title)})` }} className={cn('t-section overflow-clip rounded-xl border border-[var(--t-border-strong)] bg-[color-mix(in_oklab,var(--t-text)_6%,var(--t-pane))] shadow-[0_1px_0_color-mix(in_oklab,var(--t-text)_6%,transparent)_inset]', className)}>
      <button type="button" aria-expanded={open} disabled={fixed} onClick={() => setOpen((o) => !o)} className={cn('t-section-head flex w-full items-center gap-3 bg-[color-mix(in_oklab,var(--t-text)_9%,var(--t-pane))] px-4 py-3 text-left outline-none hover:bg-[color-mix(in_oklab,var(--t-text)_13%,var(--t-pane))] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)] focus-visible:ring-inset', open && 'border-b border-[var(--t-border-strong)]')}>
        {Icon && (
          <span aria-hidden className="t-sec-icon grid size-8 shrink-0 place-items-center rounded-lg bg-[color-mix(in_oklab,var(--t-cyan)_20%,transparent)] text-[var(--t-cyan)]">
            <Icon className="size-4" strokeWidth={2} />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="text-[15px] font-semibold text-[var(--t-text)]">{title}</span>
          {help && <span className={ui.hint}>{help}</span>}
        </span>
        {!fixed && <ChevronDown aria-hidden className={cn('size-5 shrink-0 text-[var(--t-muted)] transition-transform', !open && '-rotate-90')} />}
      </button>
      {open && <div className="flex flex-col gap-5 p-4">{children}</div>}
    </section>
  )
}

/**
 * A list inside a card's options (entities, sensors, calendars, rows), in the entities card's look (user 2026-11-20:
 * "use that style across all card dialogues"): a block with a strong edge, a violet-tinted header bar (icon, name
 * in full white, a count, optional tools on the right), then the rows on a padded body.
 */
export function CardList({ icon: Icon = FolderOpen, title, count, tools, empty, children }: { icon?: LucideIcon; title: ReactNode; count?: number; tools?: ReactNode; empty?: ReactNode; children?: ReactNode }) {
  return (
    <div className="t-list flex flex-col overflow-hidden rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-pane)]">
      <div className="flex min-h-11 items-center gap-1 border-b border-[var(--t-border-strong)] t-list-head bg-[color-mix(in_oklab,var(--t-violet)_18%,var(--t-raised))] py-1.5 pr-1.5 pl-3">
        <Icon className="mr-1 size-[18px] shrink-0 text-[var(--t-violet)]" strokeWidth={1.75} aria-hidden />
        <span className="min-w-0 truncate text-[15px] font-semibold text-[var(--t-text)]">{title}</span>
        {count !== undefined && <span className="ml-1.5 shrink-0 rounded-full bg-[color-mix(in_oklab,var(--t-text)_12%,transparent)] px-2 text-[12px] font-medium text-[var(--t-text)]">{count}</span>}
        <span className="flex-1" />
        {tools}
      </div>
      <div className="flex flex-col gap-1.5 p-2">
        {children}
        {!count && empty && <span className="px-2 py-1 text-[13.5px] text-[var(--t-muted)]">{empty}</span>}
      </div>
    </div>
  )
}

/** One row in a CardList: lighter than the list, with a clear edge that brightens on hover. */
export const ROW = 't-row flex items-center gap-2 rounded-lg border border-[var(--t-border)] bg-[var(--t-raised)] py-1.5 pr-1.5 pl-3 hover:border-[var(--t-border-strong)]'
/** A row's name and its entity id underneath. */
export const ROW_NAME = 'block truncate text-[14.5px] font-medium text-[var(--t-text)]'
export const ROW_ID = 'block truncate font-[family-name:var(--t-font)] text-[12px] text-[var(--t-muted)]'
/** "Add …" at the end of a list: a dashed cyan button across its width. */
export const ADD_BTN = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-dashed border-[color-mix(in_oklab,var(--t-cyan)_55%,transparent)] text-[13.5px] font-medium text-[var(--t-cyan)] outline-none hover:border-solid hover:bg-[color-mix(in_oklab,var(--t-cyan)_12%,transparent)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]'

/** An entity's state as a small chip in its own colour (green on, amber needs a look, grey off). */
export function StateChip({ e }: { e?: HassEntity }) {
  const v = formatValue(e)
  return <span className={cn('hidden max-w-[12ch] shrink-0 truncate rounded-full border border-current/35 bg-[color-mix(in_oklab,currentColor_12%,transparent)] px-2 py-0.5 font-[family-name:var(--t-font)] text-[12.5px] sm:block', v.tone)}>{v.text}</span>
}

/** A setting inside a section: its name, the control, then a short line about it. */
export function CardField({ label, help, children }: { label: ReactNode; help?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className={ui.label}>{label}</span>
      {children}
      {help && <span className="text-[13px] leading-snug text-[var(--t-muted)]">{help}</span>}
    </div>
  )
}
