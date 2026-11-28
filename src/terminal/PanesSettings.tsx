// A page's docks (user 2026-11-16): the left edge, the right edge, and one full-width strip at the top or
// bottom. Each holds any cards side by side; any one card can be a tabs card. The editor is the same on
// every screen and kept simple: three boxes, each card a row with a drag handle, its name and ×. Drag to
// reorder or to move a card into another dock; click a name for everything else (what it shows, which
// dock, tabs) in the card window.
import { ui } from './settingsUi'
import { useState, type DragEvent, type ReactNode } from 'react'
import { GripVertical, Layers, PanelBottom, PanelLeft, PanelRight, PanelTop, Plus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePageCards } from './pageCards'
import { paneKind, type DockSide, type SidePane } from './sidePanes'
import { useDockedName } from './dockedName'
import { MAX_PER_DOCK, dockCount, useTabs, type Tab } from './tabs'
import { useTermSettings } from './theme'
import { removeWithUndo } from './viewUndo'
import { ADD_BTN, ROW } from './CardSection'

// Each dock is a block in the card windows' list look (CardList): strong edge, tinted header, rows below.
const zone = 't-list flex min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-pane)]'


export function PanesEditor({ tab }: { tab: Tab }) {
  const st = useTabs()
  const nameOf = useDockedName()
  const panes = tab.panes
  const [drag, setDrag] = useState<string | null>(null)
  const [over, setOver] = useState<{ side: DockSide; before: string | null } | null>(null)

  /** Put the dragged card into a dock, before another card (or at the end). */
  const drop = (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (drag && over) {
      const moving = panes.find((p) => p.id === drag)
      if (moving && moving.id !== over.before) {
        const rest = panes.filter((p) => p.id !== drag)
        const at = over.before ? rest.findIndex((p) => p.id === over.before) : rest.length
        st.setPanes(tab.id, [...rest.slice(0, at), { ...moving, side: over.side }, ...rest.slice(at)])
      }
    }
    setDrag(null)
    setOver(null)
  }

  const row = (p: SidePane, side: DockSide) => (
    <div key={p.id}>
      {over?.side === side && over.before === p.id && <div className="mx-2 h-0.5 rounded-full bg-[var(--t-cyan)]" />}
      <div
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData('text/plain', p.id)
          setDrag(p.id)
        }}
        onDragOver={(e) => {
          if (!drag) return
          e.preventDefault()
          e.stopPropagation()
          const r = e.currentTarget.getBoundingClientRect()
          const list = panes.filter((x) => x.side === side)
          const next = list[list.indexOf(p) + 1]
          setOver({ side, before: e.clientY < r.top + r.height / 2 ? p.id : (next?.id ?? null) })
        }}
        onDrop={drop}
        className={cn(ROW, 'group cursor-grab gap-1.5 py-0.5 pr-1 pl-1.5 active:cursor-grabbing', drag === p.id && 'opacity-40')}
      >
        <GripVertical className="size-4 shrink-0 text-[var(--t-muted)]" aria-hidden />
        {p.tabs ? <Layers className="size-4 shrink-0 text-[var(--t-violet)]" aria-hidden /> : <span className={cn('size-2 shrink-0 rounded-full', paneKind(p).kind === 'events' ? 'bg-[var(--t-amber)]' : paneKind(p).kind === 'dock' ? 'bg-[var(--t-cyan)]' : 'bg-[var(--t-violet)]')} aria-hidden />}
        <button type="button" onClick={() => usePageCards.getState().push({ kind: 'card', tab: tab.id, view: p.id })} className="min-w-0 flex-1 truncate rounded-lg px-1 py-1.5 text-left text-[14px] text-[var(--t-text)] outline-none hover:text-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]" title="open its settings">
          {nameOf(p)}
        </button>
        <button type="button" onClick={() => removeWithUndo(nameOf(p), () => st.removeView(tab.id, p.id))} aria-label={`Remove ${nameOf(p)}`} title="remove (you can undo)" className="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--t-muted)] outline-none hover:bg-[var(--t-hover)] hover:text-[var(--t-red)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
          <X className="size-4" />
        </button>
      </div>
    </div>
  )

  const box = (side: DockSide, label: string, icon: ReactNode) => {
    const list = panes.filter((p) => p.side === side)
    const count = dockCount(panes, side)
    const full = count >= MAX_PER_DOCK
    return (
      <div
        key={side}
        role="group"
        aria-label={`${label} dock`}
        className={cn(zone, drag && over?.side === side && 'border-[var(--t-cyan)]')}
        onDragOver={(e) => {
          if (!drag) return
          e.preventDefault()
          if (e.target === e.currentTarget) setOver({ side, before: null })
        }}
        onDrop={drop}
      >
        <div className="flex min-h-10 items-center gap-2 border-b border-[var(--t-border-strong)] t-list-head bg-[color-mix(in_oklab,var(--t-violet)_18%,var(--t-raised))] px-3 py-1.5">
          <span className="text-[var(--t-violet)]">{icon}</span>
          <span className="min-w-0 truncate text-[14px] font-semibold text-[var(--t-text)]">{label} dock</span>
          <span className="rounded-full bg-[color-mix(in_oklab,var(--t-text)_12%,transparent)] px-2 text-[12px] font-medium text-[var(--t-text)]" title={`${count} of ${MAX_PER_DOCK} cards (headings and dividers don’t count)`}>
            {count}/{MAX_PER_DOCK}
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-1.5 p-2" onDragOver={(e) => drag && e.target === e.currentTarget && (e.preventDefault(), setOver({ side, before: null }))} onDrop={drop}>
          {list.map((p) => row(p, side))}
          {over?.side === side && over.before === null && drag && <div className="mx-2 h-0.5 rounded-full bg-[var(--t-cyan)]" />}
          {!list.length && <span className="px-1 py-1 text-[13px] text-[var(--t-muted)]">{drag ? 'Drop here' : 'Empty: not shown.'}</span>}
          <button type="button" className={cn(ADD_BTN, 'mt-auto')} disabled={full} onClick={() => usePageCards.getState().push({ kind: 'add', tab: tab.id, side })}>
            <Plus className="size-4" /> Add card
          </button>
        </div>
      </div>
    )
  }

  const ic = 'size-4'
  // Laid out like the screen (user 2026-11-20: "left and right and top and bottom aren't even in order"): the top
  // dock across the top, left · the page · right in the middle, the bottom dock across the bottom.
  return (
    <div className="flex flex-col gap-3" onDragEnd={() => (setDrag(null), setOver(null))}>
      {box('top', 'Top', <PanelTop className={ic} />)}
      <div className="grid gap-3 @2xl:grid-cols-[minmax(0,1fr)_7rem_minmax(0,1fr)]">
        {box('left', 'Left', <PanelLeft className={ic} />)}
        <div aria-hidden className="hidden flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--t-border-strong)] px-2 text-center text-[12.5px] text-[var(--t-muted)] @2xl:flex">
          <span className="font-semibold text-[var(--t-text)]">the page</span>
          <span>
            {tab.views.length} card{tab.views.length === 1 ? '' : 's'}
            {tab.terminal !== 'none' ? ' · terminal' : ''}
          </span>
        </div>
        {box('right', 'Right', <PanelRight className={ic} />)}
      </div>
      {box('bottom', 'Bottom', <PanelBottom className={ic} />)}
      <p className={ui.hint}>
        Each dock holds up to {MAX_PER_DOCK} cards; headings and dividers don’t count. Drag cards to reorder them or move them to another dock. Click a name for its settings. New entities cards and events logs are made in{' '}
        <button type="button" className="underline decoration-dotted underline-offset-4 hover:text-[var(--t-text)]" onClick={() => useTermSettings.getState().show('dock')}>
          Entities cards
        </button>{' '}
        or{' '}
        <button type="button" className="underline decoration-dotted underline-offset-4 hover:text-[var(--t-text)]" onClick={() => useTermSettings.getState().show('events')}>
          Events logs
        </button>
        .
      </p>
    </div>
  )
}
