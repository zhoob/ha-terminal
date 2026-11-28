// Events logs (live state changes as they happen). You can have several, each with its own stream:
// e.g. "doors & motion" on the left and "everything" on a view. Each log says where its changes come
// from, which types it keeps and what it hides. Side columns and view cards show a log by its id.
// Saved in this browser.
import { create } from 'zustand'

/** Where a log's changes come from: things on your entities cards, entities you pick, or everything. */
export type EventSource = 'cards' | 'picked' | 'all'
export type EventLog = { id: string; name: string; source: EventSource; entities: string[]; domains: string[]; exclude: string[] }

const KEY = 'ha-terminal-event-logs'
const OLD_KEY = 'ha-terminal-events'
const first = (): EventLog => ({ id: 'main', name: 'events', source: 'cards', entities: [], domains: [], exclude: [] })

const load = (): EventLog[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    // Fill anything missing, so a hand-edited or older backup can't break a log.
    if (Array.isArray(v) && v.length) return v.map((l: Partial<EventLog>, i: number) => ({ ...first(), id: i ? `log-${i}` : 'main', ...l }))
    // Before several logs: one set of preferences. Keep its filters.
    const old = JSON.parse(localStorage.getItem(OLD_KEY) ?? 'null')
    if (old) return [{ ...first(), source: old.source === 'all' ? 'all' : 'cards', domains: old.domains ?? [], exclude: old.exclude ?? [] }]
  } catch {
    /* fall through */
  }
  return [first()]
}

type EventsState = {
  logs: EventLog[]
  add: (p?: Partial<EventLog>) => string
  update: (id: string, p: Partial<EventLog>) => void
  remove: (id: string) => void
  reset: () => void
}

export const useEvents = create<EventsState>((set, get) => {
  const commit = (logs: EventLog[]) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(logs))
    } catch {
      /* per-viewer preference only */
    }
    set({ logs })
  }
  return {
    logs: load(),
    add: (p = {}) => {
      const id = `log-${Date.now().toString(36)}`
      commit([...get().logs, { ...first(), name: `events ${get().logs.length + 1}`, ...p, id }])
      return id
    },
    update: (id, p) => commit(get().logs.map((l) => (l.id === id ? { ...l, ...p, id } : l))),
    // The last log can't go: side columns and cards fall back to it.
    remove: (id) => get().logs.length > 1 && commit(get().logs.filter((l) => l.id !== id)),
    reset: () => commit([first()]),
  }
})

/** The log with this id, else the first one (a removed log's panes fall back to it). */
export const logById = (logs: EventLog[], id?: string) => logs.find((l) => l.id === id) ?? logs[0]

/** "sensor.phone_*" style patterns: * matches anything. */
export function matches(entity: string, pattern: string) {
  const p = pattern.trim().toLowerCase()
  if (!p) return false
  const re = new RegExp(`^${p.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`)
  return re.test(entity) || (!p.includes('.') && entity.startsWith(`${p}.`))
}

export const SOURCE_LABEL: Record<EventSource, string> = { cards: 'Things on my entities cards', picked: 'Only entities I choose', all: 'Everything in Home Assistant' }
export const SOURCE_ABOUT: Record<EventSource, string> = {
  cards: 'Lights, switches and sensors you’ve put on any entities card. Changes when your cards change.',
  picked: 'Just the entities you add below.',
  all: 'Every change Home Assistant reports. Busy: use “only these types” or “hide” to quieten it.',
}
/** Short words for a log's title corner. */
export const SOURCE_SHORT: Record<EventSource, string> = { cards: 'my cards', picked: 'chosen', all: 'everything' }
