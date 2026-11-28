// Views: the pages across the top. Every page is built the same way:
//   left side column · [cards grid + terminal section] · right side column
// Side columns hold entities cards and events logs; the cards grid holds any look-only command
// (camera, timeline, chart…); the terminal section (the one shared session) can be off, below the
// cards or beside them, and fills the page when there are no cards. Edited in Settings → Views,
// saved in this browser.
import type { HassEntity } from 'home-assistant-js-websocket'
import { projectViews } from '@/config/dashboard.config'
import { toast } from 'sonner'
import { create } from 'zustand'
import { upgradePane, type DockSide, type SidePane } from './sidePanes'
import type { GlanceOpts } from './glanceIcons'
import type { CameraOpts } from './camOpts'
import type { ChartOpts } from './chartOpts'
import type { WatchOpts } from './watchOpts'
import type { TimelineOpts } from './timelineOpts'
import type { WeatherOpts } from './weatherOpts'
import type { MediaOpts } from './mediaOpts'
import type { CalOpts } from './calOpts'
import type { LogOpts } from './logOpts'
import type { FeedOpts } from './feedOpts'
import type { DoctorOpts } from './doctorOpts'
import type { PowerOpts } from './powerOpts'
import type { HeadingOpts } from './headingOpts'
import type { ExplorerOpts } from './explorerOpts'
import type { EntitiesLook } from './dockLook'

export type ViewSize = 'small' | 'medium' | 'half' | 'wide' | 'full'
/** align: where the card's content sits across its width (default left). */
export type ViewAlign = 'start' | 'center' | 'end'
/** height: how tall the card is (auto = as tall as its content, up to most of the screen). */
export type ViewHeight = 'auto' | 's' | 'm' | 'l' | 'xl'
/** look: normal (framed), plain (no frame, blends into the page) or accent (highlighted frame). */
export type ViewLook = 'normal' | 'plain' | 'accent'
/** title: your own name for the card; noHeader: hide its header bar (shown again while editing). */
/** opts: a card type's own settings (the glance card's columns, names, icons…). */
/** align / valign: where the content sits across and down the card (default top left). */
export type TabView = { id: string; line: string; size: ViewSize; align?: ViewAlign; valign?: ViewAlign; height?: ViewHeight; title?: string; noHeader?: boolean; look?: ViewLook; opts?: CardOpts }
export type CardOpts = { glance?: GlanceOpts; camera?: CameraOpts; chart?: ChartOpts; watch?: WatchOpts; timeline?: TimelineOpts; weather?: WeatherOpts; media?: MediaOpts; cal?: CalOpts; log?: LogOpts; feed?: FeedOpts; doctor?: DoctorOpts; power?: PowerOpts; heading?: HeadingOpts; tree?: ExplorerOpts; entities?: EntitiesLook }
export const HEIGHT_ORDER: ViewHeight[] = ['auto', 's', 'm', 'l', 'xl']
export const HEIGHT_LABEL: Record<ViewHeight, string> = { auto: 'auto', s: 'short', m: 'medium', l: 'tall', xl: 'extra tall' }
/** The CSS height of each preset (auto has none). */
export const HEIGHT_CSS: Record<Exclude<ViewHeight, 'auto'>, string> = { s: '14rem', m: '22rem', l: '32rem', xl: '72vh' }
/** Where a page's terminal section goes. With no cards, any choice but 'none' fills the page. */
export type TerminalPlace = 'none' | 'below' | 'left' | 'right'
/** kind is kept from older saves only; every page now works the same. */
/** locked: a wall-screen view; it can't be edited or added to from the page (only in Settings). */
/** strip: where the full-width dock sits (default bottom). dockTabs: docks that show one card at a time with tabs (default: all side by side). */
export type Tab = { id: string; name: string; kind?: 'terminal' | 'board'; views: TabView[]; panes: SidePane[]; terminal: TerminalPlace; locked?: boolean; icon?: string; iconOnly?: boolean; strip?: 'top' | 'bottom'; dockTabs?: DockSide[]; /** No breadcrumb bar on this view (user 2026-11-20). */ noCrumbs?: boolean; /** No minimap beside the terminal on this view. */ noMinimap?: boolean }
/**
 * How many cards each dock holds (user 2026-11-21: per dock, not per page; it used to be 6 across all four docks).
 * Headings and dividers don't count: they're tiny and ride along with the card after them.
 */
export const MAX_PER_DOCK = 6
const DOCK_WORD: Record<DockSide, string> = { left: 'left dock', right: 'right dock', top: 'top dock', bottom: 'bottom dock' }
/** A heading, divider or space (not a tabs card): free in a dock. */
export const isHeadingPane = (p: { line: string; tabs?: unknown }) => !p.tabs && ['heading', 'space'].includes(p.line.trim().split(/\s+/)[0])
/** The cards that count in one dock. */
export const dockCount = (panes: SidePane[], side: DockSide) => panes.filter((p) => p.side === side && !isHeadingPane(p)).length
/** Is there room in this dock for one more of this card? */
export const dockHasRoom = (panes: SidePane[], side: DockSide, line = '') => isHeadingPane({ line }) || dockCount(panes, side) < MAX_PER_DOCK
/** The dock a set of cards would overfill (only one that gains cards), or null. Nothing is ever cut off silently. */
const overfilled = (before: SidePane[], after: SidePane[]): DockSide | null => {
  for (const side of ['left', 'right', 'top', 'bottom'] as const) if (dockCount(after, side) > MAX_PER_DOCK && dockCount(after, side) > dockCount(before, side)) return side
  return null
}
const sayFull = (side: DockSide) => toast(`The ${DOCK_WORD[side]} is full`, { description: `A dock holds up to ${MAX_PER_DOCK} cards (headings and dividers don’t count). Move or remove one first, or use another dock.` })
const paneId = () => `p-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

const v = (line: string, size: ViewSize = 'medium'): TabView => ({ id: `${line}-${Math.random().toString(36).slice(2, 7)}`, line, size })

/** The terminal page's side columns before pages had their own: an entities card and the events log. */
function defaultPanes(): SidePane[] {
  try {
    const old = JSON.parse(localStorage.getItem('ha-terminal-side-panes') ?? 'null')
    if (Array.isArray(old)) return old.map((p: SidePane) => upgradePane(p))
  } catch {
    /* fall through */
  }
  return [
    { id: 'p-dock', line: 'dock', size: 'full', side: 'right' },
    { id: 'p-events', line: 'events', size: 'full', side: 'right' },
  ]
}

/** Older saves: the terminal tab takes the old side columns; boards get none. */
const upgrade = (t: Tab): Tab => ({
  ...t,
  views: t.views ?? [],
  panes: (t.panes ?? (t.kind === 'terminal' ? defaultPanes() : [])).map((p) => upgradePane(p, t.strip)),
  // 'beside' was the old name for the right of the cards.
  terminal: (t.terminal as string) === 'beside' ? 'right' : (t.terminal ?? (t.kind === 'terminal' ? 'below' : 'none')),
})

/** The views a fresh install starts with: only cards that work with anyone's Home Assistant (user 2026-11-18). */
export function defaultTabs(): Tab[] {
  return [
    { id: 'terminal', name: 'terminal', views: [], panes: defaultPanes(), terminal: 'below' },
    { id: 'home', name: 'home', views: [v('weather', 'medium'), v('cal', 'medium'), v('feed', 'medium'), v('history', 'full')], panes: [], terminal: 'none' },
    { id: 'problems', name: 'problems', views: [v('doctor', 'full')], panes: [], terminal: 'none' },
    { id: 'energy', name: 'energy', views: [v('power', 'half'), v('power today', 'half')], panes: [], terminal: 'none' },
    { id: 'output', name: 'output', views: [v('feed', 'full')], panes: [], terminal: 'none' },
  ]
}

/** An install that ran before the defaults stopped being this project's own keeps those views, saved once as its own. */
function keptProjectTabs(): Tab[] | null {
  const FLAG = 'ha-terminal-views-kept'
  try {
    if (localStorage.getItem(FLAG)) return null
    const usedBefore = Object.keys(localStorage).some((k) => k.startsWith('ha-terminal-') && !k.endsWith('-kept'))
    localStorage.setItem(FLAG, '1')
    if (!usedBefore || !projectViews.length) return null
  } catch {
    return null
  }
  return [
    { id: 'terminal', name: 'terminal', views: [], panes: defaultPanes(), terminal: 'below' },
    ...projectViews.map((t) => ({ id: t.id, name: t.name, views: t.views.map(([line, size]) => v(line, size)), panes: [], terminal: 'none' as const })),
  ]
}

/**
 * Card types for a view. Each one that shows something specific asks you to pick it from your own
 * Home Assistant (any camera, any sensors, any calendar…), so views work with anyone's entities.
 * `line` builds the command the card runs from what you picked.
 */
export type Pick =
  | { kind: 'dock' }
  | { kind: 'log' }
  /** Free text (a section heading's words). */
  | { kind: 'text'; what: string; placeholder: string }
  | { kind: 'entity'; many?: boolean; what: string; filter?: (e: HassEntity) => boolean; browse?: boolean; hint?: string }
/** cmd: the command its line starts with (how a saved card is recognised). */
export type ModuleType = { id: string; cmd: string; name: string; about: string; pick?: Pick; line: (ids: string[]) => string; size: ViewSize }

const domain = (e: HassEntity) => e.entity_id.split('.')[0]
const numeric = (e: HassEntity) => domain(e) === 'sensor' && Number.isFinite(Number(e.state))
const ONOFF_OR_EVENT = ['light', 'switch', 'fan', 'input_boolean', 'binary_sensor', 'scene', 'media_player', 'cover', 'lock', 'climate', 'person', 'device_tracker']

export const MODULES: ModuleType[] = [
  { id: 'camera', cmd: 'cam', name: 'Camera', about: 'A live camera picture.', pick: { kind: 'entity', what: 'camera', filter: (e) => domain(e) === 'camera', browse: true }, line: ([e]) => `cam ${e} hd`, size: 'wide' },
  { id: 'dock', cmd: 'dock', name: 'Entities card', about: 'One of your entities cards (lights, devices, sensors, buttons).', pick: { kind: 'dock' }, line: ([d]) => `dock show ${d}`, size: 'medium' },
  { id: 'timeline', cmd: 'history', name: 'Day timeline', about: 'Today as a timeline: when lights were on, doors opened, readings rose and fell.', pick: { kind: 'entity', many: true, what: 'things to show', filter: (e) => ONOFF_OR_EVENT.includes(domain(e)) || numeric(e), hint: 'lights, doors, motion, temperature…' }, line: (ids) => `history ${ids.join(' ')}`, size: 'full' },
  { id: 'explorer', cmd: 'tree', name: 'Explorer', about: 'Your home as a folder tree, like an editor’s: areas, devices and their entities, with a filter.', line: () => 'tree', size: 'medium' },
  { id: 'glance', cmd: 'glance', name: 'Glance', about: 'A row of things at a glance: each with its name, an icon and its state, like Home Assistant’s glance card.', pick: { kind: 'entity', many: true, what: 'entities', hint: 'lights, doors, sensors, updates…' }, line: (ids) => `glance ${ids.join(' ')}`, size: 'half' },
  { id: 'chart', cmd: 'chart', name: 'Chart', about: 'Numeric sensors as lines over the last day.', pick: { kind: 'entity', many: true, what: 'sensors to chart', filter: numeric, hint: 'temperature, humidity, power, speed…' }, line: (ids) => `chart ${ids.join(' ')}`, size: 'half' },
  { id: 'log', cmd: 'log', name: 'History log', about: 'When one thing changed today, with a timeline.', pick: { kind: 'entity', what: 'device or sensor' }, line: ([e]) => `log ${e}`, size: 'half' },
  { id: 'watch', cmd: 'watch', name: 'Live value', about: 'One thing, updating as it changes, with a small chart.', pick: { kind: 'entity', what: 'device or sensor' }, line: ([e]) => `watch ${e}`, size: 'medium' },
  { id: 'weather', cmd: 'weather', name: 'Weather', about: 'Now and the week ahead.', pick: { kind: 'entity', what: 'weather service', filter: (e) => domain(e) === 'weather', browse: true }, line: ([e]) => `weather ${e}`, size: 'medium' },
  { id: 'media', cmd: 'player', name: 'Media player', about: 'What’s playing, with its cover, a time bar, play / pause, skip, volume, shuffle, repeat and the source.', pick: { kind: 'entity', what: 'media player', filter: (e) => domain(e) === 'media_player', browse: true }, line: ([e]) => `player ${e}`, size: 'medium' },
  { id: 'cal', cmd: 'cal', name: 'Calendar', about: 'Upcoming events for the next week.', pick: { kind: 'entity', many: true, what: 'calendars', filter: (e) => domain(e) === 'calendar', browse: true }, line: (ids) => `cal ${ids.join(' ')}`, size: 'medium' },
  { id: 'heading', cmd: 'heading', name: 'Section heading', about: 'A title across the page that groups the cards under it: “Outside”, “Energy”, “Bedroom”. No words: a divider line between cards (in docks too).', pick: { kind: 'text', what: 'heading text', placeholder: 'e.g. Outside' }, line: ([t]) => `heading ${t ?? ''}`.trim(), size: 'full' },
  { id: 'space', cmd: 'space', name: 'Space', about: 'Empty room between cards: a gap you choose the size of. It only shows while you’re editing.', line: () => 'space m', size: 'full' },
  { id: 'events', cmd: 'events', name: 'Events log', about: 'Changes as they happen. Each events log shows its own things (Settings → Events logs).', pick: { kind: 'log' }, line: ([l]) => `events ${l}`, size: 'half' },
  { id: 'feed', cmd: 'feed', name: 'Alert feed', about: 'Your recent alerts as they happen.', line: () => 'feed', size: 'half' },
  { id: 'doctor', cmd: 'doctor', name: 'Health check', about: 'Offline devices, low batteries, backups, updates.', line: () => 'doctor', size: 'full' },
  { id: 'problems', cmd: 'doctor', name: 'Problems only', about: 'The health check, but only what needs a look.', line: () => 'doctor -q', size: 'half' },
  { id: 'power', cmd: 'power', name: 'Power use', about: 'What is using electricity now, and what today cost (needs power sensors set up).', line: () => 'power', size: 'full' },
]

/** Widths in plain words. */
// Words, not ¼ ⅓ ⅔: the mono fonts don't have those glyphs.
export const SIZE_LABEL: Record<ViewSize, string> = { small: 'quarter width', medium: 'third width', half: 'half width', wide: 'two-thirds width', full: 'full width' }

const KEY = 'ha-terminal-tabs'
const load = (): { tabs: Tab[]; active: string } => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (s && Array.isArray(s.tabs) && s.tabs.length) return { tabs: s.tabs.map(upgrade), active: s.tabs.some((t: Tab) => t.id === s.active) ? s.active : s.tabs[0].id }
  } catch {
    /* fall through */
  }
  const kept = keptProjectTabs()
  if (kept) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ tabs: kept, active: 'terminal' }))
    } catch {
      /* per-viewer preference only */
    }
    return { tabs: kept, active: 'terminal' }
  }
  return { tabs: defaultTabs(), active: 'terminal' }
}

/** The index of the next card in the same dock as this one (dir -1 before, 1 after), or -1 if it's at that end. */
export function dockNeighbour(panes: SidePane[], pane: string, dir: -1 | 1) {
  const i = panes.findIndex((x) => x.id === pane)
  if (i < 0) return -1
  for (let j = i + dir; j >= 0 && j < panes.length; j += dir) if (panes[j].side === panes[i].side) return j
  return -1
}

/** How a tab shows it has something new: a number in a pill, a coloured dot, [1], or nothing. */
export type BadgeStyle = 'pill' | 'dot' | 'brackets' | 'off'
const BADGE_KEY = 'ha-terminal-tab-badge'
const loadBadge = (): BadgeStyle => {
  try {
    const v = localStorage.getItem(BADGE_KEY) as BadgeStyle | null
    return v && ['pill', 'dot', 'brackets', 'off'].includes(v) ? v : 'pill'
  } catch {
    return 'pill'
  }
}

const BADGE_WARN_KEY = 'ha-terminal-tab-badge-warn'
const loadBadgeWarn = () => {
  try {
    return localStorage.getItem(BADGE_WARN_KEY) === '1'
  } catch {
    return false
  }
}

type TabsState = {
  tabs: Tab[]
  active: string
  badge: BadgeStyle
  setBadge: (b: BadgeStyle) => void
  /** The problems count also counts warnings (updates, low-ish batteries); default: only real problems. */
  badgeWarn: boolean
  setBadgeWarn: (on: boolean) => void
  setActive: (id: string) => void
  /** The view being edited on the page (cards show their controls), or null: views are locked by default. */
  editing: string | null
  setEditing: (id: string | null) => void
  /** Put back a saved copy of the views (undo after a removal). */
  restoreTabs: (tabs: Tab[]) => void
  /** Drop a card at a position (drag and drop on the page). */
  placeView: (tab: string, view: string, index: number) => void
  /** Drop a view at a position along the top. */
  placeTab: (id: string, index: number) => void
  /** A card to open in Settings → Views (clicking a card's title while editing). */
  focusCard: string | null
  setFocusCard: (id: string | null) => void
  /** A new view with cards already on it (templates); returns its id. */
  addTabWith: (name: string, views: { line: string; size: ViewSize }[]) => string
  addTab: (name: string) => string
  rename: (id: string, name: string) => void
  remove: (id: string) => void
  move: (id: string, dir: -1 | 1) => void
  /** Adds a card to the grid and returns its id. */
  addView: (tab: string, line: string, size?: ViewSize) => string
  /** Add a card at a position in the grid (a pin dropped onto the page). */
  addViewAt: (tab: string, line: string, size: ViewSize, index: number) => void
  removeView: (tab: string, view: string) => void
  moveView: (tab: string, view: string, dir: -1 | 1) => void
  sizeView: (tab: string, view: string, size: ViewSize) => void
  alignView: (tab: string, view: string, align: ViewAlign) => void
  heightView: (tab: string, view: string, height: ViewHeight) => void
  /** Change any of a card's display options (title, header, look). */
  patchView: (tab: string, view: string, patch: { title?: string; noHeader?: boolean; look?: ViewLook; opts?: CardOpts; valign?: ViewAlign }) => void
  /** Copy a card to another view (or the same one, as a duplicate right after it); move = take it off the first. */
  copyView: (from: string, view: string, to: string, move?: boolean) => void
  /** Change what a card shows (its command line). */
  setViewLine: (tab: string, view: string, line: string) => void
  setTerminal: (tab: string, place: TerminalPlace) => void
  setLocked: (tab: string, locked: boolean) => void
  /** icon: a VIEW_ICONS key, 'none', or undefined (guess from the name). iconOnly hides the name on the bar. */
  setIcon: (tab: string, icon: string | undefined, iconOnly?: boolean) => void
  /** Adds a card to a dock and returns its id ("" when the docks are full). */
  addPane: (tab: string, p: { line: string; side: DockSide }) => string
  /** Where the full-width dock sits: above or below the page. */
  /** Show a dock's cards one at a time with tabs (on) or all side by side (off). */
  setDockTabs: (tab: string, dock: DockSide, on: boolean) => void
  /** Turn a docked card into a tabs card (it becomes the first tab). */
  makeTabsCard: (tab: string, pane: string) => void
  /** Add a card as another tab of a tabs card. */
  addToTabsCard: (tab: string, pane: string, line: string) => string
  moveInTabsCard: (tab: string, pane: string, card: string, dir: -1 | 1) => void
  /** Break a tabs card back into separate cards in the same dock. */
  splitTabsCard: (tab: string, pane: string) => void
  /** Move a card from the grid into a dock (at the end, or before another docked card). False when the docks are full. */
  moveCardToDock: (tab: string, view: string, side: DockSide, before?: string) => boolean
  /** Move a docked card into the grid at a position. Tabs cards stay docked (split them first). */
  moveDockToGrid: (tab: string, pane: string, index: number) => void
  /** Set up a view in one go (an empty view's starter layouts). */
  patchTab: (tab: string, patch: { views?: TabView[]; panes?: SidePane[]; terminal?: TerminalPlace; strip?: 'top' | 'bottom'; noCrumbs?: boolean; noMinimap?: boolean }) => void
  updatePane: (tab: string, pane: string, p: Partial<SidePane>) => void
  removePane: (tab: string, pane: string) => void
  movePane: (tab: string, pane: string, dir: -1 | 1) => void
  /** Move a docked card one place within its own dock (left, right or the strip), past nothing else. */
  movePaneInDock: (tab: string, pane: string, dir: -1 | 1) => void
  /** Replace a page's side cards in one go (reordering within a side, moving across). */
  setPanes: (tab: string, panes: SidePane[]) => void
  reset: () => void
}

export const useTabs = create<TabsState>((set, get) => {
  const commit = (p: Partial<{ tabs: Tab[]; active: string }>) => {
    const next = { tabs: p.tabs ?? get().tabs, active: p.active ?? get().active }
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* per-viewer preference only */
    }
    set(next)
  }
  const mapTab = (id: string, f: (t: Tab) => Tab) => get().tabs.map((t) => (t.id === id ? f(t) : t))
  /** Change one card, wherever it is on the page: the grid or a side column. */
  const onCard = (t: Tab, id: string, f: (x: TabView) => TabView): Tab => ({ ...t, views: t.views.map((x) => (x.id === id ? f(x) : x)), panes: t.panes.map((x) => (x.id === id ? { ...x, ...f(x), side: x.side } : x.tabs?.some((c) => c.id === id) ? { ...x, tabs: x.tabs.map((c) => (c.id === id ? f(c) : c)) } : x)) })
  /** Take a card out of any tabs card; a tabs card left with one card becomes that card again. */
  const dropFromTabs = (panes: SidePane[], id: string): SidePane[] =>
    panes.flatMap((x) => {
      if (!x.tabs?.some((c) => c.id === id)) return [x]
      const rest = x.tabs.filter((c) => c.id !== id)
      if (!rest.length) return []
      if (rest.length === 1) return [{ ...rest[0], side: x.side }]
      return [{ ...x, tabs: rest }]
    })
  const swap = <T,>(arr: T[], i: number, j: number) => {
    if (i < 0 || j < 0 || j >= arr.length) return arr
    const a = [...arr]
    ;[a[i], a[j]] = [a[j], a[i]]
    return a
  }
  return {
    ...load(),
    badge: loadBadge(),
    editing: null,
    setEditing: (editing) => set({ editing }),
    restoreTabs: (tabs) => commit({ tabs }),
    placeView: (tab, view, index) =>
      commit({
        tabs: mapTab(tab, (t) => {
          const from = t.views.findIndex((x) => x.id === view)
          if (from < 0) return t
          const views = [...t.views]
          const [moved] = views.splice(from, 1)
          views.splice(Math.max(0, Math.min(views.length, from < index ? index - 1 : index)), 0, moved)
          return { ...t, views }
        }),
      }),
    placeTab: (id, index) => {
      const tabs = [...get().tabs]
      const from = tabs.findIndex((t) => t.id === id)
      if (from < 0) return
      const [moved] = tabs.splice(from, 1)
      tabs.splice(Math.max(0, Math.min(tabs.length, from < index ? index - 1 : index)), 0, moved)
      commit({ tabs })
    },
    focusCard: null,
    setFocusCard: (focusCard) => set({ focusCard }),
    addTabWith: (name, views) => {
      const id = get().addTab(name)
      commit({ tabs: mapTab(id, (t) => ({ ...t, views: views.map((x) => v(x.line, x.size)) })) })
      return id
    },
    badgeWarn: loadBadgeWarn(),
    setBadgeWarn: (badgeWarn) => {
      try {
        if (badgeWarn) localStorage.setItem(BADGE_WARN_KEY, '1')
        else localStorage.removeItem(BADGE_WARN_KEY)
      } catch {
        /* per-viewer preference only */
      }
      set({ badgeWarn })
    },
    setBadge: (badge) => {
      try {
        localStorage.setItem(BADGE_KEY, badge)
      } catch {
        /* per-viewer preference only */
      }
      set({ badge })
    },
    // Moving to another view leaves edit mode.
    setActive: (active) => {
      if (get().editing && get().editing !== active) set({ editing: null })
      commit({ active })
    },
    addTab: (name) => {
      const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tab'
      let id = base
      for (let i = 2; get().tabs.some((t) => t.id === id); i++) id = `${base}-${i}`
      commit({ tabs: [...get().tabs, { id, name: name.toLowerCase(), views: [], panes: [], terminal: 'none' }] })
      return id
    },
    rename: (id, name) => commit({ tabs: mapTab(id, (t) => ({ ...t, name: name.toLowerCase() })) }),
    remove: (id) => {
      const t = get().tabs.find((x) => x.id === id)
      // The last page stays: there's always somewhere to land.
      if (!t || get().tabs.length < 2) return
      const tabs = get().tabs.filter((x) => x.id !== id)
      commit({ tabs, active: get().active === id ? tabs[0].id : get().active })
    },
    move: (id, dir) => {
      const i = get().tabs.findIndex((t) => t.id === id)
      commit({ tabs: swap(get().tabs, i, i + dir) })
    },
    addViewAt: (tab, line, size, index) => commit({ tabs: mapTab(tab, (t) => ({ ...t, views: [...t.views.slice(0, index), v(line, size), ...t.views.slice(index)] })) }),
    addView: (tab, line, size = 'medium') => {
      const card = v(line, size)
      commit({ tabs: mapTab(tab, (t) => ({ ...t, views: [...t.views, card] })) })
      return card.id
    },
    removeView: (tab, view) => commit({ tabs: mapTab(tab, (t) => ({ ...t, views: t.views.filter((x) => x.id !== view), panes: dropFromTabs(t.panes.filter((x) => x.id !== view), view) })) }),
    makeTabsCard: (tab, pane) =>
      commit({
        tabs: mapTab(tab, (t) => ({
          ...t,
          panes: t.panes.map((x) => {
            if (x.id !== pane || x.tabs) return x
            const card: TabView = { id: `${x.line}-${Math.random().toString(36).slice(2, 7)}`, line: x.line, size: 'full', align: x.align, valign: x.valign, title: x.title, noHeader: x.noHeader, look: x.look, opts: x.opts }
            return { id: x.id, line: 'tabs', size: 'full', side: x.side, tabs: [card] }
          }),
        })),
      }),
    addToTabsCard: (tab, pane, line) => {
      const id = `${line}-${Math.random().toString(36).slice(2, 7)}`
      commit({ tabs: mapTab(tab, (t) => ({ ...t, panes: t.panes.map((x) => (x.id === pane && x.tabs ? { ...x, tabs: [...x.tabs, { id, line, size: 'full' }] } : x)) })) })
      return id
    },
    moveInTabsCard: (tab, pane, card, dir) => commit({ tabs: mapTab(tab, (t) => ({ ...t, panes: t.panes.map((x) => (x.id === pane && x.tabs ? { ...x, tabs: swap(x.tabs, x.tabs.findIndex((c) => c.id === card), x.tabs.findIndex((c) => c.id === card) + dir) } : x)) })) }),
    moveCardToDock: (tab, view, side, before) => {
      const t = get().tabs.find((x) => x.id === tab)
      const card = t?.views.find((x) => x.id === view)
      if (!t || !card) return false
      if (!dockHasRoom(t.panes, side, card.line)) {
        sayFull(side)
        return false
      }
      const pane: SidePane = { id: paneId(), line: card.line, size: 'full', align: card.align, valign: card.valign, title: card.title, noHeader: card.noHeader, look: card.look, opts: card.opts, side }
      const at = before ? t.panes.findIndex((x) => x.id === before) : -1
      const panes = at >= 0 ? [...t.panes.slice(0, at), pane, ...t.panes.slice(at)] : [...t.panes, pane]
      commit({ tabs: mapTab(tab, (x) => ({ ...x, views: x.views.filter((c) => c.id !== view), panes })) })
      return true
    },
    moveDockToGrid: (tab, pane, index) =>
      commit({
        tabs: mapTab(tab, (t) => {
          const p = t.panes.find((x) => x.id === pane)
          if (!p || p.tabs) return t
          const card: TabView = { id: `${p.line}-${Math.random().toString(36).slice(2, 7)}`, line: p.line, size: 'half', align: p.align, valign: p.valign, title: p.title, noHeader: p.noHeader, look: p.look, opts: p.opts }
          const views = [...t.views.slice(0, index), card, ...t.views.slice(index)]
          return { ...t, views, panes: t.panes.filter((x) => x.id !== pane) }
        }),
      }),
    patchTab: (tab, patch) => commit({ tabs: mapTab(tab, (t) => ({ ...t, ...patch })) }),
    splitTabsCard: (tab, pane) => {
      const t = get().tabs.find((x) => x.id === tab)
      if (!t) return
      const panes = t.panes.flatMap((x) => (x.id === pane && x.tabs ? x.tabs.map((c) => ({ ...c, side: x.side })) : [x]))
      const full = overfilled(t.panes, panes)
      if (full) return void sayFull(full)
      commit({ tabs: mapTab(tab, (x) => ({ ...x, panes })) })
    },
    moveView: (tab, view, dir) =>
      commit({
        tabs: mapTab(tab, (t) => {
          const i = t.views.findIndex((x) => x.id === view)
          return { ...t, views: swap(t.views, i, i + dir) }
        }),
      }),
    sizeView: (tab, view, size) => commit({ tabs: mapTab(tab, (t) => onCard(t, view, (x) => ({ ...x, size }))) }),
    patchView: (tab, view, patch) => commit({ tabs: mapTab(tab, (t) => onCard(t, view, (x) => ({ ...x, ...patch }))) }),
    copyView: (from, view, to, move) => {
      const fromTab = get().tabs.find((t) => t.id === from)
      const side = fromTab?.panes.find((x) => x.id === view)
      if (side) {
        const card: TabView = { id: side.id, line: side.line, size: side.size, align: side.align, valign: side.valign, height: side.height, title: side.title, noHeader: side.noHeader, look: side.look, opts: side.opts }
        if (from === to && fromTab && !dockHasRoom(fromTab.panes, side.side, side.line)) return void sayFull(side.side)
        const tabs = get().tabs.map((t) => {
          let panes = t.panes
          let views = t.views
          if (t.id === from && from === to) {
            const i = panes.findIndex((x) => x.id === view)
            panes = [...panes.slice(0, i + 1), { ...side, id: paneId() }, ...panes.slice(i + 1)]
          } else {
            if (move && t.id === from) panes = panes.filter((x) => x.id !== view)
            if (t.id === to) views = [...views, { ...card, id: `${card.line}-${Math.random().toString(36).slice(2, 7)}`, size: 'half' }]
          }
          return panes === t.panes && views === t.views ? t : { ...t, panes, views }
        })
        commit({ tabs })
        return
      }
      const src = fromTab?.views.find((x) => x.id === view)
      if (!src) return
      const copy = { ...src, id: `${src.line}-${Math.random().toString(36).slice(2, 7)}` }
      const tabs = get().tabs.map((t) => {
        let views = t.views
        if (move && t.id === from && from !== to) views = views.filter((x) => x.id !== view)
        if (t.id === to) {
          if (from === to) {
            const i = views.findIndex((x) => x.id === view)
            views = [...views.slice(0, i + 1), copy, ...views.slice(i + 1)]
          } else views = [...views, copy]
        }
        return views === t.views ? t : { ...t, views }
      })
      commit({ tabs })
    },
    heightView: (tab, view, height) => commit({ tabs: mapTab(tab, (t) => onCard(t, view, (x) => ({ ...x, height: height === 'auto' ? undefined : height }))) }),
    alignView: (tab, view, align) => commit({ tabs: mapTab(tab, (t) => onCard(t, view, (x) => ({ ...x, align: align === 'start' ? undefined : align }))) }),
    setViewLine: (tab, view, line) => commit({ tabs: mapTab(tab, (t) => onCard(t, view, (x) => ({ ...x, line }))) }),
    setTerminal: (tab, terminal) => commit({ tabs: mapTab(tab, (t) => ({ ...t, terminal })) }),
    // Locking a view also ends editing it.
    setIcon: (tab, icon, iconOnly) => commit({ tabs: mapTab(tab, (t) => ({ ...t, icon, iconOnly: iconOnly === undefined ? t.iconOnly : iconOnly || undefined })) }),
    setLocked: (tab, locked) => {
      if (locked && get().editing === tab) set({ editing: null })
      commit({ tabs: mapTab(tab, (t) => ({ ...t, locked: locked || undefined })) })
    },
    addPane: (tab, p) => {
      const side = p.side ?? 'right'
      if (!dockHasRoom(get().tabs.find((t) => t.id === tab)?.panes ?? [], side, p.line)) {
        sayFull(side)
        return ''
      }
      const id = paneId()
      commit({ tabs: mapTab(tab, (t) => ({ ...t, panes: [...t.panes, { size: 'full', ...p, id } as SidePane] })) })
      return id
    },
    updatePane: (tab, pane, p) => commit({ tabs: mapTab(tab, (t) => ({ ...t, panes: t.panes.map((x) => (x.id === pane ? { ...x, ...p } : x)) })) }),
    removePane: (tab, pane) => commit({ tabs: mapTab(tab, (t) => ({ ...t, panes: t.panes.filter((x) => x.id !== pane) })) }),
    movePane: (tab, pane, dir) =>
      commit({
        tabs: mapTab(tab, (t) => {
          const i = t.panes.findIndex((x) => x.id === pane)
          return { ...t, panes: swap(t.panes, i, i + dir) }
        }),
      }),
    movePaneInDock: (tab, pane, dir) =>
      commit({
        tabs: mapTab(tab, (t) => {
          const i = t.panes.findIndex((x) => x.id === pane)
          const j = dockNeighbour(t.panes, pane, dir)
          return i < 0 || j < 0 ? t : { ...t, panes: swap(t.panes, i, j) }
        }),
      }),
    setDockTabs: (tab, dock, on) => commit({ tabs: mapTab(tab, (t) => { const set = new Set(t.dockTabs ?? []); if (on) set.add(dock); else set.delete(dock); return { ...t, dockTabs: set.size ? [...set] : undefined } }) }),
    setPanes: (tab, panes) => {
      const full = overfilled(get().tabs.find((t) => t.id === tab)?.panes ?? [], panes)
      if (full) return void sayFull(full)
      commit({ tabs: mapTab(tab, (t) => ({ ...t, panes })) })
    },
    reset: () => commit({ tabs: defaultTabs(), active: 'terminal' }),
  }
})

/** Side columns of a page, left and right. */
export const sides = (t: Tab) => ({ left: t.panes.filter((p) => p.side === 'left'), right: t.panes.filter((p) => p.side === 'right'), top: t.panes.filter((p) => p.side === 'top'), bottom: t.panes.filter((p) => p.side === 'bottom') })

/** The page that holds the session when you type from a page without one: the first with a terminal. */
export const terminalPage = (tabs: Tab[]) => tabs.find((t) => t.terminal !== 'none')
