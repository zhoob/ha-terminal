// The status bar along the bottom: which items show, in what order, any entity you add, and how it's
// spaced. Everything after the "gap" item sits on the right. Saved in this browser.
import { create } from 'zustand'

export type BarItem = { id: string; on: boolean }
export type BarSpacing = 'compact' | 'normal' | 'roomy'
export type BarSeparator = 'none' | 'dot' | 'line'

/** Built-in items, in plain words. Entities are added as "entity:<id>". */
export const BAR_ITEMS: Record<string, { label: string; about: string }> = {
  folder: { label: 'Folder', about: 'the room you\'re "in" (cd), on the coloured block' },
  link: { label: 'Connection', about: 'green when connected to Home Assistant' },
  version: { label: 'HA version', about: 'which Home Assistant you\'re on' },
  problems: { label: 'Problems', about: '✗ problems and ⚠ warnings from the health check, like an editor’s error count · click for the list' },
  ping: { label: 'Ping', about: 'how fast Home Assistant answers, and how many changes a second it sends' },
  weather: { label: 'Weather', about: 'temperature and conditions · which service: below' },
  door: { label: 'Door', about: 'open or closed (amber when open) · which door: below' },
  lights: { label: 'Lights on', about: 'how many lights are on' },
  gap: { label: '— gap —', about: 'everything after this sits on the right' },
  hints: { label: 'Keyboard hints', about: 'the shortcut reminders' },
  clock: { label: 'Clock', about: 'the time' },
}

const DEFAULT: { items: BarItem[]; spacing: BarSpacing; separator: BarSeparator } = {
  items: ['folder', 'link', 'ping', 'problems', 'version', 'weather', 'door', 'lights', 'gap', 'hints', 'clock'].map((id) => ({ id, on: true })),
  spacing: 'normal',
  separator: 'none',
}

const KEY = 'ha-terminal-statusbar'
const load = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (v && Array.isArray(v.items)) {
      let items: BarItem[] = v.items.some((i: BarItem) => i.id === 'gap') ? v.items : [...v.items, { id: 'gap', on: true }]
      // Items added since this was saved (ping, problems) go in after the connection, switched on.
      for (const id of ['problems', 'ping']) {
        if (items.some((i) => i.id === id)) continue
        const at = items.findIndex((i) => i.id === 'link')
        items = [...items.slice(0, at + 1), { id, on: true }, ...items.slice(at + 1)]
      }
      return { ...DEFAULT, ...v, items }
    }
  } catch {
    /* fall through */
  }
  return DEFAULT
}

type BarState = typeof DEFAULT & {
  toggle: (id: string) => void
  move: (id: string, dir: -1 | 1) => void
  addEntity: (entity: string) => void
  remove: (id: string) => void
  setSpacing: (s: BarSpacing) => void
  setSeparator: (s: BarSeparator) => void
  reset: () => void
}

export const useStatusBar = create<BarState>((set, get) => {
  const commit = (p: Partial<typeof DEFAULT>) => {
    const next = { items: p.items ?? get().items, spacing: p.spacing ?? get().spacing, separator: p.separator ?? get().separator }
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* per-viewer preference only */
    }
    set(next)
  }
  return {
    ...load(),
    toggle: (id) => commit({ items: get().items.map((i) => (i.id === id ? { ...i, on: !i.on } : i)) }),
    move: (id, dir) => {
      const items = [...get().items]
      const i = items.findIndex((x) => x.id === id)
      const j = i + dir
      if (i < 0 || j < 0 || j >= items.length) return
      ;[items[i], items[j]] = [items[j], items[i]]
      commit({ items })
    },
    addEntity: (entity) => {
      if (get().items.some((i) => i.id === `entity:${entity}`)) return
      // New entities go just before the gap (on the left side).
      const items = [...get().items]
      const gap = items.findIndex((i) => i.id === 'gap')
      items.splice(gap < 0 ? items.length : gap, 0, { id: `entity:${entity}`, on: true })
      commit({ items })
    },
    remove: (id) => commit({ items: get().items.filter((i) => i.id !== id) }),
    setSpacing: (spacing) => commit({ spacing }),
    setSeparator: (separator) => commit({ separator }),
    reset: () => commit(DEFAULT),
  }
})
