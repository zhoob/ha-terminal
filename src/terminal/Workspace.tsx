// Tabs UI: the strip (with a problem count on PROBLEMS and unread alerts on OUTPUT), the boards that
// show a tab's live views, and the Settings → Tabs editor. Views are look-only commands rendered like
// pins; snapshot ones (doctor, status, ls…) re-run every 30 s so a board stays current.
import { EDIT_ACCENT, EDIT_BAR_BTN, EDIT_OUTLINE, EditCardButton, EditChip, MoveTools, RemoveTool } from './editUi'
import { Switch } from './Switch'
import { spaceResizing, startSpaceResize } from './spaceResize'
import { spaceLabel, spaceRem } from './space'
import { headingSpace } from './headingOpts'
import { Positioned } from './Positioned'
import { ChevronUp, GripVertical, LayoutGrid, Lock, PanelBottom, PanelLeft, PanelRight, PanelTop, Pencil, PictureInPicture2, Plus, RotateCcw, Settings2 } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { create } from 'zustand'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { useAlertFeed } from './alerts'
import { find, tokenize, type Result } from './commands'
import { diagnose } from './doctorChecks'
import { useCalmEntities } from './useCalmEntities'
import { Err, Loading } from './Out'
import { BODY, CARD, EDIT_PLAIN, HEAD, HEAD_BTN, HEAD_FLOAT, HEAD_TITLE, HEAD_TOOLS } from './chrome'
import { T, usePromptPrefs, useTermSettings } from './theme'
import { HEIGHT_CSS, HEIGHT_LABEL, HEIGHT_ORDER, SIZE_LABEL, useTabs, type Tab, type TabView, type TerminalPlace, type ViewHeight, type ViewSize, MAX_PER_DOCK, dockCount } from './tabs'
import { popOut } from './pinStore'
import { cardLabel, moduleFor } from './cardLabel'
import { removeWithUndo } from './viewUndo'
import { toast } from 'sonner'
import { createPortal } from 'react-dom'
import { Knob } from './Knob'
import { useCardDrag, useDockHot, usePageCards } from './pageCards'
import { useCrumbs } from './crumbStore'
import type { DockSide } from './sidePanes'
import { ViewStarter } from './ViewStarter'
import { cardWithOpts } from './cardWithOpts'
import { HeadingText } from './Heading'
import { VIEW_ICONS, viewIcon } from './viewIcons'
import { IconPicker } from './IconPicker'
import { PageModal } from './PageModal'
import { VIEW_TEMPLATES, type ViewTemplate } from './viewTemplates'
import { ui } from './settingsUi'

/** Alerts seen on the Output tab (session only). */
const useSeen = create<{ seen: number; mark: (n: number) => void }>((set) => ({ seen: 0, mark: (seen) => set({ seen }) }))

const REFRESH = new Set(['doctor', 'status', 'ls', 'notify', 'dock', 'cal', 'weather'])
const label = cardLabel

// ---------------------------------------------------------------- strip

/** The + menu on the views bar: start a view from a template made from your own HA, or arrange in Settings. */
function AddViewMenu({ at, onClose }: { at: { x: number; y: number }; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && onClose()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('pointerdown', away)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', away)
      window.removeEventListener('keydown', esc)
    }
  }, [onClose])
  const create = (tpl: ViewTemplate) => {
    const st = useTabs.getState()
    const id = st.addTabWith(tpl.name, tpl.cards(useHa.getState().entities))
    st.setActive(id)
    st.setEditing(id)
    onClose()
  }
  return (
    // Fixed to the window: the views bar scrolls sideways and would clip it.
    <div ref={box} role="menu" aria-label="Add a view" style={{ left: Math.min(at.x, window.innerWidth - 300), top: at.y }} className="t-settings fixed z-50 flex w-72 flex-col gap-0.5 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-popup)] p-1.5 font-sans text-[14px] normal-case tracking-normal shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
      <span className="px-2 pt-1 pb-1.5 text-[12.5px] font-semibold text-[var(--t-muted)]">New view</span>
      {VIEW_TEMPLATES.map((tpl) => (
        <button key={tpl.id} type="button" role="menuitem" onClick={() => create(tpl)} className="flex flex-col rounded-[var(--t-radius)] px-2 py-1.5 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-hover)]">
          <span className="text-[14px] font-medium text-[var(--t-text)] first-letter:uppercase">{tpl.name}</span>
          <span className="text-[12.5px] leading-snug text-[var(--t-muted)]">{tpl.about}</span>
        </button>
      ))}
    </div>
  )
}

export function TabStrip({ vscode }: { vscode?: boolean }) {
  const tabs = useTabs((s) => s.tabs)
  const active = useTabs((s) => s.active)
  const setActive = useTabs((s) => s.setActive)
  const badgeStyle = useTabs((s) => s.badge)
  const editing = useTabs((s) => s.editing)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [dragTab, setDragTab] = useState<string | null>(null)
  const [cardOver, setCardOver] = useState<string | null>(null)
  const [overTab, setOverTab] = useState<number | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  // Only for the problems count on the tab: re-counted at most every 5 seconds, not on every HA update.
  const entities = useCalmEntities(5000)
  const haVersion = useHa((s) => s.connection?.haVersion)
  const alertsN = useAlertFeed((s) => s.n)
  const { seen, mark } = useSeen()
  const badgeWarn = useTabs((s) => s.badgeWarn)
  // Real problems (dead devices, flat batteries, an old backup); warnings like updates only if you ask for them.
  const problems = diagnose(entities, haVersion)
    .flatMap((s) => s.checks)
    .filter((c) => c.level === 'bad' || (badgeWarn && c.level === 'warn')).length
  // The count shows on any view with a health check card on it.
  const hasDoctor = (t: Tab) => [...t.views, ...t.panes, ...t.panes.flatMap((p) => p.tabs ?? [])].some((v) => /^\s*(doctor|dr|health)\b/.test(v.line))
  const badge = (t: Tab) => (hasDoctor(t) ? problems : t.id === 'output' && active !== 'output' ? alertsN - seen : 0)
  const go = (t: Tab) => {
    if (t.id === 'output' || active === 'output') mark(useAlertFeed.getState().n)
    setActive(t.id)
  }
  return (
    <nav aria-label="Tabs" className={cn('flex min-w-0 items-stretch overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', vscode ? 'gap-5' : 'gap-1')}>
      {tabs.map((t, i) => {
        const on = t.id === active
        const n = badge(t)
        if (renaming === t.id) {
          return (
            <input
              key={t.id}
              autoFocus
              defaultValue={t.name}
              aria-label={`Rename ${t.name}`}
              onFocus={(e) => e.target.select()}
              onBlur={(e) => {
                if (e.target.value.trim()) useTabs.getState().rename(t.id, e.target.value.trim())
                setRenaming(null)
              }}
              onKeyDown={(e) => {
                const v = (e.target as HTMLInputElement).value.trim()
                if (e.key === 'Enter') {
                  // Save straight away (don't rely on losing focus).
                  if (v) useTabs.getState().rename(t.id, v)
                  setRenaming(null)
                }
                if (e.key === 'Escape') setRenaming(null)
              }}
              className="w-28 shrink-0 rounded-[var(--t-radius)] border border-[var(--t-cyan)] bg-[var(--t-raised)] px-2 py-0.5 text-[var(--t-text)] outline-none"
            />
          )
        }
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => go(t)}
            onDoubleClick={() => editing && setRenaming(t.id)}
            draggable={!!editing}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', t.id)
              setDragTab(t.id)
            }}
            onDragOver={(e) => {
              if (!dragTab) {
                // A card dragged from the page can be dropped on another view's name to move it there.
                if (e.dataTransfer.types.includes('application/x-ha-card') && t.id !== active && !t.locked) {
                  e.preventDefault()
                  if (cardOver !== t.id) setCardOver(t.id)
                }
                return
              }
              e.preventDefault()
              const r = e.currentTarget.getBoundingClientRect()
              setOverTab(e.clientX > r.left + r.width / 2 ? i + 1 : i)
            }}
            onDragLeave={() => cardOver === t.id && setCardOver(null)}
            onDrop={(e) => {
              e.preventDefault()
              const card = e.dataTransfer.getData('application/x-ha-card')
              if (card && !dragTab) {
                const { tab: from, view, title } = JSON.parse(card) as { tab: string; view: string; title: string }
                const before = useTabs.getState().tabs
                useTabs.getState().copyView(from, view, t.id, true)
                toast(`Moved ${title} to ${t.name}`, { duration: 8000, action: { label: 'Undo', onClick: () => useTabs.getState().restoreTabs(before) } })
                setCardOver(null)
                return
              }
              if (dragTab && overTab !== null) useTabs.getState().placeTab(dragTab, overTab)
              setDragTab(null)
              setOverTab(null)
            }}
            onDragEnd={() => {
              setDragTab(null)
              setOverTab(null)
            }}
            title={editing ? 'double-click to rename · drag to move' : t.iconOnly ? t.name : undefined}
            aria-label={t.iconOnly ? t.name : undefined}
            aria-current={on ? 'page' : undefined}
            className={cn(
              dragTab && overTab === i && dragTab !== t.id && 'shadow-[inset_2px_0_0_var(--t-cyan)]',
              dragTab && overTab === tabs.length && i === tabs.length - 1 && 'shadow-[inset_-2px_0_0_var(--t-cyan)]',
              dragTab === t.id && 'opacity-40',
              cardOver === t.id && 'ring-2 ring-[var(--t-cyan)]',
              'flex shrink-0 items-center gap-1.5 whitespace-nowrap outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]',
              vscode ? cn('py-2 uppercase', on ? 'border-b border-[var(--t-text)] text-[var(--t-text)]' : 'text-[var(--t-dim)] hover:text-[var(--t-text)]') : cn('rounded-[var(--t-radius)] px-2 py-0.5', on ? 'bg-[var(--t-sel)] text-[var(--t-text)]' : 'text-[var(--t-dim)] hover:text-[var(--t-text)]'),
            )}
          >
            {(() => {
              const k = viewIcon(t)
              const Icon = k ? VIEW_ICONS[k] : null
              return Icon ? <Icon className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden /> : null
            })()}
            {!(t.iconOnly && viewIcon(t)) && t.name}
            {n > 0 && badgeStyle !== 'off' && <Badge n={n} style={badgeStyle} warn={t.id === 'problems'} />}
          </button>
        )
      })}
      {editing === active && (
      <span className="relative flex shrink-0 items-center">
        <button
          type="button"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setMenu(menu ? null : { x: r.left, y: r.bottom + 4 })
          }}
          aria-expanded={!!menu}
          aria-haspopup="menu" title="add a view" aria-label="Add a view" className={cn('px-1 outline-none hover:text-[var(--t-text)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]', T.dim)}>
          <Plus className="size-3.5" />
        </button>
        {menu && <AddViewMenu at={menu} onClose={() => setMenu(null)} />}
      </span>
      )}
    </nav>
  )
}

/**
 * The edit pencil (or the lock, on a locked view), on the right of the top bar like Home Assistant's, so the same
 * reach works in both (user 2026-11-19). Turns the current view's edit mode on and off.
 */
export function ViewEditButton() {
  const editing = useTabs((s) => s.editing)
  const active = useTabs((s) => s.active)
  const activeLocked = useTabs((s) => !!s.tabs.find((t) => t.id === s.active)?.locked)
  const [unlock, setUnlock] = useState(false)
  return (
    <>
    {activeLocked ? (
      <button type="button" onClick={() => setUnlock(true)} title="this view is locked: click to unlock it" aria-label="This view is locked" className={cn('flex shrink-0 items-center px-1.5 outline-none hover:text-[var(--t-text)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]', T.dim)}>
        <Lock className="size-3.5" />
      </button>
    ) : (
    <button
      type="button"
      onClick={() => useTabs.getState().setEditing(editing === active ? null : active)}
      aria-pressed={editing === active}
      title={editing === active ? 'finish editing this view' : 'edit this view: move, resize or remove its cards'}
      aria-label={editing === active ? 'Finish editing this view' : 'Edit this view'}
      className={cn('flex shrink-0 items-center gap-1 rounded-[var(--t-radius)] px-1.5 outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]', editing === active ? 'bg-[color-mix(in_oklab,var(--t-cyan)_22%,transparent)] text-[var(--t-text)] normal-case' : cn(T.dim, 'hover:text-[var(--t-text)]'))}
    >
      <Pencil className="size-3.5" />
      {editing === active && <span>done</span>}
    </button>
    )}
    {unlock && (
      <PageModal
        size="md"
        label="Unlock this view"
        title="This view is locked"
        help="Locked views can’t be changed on the page, so nobody walking past a wall screen can break them."
        onClose={() => setUnlock(false)}
        footer={
          <>
            <span className="flex-1" />
            <button type="button" className={ui.btn} onClick={() => setUnlock(false)}>
              Keep it locked
            </button>
            <button
              type="button"
              className={ui.primary}
              onClick={() => {
                useTabs.getState().setLocked(active, false)
                useTabs.getState().setEditing(active)
                setUnlock(false)
              }}
            >
              Unlock and edit
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--t-muted)]">You can lock it again any time in View settings → Lock.</p>
      </PageModal>
    )}
    </>
  )
}

/** The "something new" mark on a tab, in the chosen style. Problems are amber, the rest the accent. */
function Badge({ n, style, warn }: { n: number; style: 'pill' | 'dot' | 'brackets'; warn: boolean }) {
  const colour = warn ? 'var(--t-amber)' : 'var(--t-cyan)'
  if (style === 'dot') return <span className="size-2 rounded-full" style={{ background: colour }} aria-label={`${n} new`} title={`${n}`} />
  if (style === 'brackets') return <span className="normal-case tabular-nums" style={{ color: colour }} aria-label={`${n} new`}>[{n}]</span>
  return <span className="rounded-full px-1.5 text-[10px] leading-4 normal-case" style={{ background: colour, color: 'var(--t-bg)' }}>{n}</span>
}

// ---------------------------------------------------------------- boards

const SPAN: Record<ViewSize, string> = {
  small: 'col-span-12 @3xl:col-span-6 @6xl:col-span-3',
  medium: 'col-span-12 @3xl:col-span-6 @6xl:col-span-4',
  half: 'col-span-12 @3xl:col-span-6',
  wide: 'col-span-12 @6xl:col-span-8',
  full: 'col-span-12',
}

/** Buttons for editing on the page (editUi.tsx): one pill look for the toolbar. */
const EDIT_BTN = EDIT_BAR_BTN

/**
 * The toolbar's Add menu (user 2026-11-20): add a card to the page or to any dock, or start a new dock, all from one
 * place next to Done. Pointing at a dock in the list lights that dock up on the page (useDockHot).
 */
function AddMenu({ tab }: { tab: Tab }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  const hot = useDockHot((s) => s.set)
  const close = () => {
    setOpen(false)
    hot(null)
  }
  useEffect(() => {
    if (!open) return
    const shut = () => {
      setOpen(false)
      useDockHot.getState().set(null)
    }
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && shut()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && (e.stopPropagation(), shut())
    window.addEventListener('pointerdown', out)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('pointerdown', out)
      window.removeEventListener('keydown', key, true)
    }
  }, [open])
  // Where it goes, as a little map of the page (user 2026-11-21: "make that menu more descriptive and try another
  // look"): the four docks around the main area, the same picture as the drop areas you see while dragging. Each
  // place says how full it is; pointing at a dock lights it up on the page; a full dock can't be picked.
  type Place = { key: string; icon: typeof Plus; name: string; note: string; side?: DockSide; full?: boolean; area: string }
  const dock = (side: DockSide, name: string, icon: typeof Plus, area: string): Place => {
    const n = dockCount(tab.panes, side)
    return { key: side, icon, name, side, area, full: n >= MAX_PER_DOCK, note: n >= MAX_PER_DOCK ? 'full' : `${n} of ${MAX_PER_DOCK}` }
  }
  const places: Place[] = [
    { key: 'main', icon: LayoutGrid, name: 'Main area', note: `${tab.views.length} card${tab.views.length === 1 ? '' : 's'}`, area: '[grid-area:main]' },
    dock('top', 'Top dock', PanelTop, '[grid-area:top]'),
    dock('left', 'Left dock', PanelLeft, '[grid-area:left]'),
    dock('right', 'Right dock', PanelRight, '[grid-area:right]'),
    dock('bottom', 'Bottom dock', PanelBottom, '[grid-area:bottom]'),
  ]
  const pick = (it: Place) => {
    if (it.full) return
    close()
    usePageCards.getState().show({ kind: 'add', tab: tab.id, side: it.side })
  }
  return (
    <span ref={box} className="relative" data-card-size-menu={open ? '' : undefined}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))} className={cn(EDIT_BTN, 'rounded-full', open && 'border-[var(--t-cyan)]')}>
        <Plus className="size-4" /> Add card <ChevronUp className={cn('-mr-1 size-4 transition-transform', !open && 'rotate-180')} />
      </button>
      {open && (
        <div role="menu" aria-label="Add a card" className="absolute bottom-full left-1/2 mb-3 w-[23rem] -translate-x-1/2 rounded-2xl border border-[var(--t-border-strong)] bg-[var(--t-raised)] p-3 shadow-[0_16px_40px_rgb(0_0_0/0.55)]">
          <div className="px-1 pb-2.5">
            <div className="text-[15px] font-semibold text-[var(--t-text)]">Add a card</div>
            <div className="text-[13px] text-[var(--t-muted)]">Where should it go? Pick a spot on the page.</div>
          </div>
          {/* The page in miniature: docks round the edges, the main area in the middle. */}
          <div className="grid gap-1.5 [grid-template-areas:'left_top_right''left_main_right''left_bottom_right'] [grid-template-columns:5.25rem_1fr_5.25rem] [grid-template-rows:3.25rem_5.5rem_3.25rem]">
            {places.map((it) => {
              const main = it.key === 'main'
              const across = it.side === 'top' || it.side === 'bottom' || main
              return (
                <button
                  key={it.key}
                  type="button"
                  role="menuitem"
                  autoFocus={main}
                  aria-disabled={it.full || undefined}
                  title={it.full ? `The ${it.name.toLowerCase()} is full (${MAX_PER_DOCK} cards)` : main ? 'Among the page’s cards, after the others' : `At the end of the ${it.name.toLowerCase()}`}
                  onClick={() => pick(it)}
                  onMouseEnter={() => hot(it.side ?? null)}
                  onFocus={() => hot(it.side ?? null)}
                  className={cn(
                    'group flex min-w-0 items-center justify-center gap-2 rounded-xl border text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]',
                    it.area,
                    across ? 'flex-row px-2' : 'flex-col px-1',
                    it.full
                      ? 'cursor-not-allowed border-[color-mix(in_oklab,var(--t-amber)_45%,transparent)] bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--t-amber)_10%,transparent)_0_8px,transparent_8px_16px)]'
                      : main
                        ? 'border-[color-mix(in_oklab,var(--t-violet)_45%,transparent)] bg-[color-mix(in_oklab,var(--t-violet)_10%,transparent)] hover:border-[var(--t-violet)] hover:bg-[color-mix(in_oklab,var(--t-violet)_20%,transparent)]'
                        : 'border-[color-mix(in_oklab,var(--t-cyan)_40%,transparent)] bg-[color-mix(in_oklab,var(--t-cyan)_8%,transparent)] hover:border-[var(--t-cyan)] hover:bg-[color-mix(in_oklab,var(--t-cyan)_18%,transparent)]',
                  )}
                >
                  <it.icon className={cn('shrink-0', main ? 'size-5' : 'size-[18px]')} strokeWidth={1.6} style={{ color: it.full ? 'var(--t-amber)' : main ? 'var(--t-violet)' : 'var(--t-cyan)' }} aria-hidden />
                  <span className={cn('flex min-w-0 flex-col leading-tight', across ? 'items-start text-left' : 'items-center')}>
                    <span className={cn('font-semibold text-[var(--t-text)]', main ? 'text-[14px]' : 'text-[12.5px]')}>{main ? it.name : it.name.replace(' dock', '')}</span>
                    <span className={cn('text-[11.5px] tabular-nums', it.full ? 'text-[var(--t-amber)]' : 'text-[var(--t-muted)]')}>{it.note}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <div className="px-1 pt-2.5 text-[12px] text-[var(--t-muted)]">Docks hold up to {MAX_PER_DOCK} cards each. You can drag cards between them any time.</div>
        </div>
      )}
    </span>
  )
}

/** Shown above a view while it's being edited on the page. */
export function EditBar({ tab }: { tab: Tab }) {
  const done = () => useTabs.getState().setEditing(null)
  useEffect(() => {
    // Escape leaves edit mode, unless it's closing Settings or a card's size panel first.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !useTermSettings.getState().open && !document.querySelector('[data-card-size-menu]') && done()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    // A floating toolbar, not a bar above the page: it takes no room, so the page and its docks are laid out exactly
    // as they are outside edit mode, and sizes you set while editing stay right after Done (user 2026-11-20).
    <div
      role="region"
      aria-label={`Editing ${tab.name}`}
      title="Drag cards to move them, pull their edges to resize. Changes save as you go."
      className="t-settings fixed bottom-12 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-full border border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_12%,var(--t-raised))] py-1.5 pr-1.5 pl-2 font-sans text-[14px] text-[var(--t-text)] shadow-[0_10px_30px_rgb(0_0_0/0.55)]"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklab,var(--t-cyan)_22%,transparent)] text-[var(--t-cyan)]">
        <Pencil className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 truncate font-semibold">Editing {tab.name}</span>
      <span className="flex shrink-0 items-center gap-2">
        <AddMenu tab={tab} />
        <button type="button" onClick={() => usePageCards.getState().show({ kind: 'view', tab: tab.id })} className={cn(EDIT_BTN, 'rounded-full')}>
          <Settings2 className="size-4" /> View settings
        </button>
        <button type="button" onClick={done} className={cn(EDIT_BTN, EDIT_ACCENT, 'font-semibold')}>
          Done
        </button>
      </span>
    </div>
  )
}


/** The size panel on a card in edit mode: width, height and where the content sits, as buttons. */

/** Card widths as a share of the page, for resizing by dragging a card's edge. */
const FRACTIONS: [ViewSize, number][] = [
  ['small', 1 / 4],
  ['medium', 1 / 3],
  ['half', 1 / 2],
  ['wide', 2 / 3],
  ['full', 1],
]
const SIZES_ORDER: ViewSize[] = ['small', 'medium', 'half', 'wide', 'full']
const WIDTH_WORD: Record<ViewSize, string> = { small: 'quarter', medium: 'third', half: 'half', wide: 'two-thirds', full: 'full' }

export function Board({ tab, runView }: { tab: Tab; runView: (line: string) => Promise<Result> }) {
  const editing = useTabs((s) => s.editing === tab.id)
  // Drag and drop (edit mode only): which card is moving, and where it would land.
  const [drag, setDrag] = useState<string | null>(null)
  const [over, setOver] = useState<number | null>(null)
  // A card dragged out of a dock can land in the grid too.
  const fromDock = useCardDrag((s) => (s.drag?.from === 'dock' ? s.drag.id : null))
  const fromPin = useCardDrag((s) => (s.drag?.from === 'pin' ? s.drag : null))
  const moving = drag ?? fromDock ?? fromPin?.id ?? null
  const dropHere = (at: number) => {
    if (drag && over !== null) useTabs.getState().placeView(tab.id, drag, over)
    else if (fromDock) useTabs.getState().moveDockToGrid(tab.id, fromDock, at)
    else if (fromPin?.line) {
      useTabs.getState().addViewAt(tab.id, fromPin.line, moduleFor(fromPin.line)?.size ?? 'half', at)
      fromPin.take?.()
    }
  }
  if (!tab.views.length) {
    // Editing an empty view: start from a layout, or drop a docked card here.
    if (editing)
      return (
        <div
          className={cn('flex flex-1 flex-col', (fromDock || fromPin) && 'rounded-[var(--t-radius)] outline-2 outline-dashed outline-[var(--t-cyan)]')}
          onDragOver={(e) => (fromDock || fromPin) && e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            dropHere(0)
            useCardDrag.getState().set(null)
          }}
        >
          <ViewStarter tab={tab} />
        </div>
      )
    return (
      <div className="grid flex-1 place-items-center p-6 text-center">
        <div className={T.dim}>
          <div className={T.muted}>{tab.name} is empty</div>
          <button type="button" onClick={() => (tab.locked ? useTabs.getState().setLocked(tab.id, false) : undefined, useTabs.getState().setEditing(tab.id), usePageCards.getState().show({ kind: 'add', tab: tab.id }))} className="mt-2 rounded-[var(--t-radius)] border border-[var(--t-border)] px-3 py-1 text-[var(--t-text)] outline-none hover:border-[var(--t-border-hover)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]">
            {tab.locked ? 'add cards, a terminal or docks' : 'Add a card'}
          </button>
        </div>
      </div>
    )
  }
  const end = () => {
    setDrag(null)
    setOver(null)
    useCardDrag.getState().set(null)
  }
  const n = tab.views.length
  return (
    <div className="@container min-h-0 flex-1 overflow-y-auto [scrollbar-color:var(--t-dot)_transparent] [scrollbar-width:thin]">
      <div className="grid grid-flow-row-dense grid-cols-12 gap-3" onDragEnd={end}>
        {tab.views.map((v, i) => (
          <ViewCard
            key={v.id}
            tab={tab.id}
            view={v}
            index={i}
            count={n}
            runView={runView}
            editing={editing}
            dragging={drag === v.id}
            dropBefore={moving !== null && drag !== v.id && over === i}
            dropAfter={moving !== null && drag !== v.id && i === n - 1 && over === n}
            onDragStart={() => (setDrag(v.id), useCardDrag.getState().set({ from: 'grid', id: v.id }))}
            onDragOver={(e) => {
              if (!moving) return
              e.preventDefault()
              const r = e.currentTarget.getBoundingClientRect()
              const at = e.clientX > r.left + r.width / 2 ? i + 1 : i
              if (at !== over) setOver(at)
            }}
            onDrop={(e) => {
              e.preventDefault()
              dropHere(over ?? n)
              end()
            }}
          />
        ))}
        {editing && (
          <button type="button" onClick={() => usePageCards.getState().show({ kind: 'add', tab: tab.id })} className="col-span-12 grid min-h-24 place-items-center rounded-[var(--t-radius)] border border-dashed border-[var(--t-border-strong)] text-[var(--t-dim)] outline-none hover:border-[var(--t-cyan)] hover:text-[var(--t-text)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)] @3xl:col-span-6 @6xl:col-span-4">
            <span className="flex items-center gap-2">
              <Plus className="size-4" /> Add a card
            </span>
          </button>
        )}
      </div>
    </div>
  )
}

type CardProps = {
  tab: string
  view: TabView
  index: number
  count: number
  runView: (line: string) => Promise<Result>
  editing: boolean
  dragging: boolean
  dropBefore: boolean
  dropAfter: boolean
  onDragStart: () => void
  onDragOver: (e: DragEvent<HTMLElement>) => void
  onDrop: (e: DragEvent<HTMLElement>) => void
}

function ViewCard({ tab, view, index, count, runView, editing, dragging, dropBefore, dropAfter, onDragStart, onDragOver, onDrop }: CardProps) {
  const [out, setOut] = useState<ReactNode>(<Loading />)
  const [tick, setTick] = useState(0)
  const [resizing, setResizing] = useState(false)
  // Snap guides while dragging the right edge: where quarter, third, half… would end.
  const [guides, setGuides] = useState<{ left: number; width: number; top: number; height: number } | null>(null)
  const card = useRef<HTMLElement>(null)
  const name = find(tokenize(view.line)[0] ?? '')?.name ?? ''
  const height = view.height ?? 'auto'
  const heightCss = height === 'auto' ? undefined : HEIGHT_CSS[height]

  useEffect(() => {
    let alive = true
    runView(view.line)
      .then((r) => alive && setOut(r.out ?? null))
      .catch((e: Error) => alive && setOut(<Err>{e.message}</Err>))
    return () => {
      alive = false
    }
    // runView is stable enough: re-run only when the line changes or the refresh ticks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.line, tick])

  useEffect(() => {
    if (!REFRESH.has(name)) return
    const t = setInterval(() => setTick((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [name])

  const title = view.title?.trim() || label(view.line)
  const showHeader = !view.noHeader || editing
  const st = useTabs.getState()
  const ctl = HEAD_BTN
  const sizeNow = () => useTabs.getState().tabs.find((t) => t.id === tab)?.views.find((x) => x.id === view.id)?.size ?? view.size

  /** Drag the right edge: the card snaps to the nearest width (quarter, third, half, two-thirds, full). */
  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    const sec = card.current
    const grid = sec?.parentElement
    if (!sec || !grid) return
    e.preventDefault()
    const left = sec.getBoundingClientRect().left
    const width = grid.getBoundingClientRect().width
    const box = sec.getBoundingClientRect()
    setResizing(true)
    setGuides({ left, width, top: box.top, height: box.height })
    const move = (ev: PointerEvent) => {
      const frac = (ev.clientX - left) / width
      let best = FRACTIONS[0]
      for (const f of FRACTIONS) if (Math.abs(f[1] - frac) < Math.abs(best[1] - frac)) best = f
      if (best[0] !== sizeNow()) st.sizeView(tab, view.id, best[0])
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      setResizing(false)
      setGuides(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up, { once: true })
  }
  /** Drag the bottom edge: the card snaps to the nearest height (short, medium, tall, extra tall). */
  const startHeight = (e: React.PointerEvent<HTMLDivElement>) => {
    const sec = card.current
    if (!sec) return
    e.preventDefault()
    const top = sec.getBoundingClientRect().top
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    const px: [ViewHeight, number][] = [
      ['s', 14 * rem],
      ['m', 22 * rem],
      ['l', 32 * rem],
      ['xl', 0.72 * window.innerHeight],
    ]
    setResizing(true)
    const move = (ev: PointerEvent) => {
      const h = ev.clientY - top
      let best = px[0]
      for (const x of px) if (Math.abs(x[1] - h) < Math.abs(best[1] - h)) best = x
      const now = useTabs.getState().tabs.find((t) => t.id === tab)?.views.find((x) => x.id === view.id)?.height ?? 'auto'
      if (best[0] !== now) st.heightView(tab, view.id, best[0])
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      setResizing(false)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up, { once: true })
  }
  const stepSize = (dir: -1 | 1) => {
    const i = SIZES_ORDER.indexOf(view.size) + dir
    if (i >= 0 && i < SIZES_ORDER.length) st.sizeView(tab, view.id, SIZES_ORDER[i])
  }

  // Section heading: big text with a rule to the edge, no frame. Editing keeps it movable and removable.
  // Space: empty room between cards (user 2026-11-21). Exactly its height, editing or not, so nothing shifts; while
  // editing it shows an outline and a small floating chip (size, Edit, remove) you can grab to move it.
  if (name === 'space') {
    const rem = spaceRem(view.line)
    return (
      <div
        aria-hidden={!editing || undefined}
        aria-label={editing ? `Space, ${spaceLabel(view.line)}` : undefined}
        onDragOver={editing ? onDragOver : undefined}
        onDrop={editing ? onDrop : undefined}
        draggable={editing}
        onDragStart={(e) => {
          if (spaceResizing.on) return void e.preventDefault()
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData('text/plain', view.id)
          e.dataTransfer.setData('application/x-ha-card', JSON.stringify({ tab, view: view.id, title: 'Space' }))
          onDragStart()
        }}
        style={{ height: `${rem}rem` }}
        className={cn('relative min-w-0', SPAN[view.size], editing && cn(EDIT_OUTLINE, 'cursor-grab'), dragging && 'opacity-40')}
      >
        {dropBefore && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-[var(--t-cyan)]" />}
        {dropAfter && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-1 bg-[var(--t-cyan)]" />}
        {editing &&
          <span
            role="separator"
            aria-orientation="horizontal"
            aria-label="Drag to change the space's size"
            title="drag to change the size"
            draggable={false}
            onPointerDown={(e) => startSpaceResize(e, tab, view.id, false)}
            className="group/h absolute z-10 flex items-center justify-center inset-x-0 -bottom-1.5 h-3 cursor-ns-resize"
          >
            <span className="rounded-full bg-[color-mix(in_oklab,var(--t-cyan)_55%,transparent)] transition-colors group-hover/h:bg-[var(--t-cyan)] h-1 w-12" />
          </span>}
        {editing && (
          <EditChip
            name="the space"
            grip
            label={`space · ${spaceLabel(view.line)}`}
            across
            prev={index > 0 ? () => st.moveView(tab, view.id, -1) : undefined}
            next={index < count - 1 ? () => st.moveView(tab, view.id, 1) : undefined}
            onEdit={() => usePageCards.getState().show({ kind: 'card', tab, view: view.id })}
            onRemove={() => removeWithUndo('the space', () => st.removeView(tab, view.id))}
          />
        )}
      </div>
    )
  }

  if (name === 'heading') {
    const text = view.title?.trim() || view.line.trim().split(/\s+/).slice(1).join(' ')
    // No words: a divider between cards (user 2026-11-21), a slim row with only the rule.
    const divider = !text
    return (
      <div
        role="heading"
        aria-level={2}
        onDragOver={editing ? onDragOver : undefined}
        onDrop={editing ? onDrop : undefined}
        draggable={editing}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData('text/plain', view.id)
          e.dataTransfer.setData('application/x-ha-card', JSON.stringify({ tab, view: view.id, title: text || 'Divider' }))
          onDragStart()
        }}
        style={headingSpace(view.opts?.heading)}
        className={cn(
          'relative flex min-w-0 gap-4',
          divider ? 'items-center py-1' : 'items-end pt-5 pb-1',
          SPAN[view.size],
          view.align === 'center' && 'justify-center',
          view.align === 'end' && 'justify-end',
          editing && cn(EDIT_OUTLINE, 'cursor-grab px-2'),
          dragging && 'opacity-40',
        )}
      >
        {dropBefore && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-[var(--t-cyan)]" />}
        {dropAfter && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-1 bg-[var(--t-cyan)]" />}
        <HeadingText text={text} opts={view.opts?.heading} accent={view.look === 'accent'} align={view.align ?? 'start'} />
        {editing && (
          <EditChip
            name={divider ? 'the divider' : `the “${text}” heading`}
            grip
            label={divider ? 'divider' : 'heading'}
            across
            place={divider ? 'middle' : view.align === 'end' ? 'start' : 'end'}
            prev={index > 0 ? () => st.moveView(tab, view.id, -1) : undefined}
            next={index < count - 1 ? () => st.moveView(tab, view.id, 1) : undefined}
            onEdit={() => usePageCards.getState().show({ kind: 'card', tab, view: view.id })}
            onRemove={() => removeWithUndo(divider ? 'the divider' : `the “${text}” heading`, () => st.removeView(tab, view.id))}
          />
        )}
      </div>
    )
  }

  return (
    <section
      ref={card}
      aria-label={title}
      data-card={view.id}
      data-where="page"
      data-title={title}
      onDragOver={editing ? onDragOver : undefined}
      onDrop={editing ? onDrop : undefined}
      style={heightCss ? ({ height: heightCss, '--card-h': heightCss } as React.CSSProperties) : undefined}
      className={cn(
        CARD,
        'relative',
        !heightCss && 'max-h-[78vh]',
        SPAN[view.size],
        // Look: plain blends into the page; accent gets a highlighted frame.
        view.look === 'plain' && 'border-transparent bg-transparent',
        view.look === 'plain' && editing && EDIT_PLAIN,
        view.look === 'accent' && 'border-[color-mix(in_oklab,var(--t-cyan)_70%,transparent)] bg-[color-mix(in_oklab,var(--t-cyan)_6%,var(--t-pane))]',
        editing && EDIT_OUTLINE,
        dragging && 'opacity-40',
      )}
    >
      {/* Where a dragged card would land. */}
      {dropBefore && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 z-10 w-1 bg-[var(--t-cyan)]" />}
      {dropAfter && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 z-10 w-1 bg-[var(--t-cyan)]" />}
      {/* Header: the title, then the card's own controls, each labelled for screen readers. In edit mode the header is the drag handle. */}
      {showHeader && (
      <header
        className={cn(HEAD, editing && 'cursor-grab active:cursor-grabbing', view.noHeader && HEAD_FLOAT)}
        draggable={editing}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData('text/plain', view.id)
          // Also droppable on a view's name along the top, to move it there.
          e.dataTransfer.setData('application/x-ha-card', JSON.stringify({ tab, view: view.id, title }))
          onDragStart()
        }}
        title={editing ? 'drag to move' : undefined}
      >
        {editing && <GripVertical className={cn(T.dim, '-ml-1 size-3.5 shrink-0')} aria-hidden />}
        {editing ? (
          <button
            type="button"
            onClick={() => {
              usePageCards.getState().show({ kind: 'card', tab, view: view.id })
            }}
            title="change what this card shows, its title, look and size"
            className={cn(HEAD_TITLE, 'rounded-[var(--t-radius)] text-left underline decoration-dotted underline-offset-4 outline-none hover:text-[var(--t-cyan)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]')}
          >
            {title}
          </button>
        ) : (
          <h3 className={HEAD_TITLE} title={view.line}>
            {title}
          </h3>
        )}
        <span className={editing ? 'flex items-center gap-0.5' : HEAD_TOOLS}>
          {name === 'cam' && (
            <button type="button" onClick={() => void popOut(card.current)} aria-label="Pop out the camera" title="pop out: a floating window that stays on top" className={ctl}>
              <PictureInPicture2 className="size-3.5" strokeWidth={1.5} />
            </button>
          )}
          {editing && (
            <>
              <MoveTools name={title} across prev={index > 0 ? () => st.moveView(tab, view.id, -1) : undefined} next={index < count - 1 ? () => st.moveView(tab, view.id, 1) : undefined} />
              <RemoveTool name={title} onRemove={() => removeWithUndo(title, () => st.removeView(tab, view.id))} />
            </>
          )}
        </span>
      </header>
      )}
      <div className={cn(BODY, name === 'cam' && view.size !== 'small' && 't-card-fill')}>
        <Positioned line={view.line} align={view.align} valign={view.valign}>
          {cardWithOpts(view.line, view.opts) ?? out}
        </Positioned>
      </div>
      {editing && (
        <div
          role="slider"
          tabIndex={0}
          aria-label={`Width of ${title}`}
          aria-valuemin={1}
          aria-valuemax={5}
          aria-valuenow={SIZES_ORDER.indexOf(view.size) + 1}
          aria-valuetext={SIZE_LABEL[view.size]}
          title="drag to resize · double-click to reset · arrow keys too"
          onPointerDown={startResize}
          onDoubleClick={() => st.sizeView(tab, view.id, moduleFor(view.line)?.size ?? 'half')}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') stepSize(-1)
            else if (e.key === 'ArrowRight') stepSize(1)
            else return
            e.preventDefault()
          }}
          className="group/resize absolute inset-y-0 right-0 z-10 flex w-3 cursor-ew-resize touch-none items-center justify-center outline-none focus-visible:bg-[color-mix(in_oklab,var(--t-cyan)_20%,transparent)]"
        >
          <span className={cn('h-10 w-1 rounded-full bg-[var(--t-border-strong)] group-hover/resize:bg-[var(--t-cyan)]', resizing && 'bg-[var(--t-cyan)]')} />
        </div>
      )}
      {editing && (
        <div
          role="slider"
          tabIndex={0}
          aria-label={`Height of ${title}`}
          aria-valuemin={1}
          aria-valuemax={5}
          aria-valuenow={HEIGHT_ORDER.indexOf(height) + 1}
          aria-valuetext={HEIGHT_LABEL[height]}
          title="drag to change the height · double-click for auto · arrow keys too"
          onPointerDown={startHeight}
          onDoubleClick={() => st.heightView(tab, view.id, 'auto')}
          onKeyDown={(e) => {
            const i = HEIGHT_ORDER.indexOf(height) + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0)
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
            e.preventDefault()
            if (i >= 0 && i < HEIGHT_ORDER.length) st.heightView(tab, view.id, HEIGHT_ORDER[i])
          }}
          className="group/rh absolute inset-x-0 bottom-0 z-10 flex h-3 cursor-ns-resize touch-none items-center justify-center outline-none focus-visible:bg-[color-mix(in_oklab,var(--t-cyan)_20%,transparent)]"
        >
          <span className={cn('h-1 w-10 rounded-full bg-[var(--t-border-strong)] group-hover/rh:bg-[var(--t-cyan)]', resizing && 'bg-[var(--t-cyan)]')} />
        </div>
      )}
      {guides &&
        createPortal(
          <div aria-hidden className="pointer-events-none fixed inset-0 z-40">
            {FRACTIONS.map(([size, f]) => {
              const on = size === view.size
              return (
                <div key={size} className="absolute" style={{ left: guides.left + guides.width * f - 1, top: guides.top - 22, height: guides.height + 22 }}>
                  <span className={cn('absolute top-0 left-1/2 -translate-x-1/2 rounded-full px-2 py-0.5 font-sans text-[11.5px] whitespace-nowrap', on ? 'bg-[var(--t-cyan)] font-semibold text-[var(--t-bg)]' : 'bg-[var(--t-raised)] text-[var(--t-muted)]')}>{WIDTH_WORD[size]}</span>
                  <span className={cn('absolute top-6 bottom-0 left-0 w-0.5 rounded-full', on ? 'bg-[var(--t-cyan)]' : 'bg-[color-mix(in_oklab,var(--t-text)_25%,transparent)]')} />
                </div>
              )
            })}
          </div>,
          document.body,
        )}
      {(resizing || editing) && (
        <span aria-hidden className={cn('pointer-events-none absolute right-4 bottom-4 z-10 rounded-full bg-[var(--t-raised)] px-2 py-0.5 text-[length:calc(var(--t-size)*0.82)] text-[var(--t-text)] shadow transition-opacity', resizing ? 'opacity-100' : 'opacity-0')}>
          {SIZE_LABEL[view.size]} · {HEIGHT_LABEL[height]}
        </span>
      )}
      {/* One clear button in the middle of the card while editing: everything about it in a big window. */}
      {editing && <EditCardButton title={title} onClick={() => usePageCards.getState().show({ kind: 'card', tab, view: view.id })} />}
    </section>
  )
}

// ---------------------------------------------------------------- settings → tabs


/** With no cards there's nothing to sit beside: just off or on (on = fills the middle). */
const NO_CARDS: { v: TerminalPlace; label: string }[] = [
  { v: 'none', label: 'Off' },
  { v: 'below', label: 'On' },
]
const PLACES: { v: TerminalPlace; label: string }[] = [
  { v: 'none', label: 'Off' },
  { v: 'left', label: 'Left' },
  { v: 'right', label: 'Right' },
  { v: 'below', label: 'Below' },
]

/** A tiny drawing of where the terminal goes next to the cards. */
function PlaceIcon({ place, small }: { place: TerminalPlace; small?: boolean }) {
  const cards = <span className="flex-1 rounded-[2px] bg-[var(--t-violet)]/45" />
  const term = <span className="flex-1 rounded-[2px] bg-[var(--t-cyan)]/70" />
  return (
    <span aria-hidden className={cn('flex rounded-[3px] border border-[var(--t-border-strong)]', small ? 'h-4 w-6 gap-px p-px' : 'h-9 w-14 gap-1 p-1', place === 'below' ? 'flex-col' : 'flex-row')}>
      {place === 'left' && term}
      {cards}
      {(place === 'right' || place === 'below') && term}
    </span>
  )
}

export function Section({ step, title, help, children }: { step?: number; title: string; help?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        {step !== undefined && <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[var(--t-hover)] text-[12.5px] font-semibold text-[var(--t-text)]">{step}</span>}
        <div>
          <h3 className={ui.h3}>{title}</h3>
          {help && <p className={cn(ui.help, 'mt-0.5')}>{help}</p>}
        </div>
      </div>
      <div className={step !== undefined ? '@2xl:pl-9' : undefined}>{children}</div>
    </div>
  )
}

/** A view's name, its icon on the views bar, and icon-only. (The page's View settings window.) */
export function ViewNameIcon({ t }: { t: Tab }) {
  const st = useTabs()
  return (
    <div className="flex flex-col gap-4">
      <div className="flex max-w-md items-center gap-2">
        <IconPicker t={t} onPick={(icon) => st.setIcon(t.id, icon)} />
        <input key={t.name} defaultValue={t.name} onBlur={(e) => e.target.value.trim() && st.rename(t.id, e.target.value.trim())} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} aria-label={`Name of view ${t.name}`} className={cn(ui.input, 'h-10 min-w-0 flex-1 text-[15px]')} />
      </div>
      <Switch on={!!t.iconOnly} onFlip={() => st.setIcon(t.id, t.icon, !t.iconOnly)} label="Show only the icon on the bar" disabled={!viewIcon(t)} className="self-start" />
    </div>
  )
}

/** Where the terminal sits on a view. */
export function ViewTerminal({ t }: { t: Tab }) {
  const st = useTabs()
  return (
    <div className="flex flex-col gap-2.5">
      <div className="inline-flex w-fit flex-wrap gap-1 rounded-xl border border-[var(--t-border-soft)] bg-[color-mix(in_oklab,var(--t-text)_3%,transparent)] p-1" role="radiogroup" aria-label={`Terminal on ${t.name}`}>
        {(t.views.length ? PLACES : NO_CARDS).map((o) => {
          const on = t.views.length ? t.terminal === o.v : (t.terminal === 'none') === (o.v === 'none')
          return (
            <button key={o.v} type="button" role="radio" aria-checked={on} onClick={() => st.setTerminal(t.id, o.v)} className={cn('inline-flex h-10 items-center gap-2.5 rounded-lg px-3.5 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', on ? 'bg-[var(--t-sel)] font-medium text-[var(--t-text)] shadow-sm' : 'text-[var(--t-muted)] hover:bg-[var(--t-hover)] hover:text-[var(--t-text)]')}>
              {o.v === 'none' ? <span aria-hidden className="h-4 w-6 rounded-[3px] border border-dashed border-current opacity-70" /> : t.views.length ? <PlaceIcon place={o.v} small /> : <span aria-hidden className="h-4 w-6 rounded-[3px] bg-[var(--t-cyan)]/70" />}
              {t.views.length ? o.label : o.v === 'none' ? 'Off' : 'On'}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * How the Tab key completes, here as well as in Settings → Command line (user 2026-11-20: "the same place"). It's
 * one setting for the terminal on every view, since there's one prompt.
 */
function TabKeyChoice() {
  const tab = usePromptPrefs((s) => s.tab)
  const seg = (on: boolean) => cn('h-8 rounded-[var(--t-radius)] px-3.5 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', on ? 'bg-[var(--t-sel)] font-medium text-[var(--t-text)]' : 'text-[var(--t-muted)] hover:text-[var(--t-text)]')
  return (
    <div className="flex max-w-xl flex-col gap-2 px-1 pt-1">
      <span className="flex items-center gap-2 text-[14px] font-semibold text-[var(--t-text)]">
        Tab key
        <span className="rounded-full border border-[var(--t-border-strong)] px-1.5 text-[11.5px] font-normal text-[var(--t-muted)]">every view</span>
      </span>
      <span role="radiogroup" aria-label="Tab key" className={ui.segGroup}>
        {(['shell', 'editor'] as const).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={tab === m} onClick={() => usePromptPrefs.getState().update({ tab: m })} className={seg(tab === m)}>
            {m === 'shell' ? 'Shell (zsh)' : 'Editor (VS Code)'}
          </button>
        ))}
      </span>
      <span className="text-[13px] leading-snug text-[var(--t-muted)]">
        {tab === 'shell'
          ? 'Like a shell: suggestions show with nothing picked. Tab fills in what they all share, or picks the first; press Tab again to step down the list (Shift+Tab goes back), then Enter takes it.'
          : 'Like a code editor: the first suggestion is always picked; Tab or Enter takes it, and the arrow keys move through the list. With no list showing, Enter runs the line.'}{' '}
        <button type="button" onClick={() => useTermSettings.getState().show('prompt')} className="underline decoration-dotted underline-offset-4 hover:text-[var(--t-text)]">
          More command line settings
        </button>
      </span>
    </div>
  )
}

/** A switch with a name and one line about it, for the view window's extras. */
function Extra({ on, flip, name, scope, help, disabled }: { on: boolean; flip: () => void; name: string; scope: string; help: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={flip} className="flex items-start gap-3 rounded-[var(--t-radius)] px-1 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)] disabled:opacity-50">
      <Knob on={on} />
      <span className="flex min-w-0 flex-col gap-0.5 leading-tight">
        <span className="flex items-center gap-2 text-[14px] font-semibold text-[var(--t-text)]">
          {name}
          <span className="rounded-full border border-[var(--t-border-strong)] px-1.5 text-[11.5px] font-normal text-[var(--t-muted)]">{scope}</span>
        </span>
        <span className="max-w-xl text-[13px] leading-snug text-[var(--t-muted)]">{help}</span>
      </span>
    </button>
  )
}

/** Breadcrumbs on this view (the view window's Layout section): the "~ › view › dock › card" line. */
export function ViewBreadcrumbs({ t }: { t: Tab }) {
  const st = useTabs()
  return <Extra on={!t.noCrumbs} flip={() => st.patchTab(t.id, { noCrumbs: !t.noCrumbs || undefined })} name="Breadcrumbs" scope="this view" help="A thin line under the views bar showing where you are, like a code editor’s: ~ › view › dock › card. It follows the card you point at; click a part to jump to another view, dock or card." />
}

/**
 * The terminal's own options, right under where it sits (user 2026-11-20: they were "completely disconnected"):
 * the minimap (this view) and how Tab completes (every view, also in Settings → Command line). Shown while the
 * terminal is on.
 */
export function ViewTerminalOptions({ t }: { t: Tab }) {
  const st = useTabs()
  if (t.terminal === 'none') return <p className={ui.hint}>Turn the terminal on for its options: the minimap and the Tab key.</p>
  return (
    <div className="flex flex-col gap-4 border-l-2 border-[var(--t-border-strong)] pl-4">
      <Extra on={!t.noMinimap} flip={() => st.patchTab(t.id, { noMinimap: !t.noMinimap || undefined })} name="Minimap" scope="this view" help="A tiny picture of everything in the terminal down its right edge, with a box for the part on screen. Click or drag it to scroll back through long output. It hides itself when the terminal is narrow." />
      <TabKeyChoice />
    </div>
  )
}

/** Lock a view against changes on the page. */
export function ViewLock({ t }: { t: Tab }) {
  const st = useTabs()
  return (
    <Switch on={!!t.locked} onFlip={() => st.setLocked(t.id, !t.locked)} label={t.locked ? 'Locked' : 'Lock this view'} className="self-start" />
  )
}

/** The two options that apply to every view (Settings → Views & keys): the "something new" mark, and a reset. */
export function ViewPrefs() {
  const st = useTabs()
  const bootOn = useCrumbs((s) => s.boot)
  return (
    <div className="flex flex-col gap-5">
      <Section title="When a view has something new" help="How the names along the top show new problems or alerts.">
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="New-item marks">
          {(['pill', 'dot', 'brackets', 'off'] as const).map((b) => (
            <button key={b} type="button" role="radio" aria-checked={st.badge === b} onClick={() => st.setBadge(b)} className={cn(ui.choice(st.badge === b), 'flex-row px-4 py-2.5')}>
              problems {b !== 'off' ? <Badge n={5} style={b} warn /> : <span className="text-[var(--t-muted)]">(nothing)</span>}
            </button>
          ))}
        </div>
        <Switch on={st.badgeWarn} onFlip={() => st.setBadgeWarn(!st.badgeWarn)} label="Count warnings too" hint="Off: the number on a view with a health check only counts real problems (dead devices, flat batteries, an old backup), not updates waiting." className="mt-3 self-start" />
      </Section>
      <Section title="Start-up log" help="When the dashboard loads: a short boot sequence that ticks off connecting, loading your entities, reading the registries and sync, then fades. Any key or click skips it.">
        <Switch on={bootOn} onFlip={() => useCrumbs.getState().setBoot(!bootOn)} label="Show the start-up log" className="self-start" />
      </Section>
      <div>
        <button type="button" className={ui.btn} onClick={() => removeWithUndo('your views (back to the defaults)', st.reset)}>
          <RotateCcw className="size-4" /> Back to the default views
        </button>
      </div>
    </div>
  )
}
