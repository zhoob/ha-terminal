// The breadcrumb bar under the views bar, like VS Code's (user 2026-11-20, IDE idea 2): ~ › view › dock › card,
// following the card you last pointed at or clicked. Each part opens a list: the view part lists your views, the
// dock part lists the cards in that dock (or on the page), and the card part brings the card into view (and, while
// editing, opens its settings). It's always there when on (Settings → Views & keys), so editing never moves it.
import { ChevronRight, House } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'
import { flashCard, useCrumbs } from './crumbStore'
import { dockWords, useDockedName } from './dockedName'
import { cardLabel } from './cardLabel'
import { usePageCards } from './pageCards'
import type { DockSide } from './sidePanes'
import { useTabs } from './tabs'

type Entry = { key: string; label: ReactNode; note?: string; on?: boolean; pick: () => void }

/** A crumb that opens a small list under itself. */
function Part({ children, entries, title }: { children: ReactNode; entries: Entry[]; title: string }) {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const [at, setAt] = useState({ x: 0, y: 0 })
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => !(e.target as HTMLElement).closest?.('[data-crumb-menu]') && e.target !== btn.current && setOpen(false)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && (e.stopPropagation(), setOpen(false))
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', key, true)
    }
  }, [open])
  return (
    <>
      <button
        ref={btn}
        type="button"
        title={title}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          const r = btn.current!.getBoundingClientRect()
          setAt({ x: r.left, y: r.bottom + 4 })
          setOpen((o) => !o)
        }}
        className={cn('min-w-0 truncate rounded px-1 outline-none hover:bg-[var(--t-hover)] hover:text-[var(--t-text)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]', open && 'bg-[var(--t-hover)] text-[var(--t-text)]')}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div data-crumb-menu data-card-size-menu role="menu" style={{ left: at.x, top: at.y }} className="t-settings fixed z-[55] max-h-[50vh] min-w-56 overflow-y-auto rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-raised)] p-1 shadow-[0_12px_32px_rgb(0_0_0/0.55)]">
            {entries.map((e) => (
              <button key={e.key} type="button" role="menuitem" onClick={() => (setOpen(false), e.pick())} className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left text-[13.5px] outline-none hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-hover)]', e.on ? 'font-semibold text-[var(--t-cyan)]' : 'text-[var(--t-text)]')}>
                <span className="min-w-0 flex-1 truncate">{e.label}</span>
                {e.note && <span className="shrink-0 text-[12px] text-[var(--t-muted)]">{e.note}</span>}
              </button>
            ))}
            {!entries.length && <div className="px-3 py-2 text-[13px] text-[var(--t-muted)]">Nothing here yet.</div>}
          </div>,
          document.body,
        )}
    </>
  )
}

const cards = (n: number) => `${n} card${n === 1 ? '' : 's'}`
const Sep = () => <ChevronRight className="size-3 shrink-0 opacity-60" aria-hidden />

export function Breadcrumbs() {
  const crumb = useCrumbs((s) => s.at)
  const tabs = useTabs((s) => s.tabs)
  const active = useTabs((s) => s.active)
  const editing = useTabs((s) => s.editing === s.active)
  const nameOf = useDockedName()
  const page = tabs.find((t) => t.id === active)
  if (!page || page.noCrumbs) return null
  const at = crumb?.tab === page.id ? crumb : null
  const where = at?.where ?? null
  const inDock = where && where !== 'page'
  // The cards in a place, for the dock part's list.
  const cardsIn = (w: string): Entry[] =>
    w === 'page'
      ? page.views.map((v) => ({ key: v.id, label: v.title?.trim() || cardLabel(v.line), on: v.id === at?.id, pick: () => pick(v.id, 'page', v.title?.trim() || cardLabel(v.line)) }))
      : page.panes.filter((p) => p.side === w).map((p) => ({ key: p.id, label: nameOf(p), on: p.id === at?.id, pick: () => pick(p.id, w, nameOf(p)) }))
  const pick = (id: string, w: string, name: string) => {
    useCrumbs.getState().set({ tab: page.id, id, where: w, name })
    flashCard(id)
  }
  const places: Entry[] = [
    { key: 'page', label: 'the page', note: cards(page.views.length), on: where === 'page', pick: () => page.views[0] && pick(page.views[0].id, 'page', page.views[0].title?.trim() || cardLabel(page.views[0].line)) },
    ...(['left', 'right', 'top', 'bottom'] as DockSide[])
      .filter((d) => page.panes.some((p) => p.side === d))
      .map((d) => {
        const first = page.panes.find((p) => p.side === d)!
        return { key: d, label: dockWords(d), note: cards(page.panes.filter((p) => p.side === d).length), on: where === d, pick: () => pick(first.id, d, nameOf(first)) }
      }),
  ]
  return (
    <nav aria-label="Where you are" className="flex h-6 min-w-0 shrink-0 items-center gap-0.5 overflow-hidden px-4 font-[family-name:var(--t-font)] text-[length:calc(var(--t-size)*0.82)] text-[var(--t-dim)]">
      <House className="mr-1 size-3 shrink-0" aria-hidden />
      <span className="shrink-0">~</span>
      <Sep />
      <Part title="your views" entries={tabs.map((t) => ({ key: t.id, label: t.name, note: cards(t.views.length + t.panes.length), on: t.id === page.id, pick: () => useTabs.getState().setActive(t.id) }))}>
        {page.name}
      </Part>
      {at && (
        <>
          <Sep />
          <Part title="where it is: the page or a dock" entries={[...places.filter((p) => p.key !== where), ...cardsIn(where!)]}>
            {inDock ? dockWords(where as DockSide) : 'page'}
          </Part>
          <Sep />
          <button
            type="button"
            title={editing ? 'open this card’s settings' : 'show this card'}
            onClick={() => (editing ? usePageCards.getState().show({ kind: 'card', tab: page.id, view: at.id }) : flashCard(at.id))}
            className="min-w-0 truncate rounded px-1 text-[var(--t-text)] outline-none hover:bg-[var(--t-hover)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]"
          >
            {at.name}
          </button>
        </>
      )}
    </nav>
  )
}
