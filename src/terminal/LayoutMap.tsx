// A live picture of one page for Settings → Views: its left column, its middle (cards and/or the
// terminal, in the chosen place) and its right column. Follows your settings as you change them.
import { cn } from '@/lib/utils'
import type { SidePane } from './sidePanes'
import { sides, type Tab } from './tabs'
import { useTopLayout } from './topLayout'
import { logById, useEvents, type EventLog } from './eventsStore'
import { paneKind } from './sidePanes'
import { cardLabel } from './cardLabel'

const tag = 'text-[11px] font-medium text-[var(--t-muted)]'

function Chip({ p, docks, logs }: { p: SidePane; docks: { id: string; name: string }[]; logs: EventLog[] }) {
  const k = paneKind(p)
  const events = k.kind === 'events'
  const name = p.title?.trim() || (k.kind === 'events' ? logById(logs, k.log).name : k.kind === 'dock' ? (k.dock ? (docks.find((d) => d.id === k.dock)?.name ?? '?') : 'entities') : cardLabel(p.line))
  return (
    <div className={cn('truncate rounded-[3px] border px-1.5 py-1 text-[11px] text-[var(--t-text)]', events ? 'border-[var(--t-amber)]/60 bg-[var(--t-amber)]/10' : k.kind === 'dock' ? 'border-[var(--t-cyan)]/60 bg-[var(--t-cyan)]/10' : 'border-[var(--t-violet)]/60 bg-[var(--t-violet)]/10')} title={name}>
      {name}
    </div>
  )
}

function Column({ panes, docks, logs }: { panes: SidePane[]; docks: { id: string; name: string }[]; logs: EventLog[] }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {panes.map((p) => (
        <Chip key={p.id} p={p} docks={docks} logs={logs} />
      ))}
    </div>
  )
}

export function LayoutMap({ tab }: { tab: Tab }) {
  const docks = useTopLayout((s) => s.docks)
  const logs = useEvents((s) => s.logs)
  // Docks: left and right columns, and full-width rows at the top and the bottom.
  const { left, right, top, bottom } = sides(tab)
  const cards = tab.views.length
  const term = tab.terminal !== 'none'
  // Same rule as the page: on a tall screen a terminal set left or right sits below the cards.
  const place = tab.terminal
  const termBox = (
    <div className="flex min-h-12 min-w-0 flex-1 flex-col justify-between rounded-[3px] border border-[var(--t-cyan)]/60 bg-[var(--t-cyan)]/10 p-1.5">
      <span className={tag}>terminal</span>
      <span className="truncate text-[11px] text-[var(--t-muted)]">❯ _</span>
    </div>
  )
  const cardsBox = (
    <div className="flex min-h-12 min-w-0 flex-[1.6] flex-col gap-1 rounded-[3px] border border-[var(--t-violet)]/60 bg-[var(--t-violet)]/10 p-1.5">
      <span className={tag}>
        {cards} card{cards === 1 ? '' : 's'}
      </span>
      <div className="grid grid-cols-3 gap-1">
        {Array.from({ length: Math.min(cards, 6) }, (_, i) => (
          <span key={i} className="h-3 rounded-[2px] bg-[var(--t-violet)]/40" />
        ))}
      </div>
    </div>
  )
  return (
    <figure aria-label={`Layout of ${tab.name}`} className="rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border-strong)] bg-[var(--t-bg)] p-2.5">
      <div className="mb-2 flex items-center gap-2 border-b border-[var(--t-border)] pb-2">
        <span className="size-1.5 rounded-full bg-[var(--t-muted)]" />
        <span className="min-w-0 flex-1 truncate text-[12px] text-[var(--t-text)]">{tab.name}</span>
      </div>
      {(() => {
        const middle = (
          <div className={cn('flex min-h-0 min-w-0 flex-1 gap-1.5', place === 'below' || !cards ? 'flex-col' : 'flex-row')}>
            {term && place === 'left' && cards > 0 && termBox}
            {cards > 0 && cardsBox}
            {term && (place !== 'left' || !cards) && termBox}
            {!cards && !term && <div className="grid flex-1 place-items-center rounded-[3px] border border-dashed border-[var(--t-border-strong)] px-2 text-center text-[11px] text-[var(--t-muted)]">empty: add cards or a terminal</div>}
          </div>
        )
        const row = (cards: SidePane[]) =>
          cards.length > 0 && (
            <div className="flex h-11 shrink-0 gap-1">
              {cards.map((p) => (
                <div key={p.id} className="min-w-0 flex-1">
                  <Chip p={p} docks={docks} logs={logs} />
                </div>
              ))}
            </div>
          )
        return (
          <div className="flex h-48 flex-col gap-1.5">
            {row(top)}
            <div className={cn('grid min-h-0 flex-1 gap-1.5', left.length && right.length ? 'grid-cols-[1fr_2.6fr_1fr]' : left.length ? 'grid-cols-[1fr_3fr]' : right.length ? 'grid-cols-[3fr_1fr]' : 'grid-cols-1')}>
              {left.length > 0 && <Column panes={left} docks={docks} logs={logs} />}
              {middle}
              {right.length > 0 && <Column panes={right} docks={docks} logs={logs} />}
            </div>
            {row(bottom)}
          </div>
        )
      })()}
      <figcaption className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--t-muted)]">
        <span><span className="mr-1 inline-block size-2 rounded-[2px] bg-[var(--t-violet)]/60" />cards</span>
        <span><span className="mr-1 inline-block size-2 rounded-[2px] bg-[var(--t-cyan)]/70" />terminal · entities</span>
        <span><span className="mr-1 inline-block size-2 rounded-[2px] bg-[var(--t-amber)]/70" />events log</span>
      </figcaption>
    </figure>
  )
}
