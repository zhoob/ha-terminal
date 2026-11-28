// While a card is being dragged on the page (edit mode), the four docks show along the edges, so any card can go
// into a dock (even an empty one) or move between docks; a docked or pinned card also gets the main area in the
// middle, to go back among the page's cards.
import { ui } from './settingsUi'
import { isSpaceLine, spaceLabel } from './space'
import { LayoutGrid, PanelBottom, PanelLeft, PanelRight, PanelTop } from 'lucide-react'
import { Fragment, useEffect, useState, type DragEvent } from 'react'
import { cn } from '@/lib/utils'
import { cardLabel, moduleFor } from './cardLabel'
import { useCardDrag } from './pageCards'
import type { DockSide } from './sidePanes'
import { MAX_PER_DOCK, dockCount, isHeadingPane, useTabs, type Tab } from './tabs'

export function DockDropZones({ page }: { page: Tab }) {
  const drag = useCardDrag((s) => s.drag)
  // Where it would land: the main area, or a dock and the place in it (index among that dock's other cards).
  const [over, setOver] = useState<'main' | { side: DockSide; at: number } | null>(null)
  const overSide = over && over !== 'main' ? over.side : null
  // A drag that ends anywhere (Escape, dropped outside) clears the zones.
  useEffect(() => {
    const clear = () => {
      const d = useCardDrag.getState().drag
      if (d?.autoEdit) useTabs.getState().setEditing(null)
      useCardDrag.getState().set(null)
      setOver(null)
    }
    window.addEventListener('dragend', clear)
    return () => window.removeEventListener('dragend', clear)
  }, [])
  if (!drag) return null

  /** The cards already in a dock, in order (not the one being dragged). */
  const inDock = (side: DockSide) => page.panes.filter((p) => p.side === side && p.id !== drag.id)
  /**
   * Drop into a dock at a place (user 2026-11-21: "grabbing the grip can move the card's position within the dock"):
   * before the card at that place, or at the end. Works from the page, a pin, another dock or the same dock.
   */
  const drop = (side: DockSide) => (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const st = useTabs.getState()
    const at = over && over !== 'main' && over.side === side ? over.at : Infinity
    const before = inDock(side)[at]?.id
    /** Put this card into the dock before `before` (or after the dock's last card). */
    const place = (id: string) => {
      const panes = useTabs.getState().tabs.find((t) => t.id === page.id)?.panes ?? []
      const card = panes.find((p) => p.id === id)
      if (!card) return
      const rest = panes.filter((p) => p.id !== id)
      let i = before ? rest.findIndex((p) => p.id === before) : -1
      if (i < 0) {
        const last = rest.map((p) => p.side).lastIndexOf(side)
        i = last < 0 ? rest.length : last + 1
      }
      st.setPanes(page.id, [...rest.slice(0, i), { ...card, side }, ...rest.slice(i)])
    }
    if (drag.from === 'pin') {
      const id = st.addPane(page.id, { line: drag.line ?? '', side })
      if (id) {
        drag.take?.()
        place(id)
      }
    } else if (drag.from === 'grid') {
      st.moveCardToDock(page.id, drag.id, side, before)
    } else place(drag.id)
    useCardDrag.getState().set(null)
    setOver(null)
  }
  /** Which place the pointer is at: how many of the dock's cards it's past (by their middles). */
  const placeAt = (e: DragEvent, across: boolean) => {
    const chips = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-slot]')]
    return chips.filter((c) => {
      const box = c.getBoundingClientRect()
      return across ? e.clientX > box.left + box.width / 2 : e.clientY > box.top + box.height / 2
    }).length
  }
  // The main area (user 2026-11-21: "drag onto the page too"): a docked or pinned card goes back among the page's
  // cards, at the end. Not shown while dragging a page card (the page's own drop marks place it exactly).
  const moving = drag.from === 'dock' ? page.panes.find((p) => p.id === drag.id) : undefined
  const mainBlocked = !!moving?.tabs
  const dropMain = (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const st = useTabs.getState()
    if (drag.from === 'pin') {
      st.addView(page.id, drag.line ?? '', moduleFor(drag.line ?? '')?.size ?? 'half')
      drag.take?.()
    } else if (moving && !mainBlocked) st.moveDockToGrid(page.id, moving.id, page.views.length)
    useCardDrag.getState().set(null)
    setOver(null)
  }
  // The four docks as clear areas along the edges (user 2026-11-21: show the zones like before, "just display it in a
  // nicer way"). Solid, softly tinted panels (no dashes) with a frosted look over the dimmed page; in the middle the
  // dock's icon, name and how full it is. Hovering one lights it up; a full dock turns amber, striped, and won't take
  // the card. The bottom one stops above the edit toolbar so nothing hides behind it.
  const ZONES: { side: DockSide; label: string; Icon: typeof PanelLeft; pos: string; across: boolean }[] = [
    { side: 'left', label: 'Left dock', Icon: PanelLeft, pos: 'top-3 bottom-[4.75rem] left-3 w-[15%] min-w-32', across: false },
    { side: 'right', label: 'Right dock', Icon: PanelRight, pos: 'top-3 bottom-[4.75rem] right-3 w-[15%] min-w-32', across: false },
    { side: 'top', label: 'Top dock', Icon: PanelTop, pos: 'top-3 left-[calc(max(15%,8rem)+1.5rem)] right-[calc(max(15%,8rem)+1.5rem)] h-[17%] min-h-20', across: true },
    { side: 'bottom', label: 'Bottom dock', Icon: PanelBottom, pos: 'bottom-[4.75rem] left-[calc(max(15%,8rem)+1.5rem)] right-[calc(max(15%,8rem)+1.5rem)] h-[17%] min-h-20', across: true },
  ]
  const from = drag.from === 'dock' ? page.panes.find((p) => p.id === drag.id)?.side : undefined
  return (
    <div className="pointer-events-none absolute inset-0 z-30 font-sans">
      {/* The page steps back while you drag, so the docks read clearly. */}
      <div aria-hidden className="absolute inset-0 bg-[color-mix(in_oklab,var(--t-bg)_50%,transparent)]" />
      {drag.from !== 'grid' && (
        <div
          role="button"
          aria-label={mainBlocked ? 'Tabs cards stay in a dock' : 'Drop into the main area'}
          onDragOver={(e) => {
            e.preventDefault()
            e.dataTransfer.dropEffect = mainBlocked ? 'none' : 'move'
            setOver('main')
          }}
          onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver((o) => (o === 'main' ? null : o))}
          onDrop={dropMain}
          style={zoneStyle(over === 'main', mainBlocked, mainBlocked ? 'var(--t-amber)' : 'var(--t-violet)')}
          className={cn(
            'pointer-events-auto absolute top-[calc(max(17%,5rem)+1.5rem)] right-[calc(max(15%,8rem)+1.5rem)] bottom-[calc(max(17%,5rem)+6.25rem)] left-[calc(max(15%,8rem)+1.5rem)] flex items-center justify-center rounded-2xl border backdrop-blur-sm transition-[background,box-shadow,border-color] duration-150',
            over === 'main' && 'border-2',
          )}
        >
          <ZoneLabel Icon={LayoutGrid} label="Main area" note={mainBlocked ? 'tabs cards stay in a dock' : 'goes after the other cards'} hot={over === 'main'} tone={mainBlocked ? 'var(--t-amber)' : 'var(--t-violet)'} across />
        </div>
      )}
      {ZONES.map(({ side, label, Icon, pos, across }) => {
        const count = dockCount(page.panes, side)
        const here = from === side
        const full = !here && count >= MAX_PER_DOCK
        const hot = overSide === side
        const tone = full ? 'var(--t-amber)' : 'var(--t-cyan)'
        const cards = page.panes.filter((p) => p.side === side)
        const others = cards.filter((p) => p.id !== drag.id)
        const at = hot && over && over !== 'main' ? over.at : -1
        const note = full ? 'full' : here ? 'drag to reorder' : `${count} of ${MAX_PER_DOCK}`
        // Where it lands: a bright bar between the dock's cards.
        const bar = (k: number) => (!full && at === k ? <span key={`bar-${k}`} aria-hidden className={cn('shrink-0 rounded-full bg-[var(--t-cyan)] shadow-[0_0_10px_var(--t-cyan)]', across ? 'w-1 self-stretch' : 'h-1 w-full')} /> : null)
        return (
          <div
            key={side}
            role="button"
            aria-label={full ? `${label} is full` : `Drop into the ${label.toLowerCase()}`}
            onDragOver={(e) => {
              e.preventDefault()
              e.dataTransfer.dropEffect = full ? 'none' : 'move'
              const k = placeAt(e, across)
              setOver((o) => (o && o !== 'main' && o.side === side && o.at === k ? o : { side, at: k }))
            }}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver((o) => (o && o !== 'main' && o.side === side ? null : o))}
            onDrop={drop(side)}
            style={zoneStyle(hot, full, tone)}
            className={cn(
              'pointer-events-auto absolute flex rounded-2xl border backdrop-blur-sm transition-[background,box-shadow,border-color] duration-150',
              // Centred like the empty areas (user 2026-11-21): the dock's name over its cards, in the middle.
              cards.length ? (across ? 'flex-row items-center justify-center gap-3 px-3' : 'flex-col items-center justify-center gap-3 p-3') : 'items-center justify-center',
              hot && 'border-2',
              pos,
            )}
          >
            <ZoneLabel Icon={Icon} label={label} note={note} hot={hot} tone={tone} across={across || cards.length > 0} warn={full} small={cards.length > 0} />
            {/* The dock's cards, in order, as slim chips: point between them to choose the place. */}
            {cards.length > 0 && (
              <div className={cn('flex min-h-0 min-w-0 gap-1.5 overflow-hidden', across ? 'flex-row items-center justify-center' : 'w-full max-w-56 flex-col')}>
                {cards.map((p) => {
                  const moving = p.id === drag.id
                  const k = others.indexOf(p)
                  const name = p.tabs ? 'tabs' : p.title?.trim() || cardLabel(p.line)
                  return (
                    <Fragment key={p.id}>
                      {!moving && bar(k)}
                      <span
                        data-slot={moving ? undefined : ''}
                        className={cn(
                          'flex min-w-0 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] whitespace-nowrap',
                          isHeadingPane(p) ? 'h-6 border-dashed border-[var(--t-border-strong)] text-[var(--t-muted)]' : 'h-8 border-[var(--t-border-strong)] bg-[var(--t-pane)] text-[var(--t-text)]',
                          across ? 'max-w-[12rem]' : 'w-full justify-center',
                          moving && 'border-[var(--t-cyan)] opacity-45',
                        )}
                      >
                        <span className="truncate">{isSpaceLine(p.line) ? `space · ${spaceLabel(p.line)}` : isHeadingPane(p) && (name === 'Divider' || !name.trim()) ? 'divider' : name}</span>
                        {moving && <span className="shrink-0 text-[11px] text-[var(--t-cyan)]">· moving</span>}
                      </span>
                    </Fragment>
                  )
                })}
                {bar(others.length)}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** A drop area's look: softly tinted, brighter with a glow while hovered; striped when it can't take the card. */
function zoneStyle(hot: boolean, blocked: boolean, tone: string) {
  return {
    borderColor: `color-mix(in oklab, ${tone} ${hot ? 100 : 40}%, transparent)`,
    background: blocked
      ? `repeating-linear-gradient(135deg, color-mix(in oklab, ${tone} ${hot ? 16 : 8}%, var(--t-pane)) 0 10px, color-mix(in oklab, ${tone} ${hot ? 8 : 3}%, var(--t-pane)) 10px 20px)`
      : `color-mix(in oklab, ${tone} ${hot ? 20 : 7}%, var(--t-pane))`,
    boxShadow: hot ? `0 0 0 4px color-mix(in oklab, ${tone} 22%, transparent), 0 12px 32px rgba(0,0,0,0.35)` : '0 8px 24px rgba(0,0,0,0.25)',
  }
}

/** The middle of a drop area: its icon tile, its name and a short note (how full, or why not). */
function ZoneLabel({ Icon, label, note, hot, tone, across, warn, small }: { Icon: typeof PanelLeft; label: string; note: string; hot: boolean; tone: string; across: boolean; warn?: boolean; small?: boolean }) {
  return (
    <span className={cn('flex shrink-0 items-center gap-2', across ? 'flex-row text-left' : 'flex-col text-center')}>
      <span className={cn('grid shrink-0 place-items-center transition-colors', small ? 'size-7 rounded-lg' : 'size-9 rounded-xl')} style={{ background: `color-mix(in oklab, ${tone} ${hot ? 100 : 16}%, transparent)`, color: hot ? 'var(--t-bg)' : tone }}>
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <span className={cn('flex gap-1', small ? 'flex-col gap-0 leading-tight' : across ? 'flex-row items-baseline gap-2' : 'flex-col items-center')}>
        <span className={ui.label}>{label}</span>
        <span className="text-[12px] tabular-nums" style={{ color: warn ? tone : 'var(--t-muted)' }}>
          {note}
        </span>
      </span>
    </span>
  )
}
