// The `top` pane's layout: your own groups of entities, in your order. Saved in this browser only;
// nothing changes in Home Assistant. Any entity can be shown; only approved ones can be controlled.
import type { HassEntities, HassEntity } from 'home-assistant-js-websocket'
import { create } from 'zustand'
import { isAllowed } from '@/ha/services'
import { isUnavailable } from '@/ha/store'
import { tidy } from './format'
import { T } from './theme'
import { rooms, slug, targets, type Target } from './registry'

/** A reading shown on the right of a group's heading (e.g. the room's temperature), with your own wording. */
/** icon: an ASCII icon before it ('auto' = picked from the entity), none when unset. */
export type GroupReading = { entity: string; name?: string; prefix?: string; suffix?: string; icon?: string }
/**
 * A section of an entities card. Its heading can carry readings ("living ···· 22.5°C · 48%"): readings
 * (older saves: a single reading), where they sit (readingAt), the divider between the name and them, and
 * the separator between several.
 */
export type TopGroup = { id: string; title: string; items: string[]; reading?: GroupReading; readings?: GroupReading[]; readingAt?: 'left' | 'center' | 'right'; divider?: 'none' | 'line' | 'dots'; readingSep?: string }
/** A section's readings, old single-reading saves included. */
export const readingsOf = (g: TopGroup): GroupReading[] => g.readings ?? (g.reading ? [g.reading] : [])

const KEY = 'ha-terminal-top'
const DOCKS_KEY = 'ha-terminal-docks'

/** A dock: a named set of groups. You can have several and switch between them. */
export type Dock = { id: string; name: string; groups: TopGroup[] }

/** Today's pane: one group per room (its lights), devices, scenes. */
export function defaultLayout(): TopGroup[] {
  return [
    ...rooms.map((r) => ({ id: r.slug, title: r.slug, items: targets.filter((t) => t.room === r.slug && t.kind === 'light').map((t) => t.entity) })),
    { id: 'devices', title: 'devices', items: targets.filter((t) => t.kind === 'fan' || t.kind === 'switch' || t.kind === 'toggle').map((t) => t.entity) },
    { id: 'scenes', title: 'scenes', items: targets.filter((t) => t.kind === 'scene').map((t) => t.entity) },
  ]
}

/** Saved docks; the first run turns the old single layout into a dock called "main". */
const loadDocks = (): { docks: Dock[]; active: string } => {
  try {
    const v = JSON.parse(localStorage.getItem(DOCKS_KEY) ?? 'null')
    if (v && Array.isArray(v.docks) && v.docks.length) return { docks: v.docks, active: v.docks.some((d: Dock) => d.id === v.active) ? v.active : v.docks[0].id }
  } catch {
    /* fall through */
  }
  return { docks: [{ id: 'main', name: 'main', groups: load() }], active: 'main' }
}

const load = (): TopGroup[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return Array.isArray(v) && v.every((g) => g && typeof g.title === 'string' && Array.isArray(g.items)) ? v : defaultLayout()
  } catch {
    return defaultLayout()
  }
}

export const groupId = (title: string, taken: TopGroup[]) => {
  const base = slug(title) || 'group'
  let id = base
  for (let i = 2; taken.some((g) => g.id === id); i++) id = `${base}-${i}`
  return id
}

type TopState = {
  groups: TopGroup[]
  /** Add an entity to a group (created if it doesn't exist). Moves it if it's elsewhere. */
  add: (entity: string, group?: string) => string
  remove: (entity: string) => boolean
  move: (entity: string, group: string) => string
  /** Move an item up/down inside its group. */
  nudge: (entity: string, dir: -1 | 1) => void
  newGroup: (title: string) => string
  renameGroup: (id: string, title: string) => void
  /** Set or clear (undefined) the reading beside a group's heading. */
  setReading: (id: string, reading: GroupReading | undefined) => void
  removeGroup: (id: string) => void
  moveGroup: (id: string, dir: -1 | 1) => void
  reset: () => void
  /** Drag and drop: put an entity at a position in a group (taking it out of wherever it was). */
  place: (entity: string, group: string, index: number) => void
  /** Drag and drop: move a group to a position. */
  placeGroup: (id: string, index: number) => void
  docks: Dock[]
  active: string
  switchDock: (id: string) => void
  addDock: (name: string) => string
  renameDock: (id: string, name: string) => void
  removeDock: (id: string) => void
  /** Add a ready-made dock (e.g. discovered from HA areas) and show it. */
  addDockWith: (name: string, groups: TopGroup[]) => string
  /** The pane's edit mode (not saved). */
  editing: boolean
  setEditing: (on: boolean) => void
  /** Change any entities card by id (undefined = the one showing), e.g. while editing it on the page. */
  editDock: (id: string | undefined, fn: (groups: TopGroup[]) => TopGroup[]) => void
  /** Put back a snapshot of every entities card (Undo). */
  restoreDocks: (docks: Dock[]) => void
}

export const useTopLayout = create<TopState>((set, get) => {
  // `groups` is always the dock that's showing; every edit is written back into `docks`.
  const persist = (docks: Dock[], active: string) => {
    try {
      localStorage.setItem(DOCKS_KEY, JSON.stringify({ docks, active }))
    } catch {
      /* per-viewer preference only */
    }
  }
  const commit = (groups: TopGroup[]) => {
    const docks = get().docks.map((d) => (d.id === get().active ? { ...d, groups } : d))
    persist(docks, get().active)
    set({ groups, docks })
  }
  const initial = loadDocks()
  const findGroup = (name: string) => {
    const n = name.toLowerCase()
    return get().groups.find((g) => g.id === n || g.title.toLowerCase() === n)
  }
  return {
    docks: initial.docks,
    active: initial.active,
    groups: initial.docks.find((d) => d.id === initial.active)!.groups,
    switchDock: (id) => {
      const d = get().docks.find((x) => x.id === id)
      if (!d) return
      persist(get().docks, id)
      set({ active: id, groups: d.groups })
    },
    addDock: (name) => {
      const base = slug(name) || 'dock'
      let id = base
      for (let i = 2; get().docks.some((d) => d.id === id); i++) id = `${base}-${i}`
      const docks = [...get().docks, { id, name: name.toLowerCase(), groups: [{ id: 'things', title: 'things', items: [] }] }]
      persist(docks, id)
      set({ docks, active: id, groups: docks[docks.length - 1].groups })
      return id
    },
    renameDock: (id, name) => {
      const docks = get().docks.map((d) => (d.id === id ? { ...d, name: name.toLowerCase() } : d))
      persist(docks, get().active)
      set({ docks })
    },
    addDockWith: (name, groups) => {
      const id = get().addDock(name)
      commit(groups)
      return id
    },
    removeDock: (id) => {
      if (get().docks.length < 2) return
      const docks = get().docks.filter((d) => d.id !== id)
      const active = get().active === id ? docks[0].id : get().active
      persist(docks, active)
      set({ docks, active, groups: docks.find((d) => d.id === active)!.groups })
    },
    add: (entity, group) => {
      let groups = get().groups.map((g) => ({ ...g, items: g.items.filter((i) => i !== entity) }))
      let target = group ? groups.find((g) => g.id === group.toLowerCase() || g.title.toLowerCase() === group.toLowerCase()) : groups[groups.length - 1]
      if (!target) {
        target = { id: groupId(group ?? 'more', groups), title: (group ?? 'more').toLowerCase(), items: [] }
        groups = [...groups, target]
      }
      const id = target.id
      commit(groups.map((g) => (g.id === id ? { ...g, items: [...g.items, entity] } : g)))
      return target.title
    },
    remove: (entity) => {
      const had = get().groups.some((g) => g.items.includes(entity))
      if (had) commit(get().groups.map((g) => ({ ...g, items: g.items.filter((i) => i !== entity) })))
      return had
    },
    move: (entity, group) => get().add(entity, group),
    nudge: (entity, dir) =>
      commit(
        get().groups.map((g) => {
          const i = g.items.indexOf(entity)
          const j = i + dir
          if (i < 0 || j < 0 || j >= g.items.length) return g
          const items = [...g.items]
          ;[items[i], items[j]] = [items[j], items[i]]
          return { ...g, items }
        }),
      ),
    newGroup: (title) => {
      const existing = findGroup(title)
      if (existing) return existing.title
      const g = { id: groupId(title, get().groups), title: title.toLowerCase(), items: [] }
      commit([...get().groups, g])
      return g.title
    },
    renameGroup: (id, title) => commit(get().groups.map((g) => (g.id === id ? { ...g, title: title.toLowerCase() } : g))),
    setReading: (id, reading) => commit(get().groups.map((g) => (g.id === id ? { ...g, reading } : g))),
    removeGroup: (id) => commit(get().groups.filter((g) => g.id !== id)),
    moveGroup: (id, dir) => {
      const gs = [...get().groups]
      const i = gs.findIndex((g) => g.id === id)
      const j = i + dir
      if (i < 0 || j < 0 || j >= gs.length) return
      ;[gs[i], gs[j]] = [gs[j], gs[i]]
      commit(gs)
    },
    reset: () => commit(defaultLayout()),
    place: (entity, group, index) => {
      const groups = get().groups
      const from = groups.find((g) => g.items.includes(entity))
      const fromIndex = from ? from.items.indexOf(entity) : -1
      // Dropping below itself in the same group: account for the gap it leaves.
      const at = from?.id === group && fromIndex < index ? index - 1 : index
      commit(
        groups
          .map((g) => ({ ...g, items: g.items.filter((i) => i !== entity) }))
          .map((g) => (g.id === group ? { ...g, items: [...g.items.slice(0, at), entity, ...g.items.slice(at)] } : g)),
      )
    },
    placeGroup: (id, index) => {
      const gs = get().groups
      const from = gs.findIndex((g) => g.id === id)
      if (from < 0) return
      const g = gs[from]
      const rest = gs.filter((x) => x.id !== id)
      const at = from < index ? index - 1 : index
      commit([...rest.slice(0, at), g, ...rest.slice(at)])
    },
    editing: false,
    setEditing: (editing) => set({ editing }),
    editDock: (id, fn) => {
      const target = id ?? get().active
      const d = get().docks.find((x) => x.id === target)
      if (!d) return
      const groups = fn(d.groups)
      const docks = get().docks.map((x) => (x.id === target ? { ...x, groups } : x))
      persist(docks, get().active)
      set(target === get().active ? { docks, groups } : { docks })
    },
    restoreDocks: (docks) => {
      if (!docks.length) return
      const active = docks.some((d) => d.id === get().active) ? get().active : docks[0].id
      persist(docks, active)
      set({ docks, active, groups: docks.find((d) => d.id === active)!.groups })
    },
  }
})

export const findTopGroup = (name: string) => {
  const n = name.toLowerCase()
  return useTopLayout.getState().groups.find((g) => g.id === n || g.title.toLowerCase() === n)
}

/** Domains that can be switched in principle (so an unapproved one shows a lock, not a value). */
const CONTROLLABLE = ['light', 'switch', 'fan', 'input_boolean', 'scene', 'cover', 'lock', 'climate', 'media_player', 'script', 'select', 'input_select']

/** Can this app control it? (the service allowlist decides) */
export function approved(entity: string) {
  return isAllowed(entity)
}
export const controllable = (entity: string) => CONTROLLABLE.includes(entity.split('.')[0])

const KIND_OF: Record<string, Target['kind']> = { light: 'light', switch: 'switch', fan: 'fan', input_boolean: 'toggle', scene: 'scene' }

/** A terminal target for any entity: the configured one, or a look-only stand-in named by its entity ID. */
export function targetFor(entity: string, e?: HassEntity): Target {
  return (
    targets.find((t) => t.entity === entity) ?? {
      path: entity,
      // Devices from anyone's HA: the kind follows the domain, so allowed ones get real controls.
      kind: KIND_OF[entity.split('.')[0]] ?? 'sensor',
      entity,
      label: (e?.attributes.friendly_name as string | undefined) ?? entity,
      aliases: [],
    }
  )
}

/** Resolve what the user typed (an entity ID or a terminal path) to an entity ID that exists. */
export function resolveEntity(word: string, entities: HassEntities): string | null {
  if (entities[word]) return word
  const t = targets.find((x) => x.path === word || x.aliases.includes(word.toLowerCase()))
  return t?.entity ?? null
}

// ---------------------------------------------------------------- values

const BINARY_WORDS: Record<string, [string, string]> = {
  door: ["open", "closed"],
  window: ["open", "closed"],
  opening: ["open", "closed"],
  garage_door: ["open", "closed"],
  motion: ["motion", "clear"],
  occupancy: ["detected", "clear"],
  presence: ["home", "away"],
  connectivity: ["online", "offline"],
  battery: ["low", "ok"],
  problem: ["problem", "ok"],
  running: ["running", "stopped"],
};

/** A state as a short readable value with a tone class (binary words by device_class, relative times, units). */
export function formatValue(e?: HassEntity): { text: string; tone: string } {
  if (isUnavailable(e)) return { text: "n/a", tone: T.dim };
  const s = e!.state;
  const domain = e!.entity_id.split(".")[0];
  const dc = e!.attributes.device_class as string | undefined;
  if (domain === "media_player") {
    const title = String(e!.attributes.media_title ?? "");
    return { text: s === "playing" ? (title ? `▸ ${title}` : "playing") : s === "paused" ? (title ? `‖ ${title}` : "paused") : s, tone: s === "playing" ? T.green : s === "off" ? T.dim : T.text };
  }
  if (domain === "update") return s === "on" ? { text: "update available", tone: T.amber } : { text: "up to date", tone: T.dim };
  if (domain === "binary_sensor") {
    const [on, off] = BINARY_WORDS[dc ?? ""] ?? ["on", "off"];
    return { text: s === "on" ? on : off, tone: s === "on" ? T.amber : T.dim };
  }
  if (dc === "timestamp" || /^\d{4}-\d\d-\d\dT/.test(s)) {
    const ms = new Date(s).getTime() - Date.now();
    if (Number.isFinite(ms)) {
      const m = Math.round(Math.abs(ms) / 60000);
      const span =
        m < 60
          ? `${m}m`
          : m < 2880
            ? `${Math.round(m / 60)}h`
            : `${Math.round(m / 1440)}d`;
      return { text: ms >= 0 ? `in ${span}` : `${span} ago`, tone: T.text };
    }
  }
  const unit = (e!.attributes.unit_of_measurement as string | undefined) ?? "";
  const n = Number(s);
  if (s !== "" && Number.isFinite(n))
    return {
      text: `${tidy(s)}${unit && !unit.startsWith("°") && unit !== "%" ? " " : ""}${unit}`,
      tone: T.text,
    };
  if (s === "on" || s === "off")
    return { text: s, tone: s === "on" ? T.green : T.dim };
  return { text: s, tone: "text-[var(--t-text2)]" };
}


/**
 * Search entities: every word must appear in the entity ID or name. Fuzzy matching is only the
 * fallback for typos when nothing matches exactly (otherwise "waze" pulls in "firmware").
 */
export function searchEntities(all: HassEntity[], query: string, fuzzy: (q: string) => HassEntity[]) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  // Matches the ID, the name and the type ("toggle", "temperature", "binary sensor"…).
  const hay = (e: HassEntity) => `${e.entity_id} ${String(e.attributes.friendly_name ?? '')} ${entityKind(e).label}`.toLowerCase()
  const exact = all.filter((e) => words.every((w) => hay(e).includes(w)))
  return exact.length ? exact : fuzzy(query)
}

// ---------------------------------------------------------------- entity types

const KIND: Record<string, string> = {
  light: 'Light',
  switch: 'Switch',
  fan: 'Fan',
  input_boolean: 'Toggle helper',
  input_number: 'Number helper',
  input_select: 'Dropdown helper',
  input_text: 'Text helper',
  input_datetime: 'Date/time helper',
  input_button: 'Button helper',
  sensor: 'Sensor',
  binary_sensor: 'Binary sensor',
  scene: 'Scene',
  script: 'Script',
  automation: 'Automation',
  update: 'Update',
  button: 'Button',
  camera: 'Camera',
  media_player: 'Media player',
  weather: 'Weather',
  calendar: 'Calendar',
  device_tracker: 'Device tracker',
  person: 'Person',
  zone: 'Zone',
  timer: 'Timer',
  number: 'Number',
  select: 'Select',
  climate: 'Climate',
  cover: 'Cover',
  lock: 'Lock',
  remote: 'Remote',
  event: 'Event',
  sun: 'Sun',
  todo: 'To-do list',
  schedule: 'Schedule',
  group: 'Group',
}

/** What an entity is, for a subtitle: "Sensor · temperature", "Toggle helper", "Binary sensor · door". */
export function entityKind(e: HassEntity) {
  const domain = e.entity_id.split('.')[0]
  const type = KIND[domain] ?? domain.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())
  const dc = e.attributes.device_class as string | undefined
  return { domain, type, detail: dc ? dc.replace(/_/g, ' ') : undefined, label: dc ? `${type} · ${dc.replace(/_/g, ' ')}` : type }
}

// ---------------------------------------------------------------- how each dock item looks

/** Line = name and value on a row (bars for lights). Button = a chip you press; on/off things fill in when on. */
export type DockStyle = 'auto' | 'line' | 'button' | 'value'
const STYLE_KEY = 'ha-terminal-dock-styles'
const loadStyles = (): Record<string, DockStyle> => {
  try {
    const v = JSON.parse(localStorage.getItem(STYLE_KEY) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
const LABEL_KEY = 'ha-terminal-dock-labels'
const loadLabels = (): Record<string, string> => {
  try {
    const v = JSON.parse(localStorage.getItem(LABEL_KEY) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

/** How each dock item looks (line/slider or button) and what it's called in the dock (your own name). */
export const useDockStyles = create<{ styles: Record<string, DockStyle>; labels: Record<string, string>; set: (entity: string, style: DockStyle) => void; setLabel: (entity: string, label: string) => void }>((set, get) => ({
  styles: loadStyles(),
  labels: loadLabels(),
  setLabel: (entity, label) => {
    const labels = { ...get().labels }
    if (label.trim()) labels[entity] = label.trim()
    else delete labels[entity]
    try {
      localStorage.setItem(LABEL_KEY, JSON.stringify(labels))
    } catch {
      /* per-viewer preference only */
    }
    set({ labels })
  },
  set: (entity, style) => {
    const styles = { ...get().styles }
    if (style === 'auto') delete styles[entity]
    else styles[entity] = style
    try {
      localStorage.setItem(STYLE_KEY, JSON.stringify(styles))
    } catch {
      /* per-viewer preference only */
    }
    set({ styles })
  },
}))

/** Things you press rather than read: scenes, scripts, buttons. */
export const stateless = (entity: string) => /^(scene|script|button|input_button)\./.test(entity)

/** What "auto" means: scenes, scripts and buttons are buttons; everything else is a line. */
export const styleFor = (entity: string, styles: Record<string, DockStyle>): 'line' | 'button' => {
  const s = styles[entity] ?? 'auto'
  return s === 'auto' ? (stateless(entity) ? 'button' : 'line') : s === 'value' ? 'line' : s
}

/** The name an entities card uses when you haven't given one: Home Assistant's own name, shortened
 *  ("Kettle Switch" → "kettle-switch"). Never from this project's config (user 2026-11-18: nothing hard-coded);
 *  names that used to come from it were saved as your own once, by keepConfigNames(). */
export function defaultDockName(entity: string, e?: HassEntity) {
  // HA often repeats the device in the entity's name ("Acme IR Fan Acme Fan"): keep each word once.
  const words = String(e?.attributes.friendly_name ?? entity).split(/\s+/)
  const once = words.filter((w, i) => words.findIndex((x) => x.toLowerCase() === w.toLowerCase()) === i).join(' ')
  return slug(once) || entity
}

/** The plain name for the "line" style: a slider for dimmable lights, a row (name and value) for everything else. */
export function lineName(entity: string, e?: HassEntity) {
  const modes = (e?.attributes.supported_color_modes as string[] | undefined) ?? []
  return entity.startsWith('light.') && modes.some((m) => m !== 'onoff') ? 'slider' : 'row'
}

// ---------------------------------------------------------------- extras: buttons beside an item

/** A button shown next to a dock item, like [spd] [swg] on the fan: any button / input_button entity. */
export type Extra = { entity: string; label: string }
const EXTRAS_KEY = 'ha-terminal-dock-extras'
const loadExtras = (): Record<string, Extra[]> => {
  try {
    const v = JSON.parse(localStorage.getItem(EXTRAS_KEY) ?? 'null')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

/** Nothing sits beside an item until you add it (user 2026-11-18: nothing hard-coded). The fan's IR buttons that
 *  used to come from this project's config were saved as your own once, by keepConfigNames(). */
export function defaultExtras(entity: string): Extra[] {
  void entity
  return []
}

const NOCOLOUR_KEY = 'ha-terminal-dock-nocolour'
const loadNoColour = (): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem(NOCOLOUR_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

const SEPS_KEY = 'ha-terminal-dock-extra-seps'
const loadSeps = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(SEPS_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

/** Separators you can put between the things beside an item (none is a plain gap). */
export const EXTRA_SEPS = ['', '·', '|', '/']

export const useDockExtras = create<{ extras: Record<string, Extra[]>; set: (entity: string, list: Extra[]) => void; noColour: Record<string, boolean>; setNoColour: (entity: string, off: boolean) => void; seps: Record<string, string>; setSep: (entity: string, sep: string) => void }>((set, get) => ({
  extras: loadExtras(),
  noColour: loadNoColour(),
  seps: loadSeps(),
  setSep: (entity, sep) => {
    const seps = { ...get().seps, [entity]: sep }
    if (!sep) delete seps[entity]
    try {
      localStorage.setItem(SEPS_KEY, JSON.stringify(seps))
    } catch {
      /* per-viewer preference only */
    }
    set({ seps })
  },
  setNoColour: (entity, off) => {
    const noColour = { ...get().noColour, [entity]: off }
    if (!off) delete noColour[entity]
    try {
      localStorage.setItem(NOCOLOUR_KEY, JSON.stringify(noColour))
    } catch {
      /* per-viewer preference only */
    }
    set({ noColour })
  },
  set: (entity, list) => {
    const extras = { ...get().extras, [entity]: list }
    try {
      localStorage.setItem(EXTRAS_KEY, JSON.stringify(extras))
    } catch {
      /* per-viewer preference only */
    }
    set({ extras })
  },
}))

/** A short label for something beside an item: drop the device's own name, keep the last words. */
export function shortLabel(buttonName: string, deviceName = '') {
  // Drop leading words it shares with the device (Bedroom Restart on Bedroom Light → restart), keep the last two,
  // and stay short without cutting a word in half.
  const dev = new Set(deviceName.toLowerCase().split(/\s+/).filter(Boolean))
  // Bracketed bits ("Airport (North) Temp") are detail, not the name.
  let words = buttonName.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').trim().split(/\s+/).filter(Boolean)
  while (words.length > 1 && dev.has(words[0].toLowerCase())) words = words.slice(1)
  words = words.slice(-2)
  while (words.length > 1 && words.join(' ').length > 12) words = words.slice(1)
  return (words.join(' ') || buttonName).toLowerCase()
}

// ---------------------------------------------------------------- "shows as": from what the entity really supports

/** HA media_player supported_features bits (from the HA developer docs). */
export const MEDIA = { PAUSE: 1, SEEK: 2, VOLUME_SET: 4, VOLUME_MUTE: 8, PREVIOUS_TRACK: 16, NEXT_TRACK: 32, TURN_ON: 128, TURN_OFF: 256, SELECT_SOURCE: 2048, PLAY: 16384, SHUFFLE_SET: 32768, REPEAT_SET: 262144 } as const
export const supports = (e: HassEntity | undefined, bit: number) => ((Number(e?.attributes.supported_features) || 0) & bit) !== 0

/** Can this light dim? (any colour mode other than on/off). */
const dims = (e?: HassEntity) => ((e?.attributes.supported_color_modes as string[] | undefined) ?? []).some((m) => m !== 'onoff')

/** value: a read-only state row, for things that could also be controlled (a select you'd rather only see). */
export type ShowOption = { value: 'line' | 'button' | 'value'; label: string; about: string }

/**
 * The ways an item can show, worked out from what Home Assistant says it supports (domain, colour modes,
 * supported_features), so it fits anyone's entities. One option = no choice to make.
 */
export function showOptions(entity: string, e: HassEntity | undefined, allowed: boolean): ShowOption[] {
  const domain = entity.split('.')[0]
  const state: ShowOption = { value: 'line', label: 'State', about: 'its current state, read-only' }
  if (/^(scene|script|button|input_button)$/.test(domain)) return allowed ? [{ value: 'button', label: 'Button', about: 'press to run it' }] : [state]
  // Selects (and dropdown helpers): a dropdown of their options, once you've allowed them in Permissions.
  if (allowed && /^(select|input_select)$/.test(domain)) return [{ value: 'line', label: 'Dropdown', about: 'pick one of its options right on the card' }, { ...state, value: 'value' }]
  if (!allowed || !/^(light|switch|fan|input_boolean|media_player)$/.test(domain)) return [state]
  const chip: ShowOption = { value: 'button', label: 'Button', about: 'a compact button that lights up while on' }
  if (domain === 'light' && dims(e)) return [{ value: 'line', label: 'Brightness slider', about: 'drag to dim, click the name to switch' }, chip]
  if (domain === 'media_player') return [{ value: 'line', label: 'Media controls', about: 'what’s playing, with the controls this player supports' }, chip]
  return [{ value: 'line', label: 'Toggle', about: 'name and on / off' }, chip]
}

/** The way an item actually shows: your choice if it's one of its options, else its first (most natural) one. */
export function resolveShow(entity: string, e: HassEntity | undefined, allowed: boolean, styles: Record<string, DockStyle>): ShowOption {
  const opts = showOptions(entity, e, allowed)
  const mine = styles[entity]
  return opts.find((o) => mine && mine !== 'auto' && o.value === mine) ?? opts[0]
}

/** Put another entity in an item's place in a group list (keeping a custom name on the card). No-op if it's already there. */
export function swapItem(gs: TopGroup[], from: string, to: string): TopGroup[] {
  if (from === to || gs.some((g) => g.items.includes(to))) return gs
  const label = useDockStyles.getState().labels[from]
  if (label) useDockStyles.getState().setLabel(to, label)
  return gs.map((g) => ({ ...g, items: g.items.map((i) => (i === from ? to : i)) }))
}

/** What a thing beside an item does: press (buttons, scenes, scripts), toggle (allowed lights, switches, fans), or show its value. */
export function extraKind(entity: string): 'press' | 'toggle' | 'value' {
  const domain = entity.split('.')[0]
  if (['button', 'input_button', 'scene', 'script'].includes(domain)) return 'press'
  if (['light', 'switch', 'fan', 'input_boolean', 'humidifier', 'siren'].includes(domain) && approved(entity)) return 'toggle'
  return 'value'
}

/**
 * Once (user 2026-11-18): names and buttons on entities cards used to default to this project's config (registry
 * targets: "ceiling", "kettle", the fan's [spd] [swg]). Defaults now come from Home Assistant only, so whatever an
 * item showed from the config is saved as your own name / buttons, and nothing on your cards changes.
 */
export function keepConfigNames(configTargets: { entity: string; path: string; buttons?: { entity: string; name: string }[] }[]) {
  const FLAG = 'ha-terminal-config-names-kept'
  try {
    if (localStorage.getItem(FLAG)) return
    localStorage.setItem(FLAG, '1')
  } catch {
    return
  }
  const lay = useTopLayout.getState()
  const items = new Set([...lay.groups, ...lay.docks.flatMap((d) => d.groups)].flatMap((g) => g.items))
  const st = useDockStyles.getState()
  const ex = useDockExtras.getState()
  for (const id of items) {
    const t = configTargets.find((x) => x.entity === id)
    if (!t) continue
    if (!st.labels[id]) st.setLabel(id, t.path.split('/').pop() ?? t.path)
    if (!ex.extras[id] && t.buttons?.length) ex.set(id, t.buttons.map((b) => ({ entity: b.entity, label: b.name === 'speed' ? 'spd' : b.name === 'swing' ? 'swg' : b.name })))
  }
}

// At start-up, before Home Assistant names can swap in (targets is still the config here).
keepConfigNames(targets)

// ---------------------------------------------------------------- choices: how a select shows on an entities card

/** A select's look on an entities card (user 2026-11-19): a menu (default), ‹ arrows ›, or all its choices as
 *  buttons; your own short names for its choices; and choices you never use, left out. */
export type ChoiceOpts = { style?: 'arrows' | 'buttons'; names?: Record<string, string>; hide?: string[] }
const CHOICES_KEY = 'ha-terminal-dock-choices'
const loadChoices = (): Record<string, ChoiceOpts> => {
  try {
    const v = JSON.parse(localStorage.getItem(CHOICES_KEY) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
export const useDockChoices = create<{ choices: Record<string, ChoiceOpts>; set: (entity: string, patch: Partial<ChoiceOpts>) => void }>((set, get) => ({
  choices: loadChoices(),
  set: (entity, patch) => {
    const next: ChoiceOpts = { ...(get().choices[entity] ?? {}), ...patch }
    for (const k of Object.keys(next) as (keyof ChoiceOpts)[]) if (next[k] === undefined) delete next[k]
    const choices = { ...get().choices, [entity]: next }
    if (!Object.keys(next).length) delete choices[entity]
    try {
      localStorage.setItem(CHOICES_KEY, JSON.stringify(choices))
    } catch {
      /* per-viewer preference only */
    }
    set({ choices })
  },
}))

/** A choice's automatic short name: without the bracketed detail ("Headphones (SteelSeries Arctis 7)" →
 *  "Headphones"). If several would look the same ("Speakers (…)" three times), the bracketed part is what tells
 *  them apart, so that's used instead ("Steam Streaming Speakers", "Realtek(R) Audio"); else the whole name. */
export function shortChoice(option: string, all: string[]) {
  // The whole bracketed ending, even with brackets inside it ("Speakers (Realtek(R) Audio)" → "Speakers").
  const cut = (o: string) => o.replace(/\s*[([].*[)\]]\s*$/, '').trim() || o
  const inner = (o: string) => o.match(/[([](.*)[)\]]\s*$/)?.[1]?.trim() ?? ''
  const short = cut(option)
  if (all.filter((o) => cut(o) === short).length === 1) return short
  const own = inner(option)
  return own && all.filter((o) => inner(o) === own).length === 1 ? own : option
}

/** What a choice is called on the card: your name for it, else its automatic short name. */
export const choiceLabel = (option: string, all: string[], opts?: ChoiceOpts) => opts?.names?.[option]?.trim() || shortChoice(option, all)
