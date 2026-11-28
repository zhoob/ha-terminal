// Which entities the status bar, prompt and commands use for "weather", "door", "temperature", "humidity", the
// camera and the internet speed.
// Each is your choice (Settings → Status bar or Command line), else picked automatically from what's in
// your Home Assistant (this project's config only seeds the automatic pick if those entities exist), so
// it works with anyone's entities. Saved in this browser.
import type { HassEntities, HassEntity } from 'home-assistant-js-websocket'
import { create } from 'zustand'
import { dashboard } from '@/config/dashboard.config'
import { telemetry } from '@/config/telemetry.config'
import { useHaSelect } from '@/ha/store'
import { onYourCards } from './alerts'

export type SourceKey = 'weather' | 'door' | 'temperature' | 'humidity' | 'camera' | 'download' | 'upload'

const domain = (e: HassEntity) => e.entity_id.split('.')[0]
const dc = (e: HassEntity) => String(e.attributes.device_class ?? '')
const name = (e: HassEntity) => String(e.attributes.friendly_name ?? e.entity_id).toLowerCase()
const live = (e: HassEntity) => e.state !== 'unavailable' && e.state !== 'unknown'
const OPENINGS = ['door', 'garage_door', 'opening', 'window']

const fan = dashboard.panels.find((p) => p.type === 'fan')
const configDoor = dashboard.badges.find((b) => b.type === 'binary')?.entity
const configCam = dashboard.panels.find((p) => p.type === 'security')
const configNet = telemetry.cells.find((c) => c.kind === 'network')
const speed = (e: HassEntity) => domain(e) === 'sensor' && (dc(e) === 'data_rate' || /bit\/s|bps/i.test(String(e.attributes.unit_of_measurement ?? '')))

/** What each one is, which entities can fill it, and how the automatic pick ranks them (higher first). */
export const SOURCES: Record<SourceKey, { label: string; about: string; fits: (e: HassEntity) => boolean; seed?: string; rank?: (e: HassEntity) => number }> = {
  weather: { label: 'Weather', about: 'temperature and conditions (a weather service)', fits: (e) => domain(e) === 'weather', seed: dashboard.weather },
  door: {
    label: 'Door',
    about: 'a door or window sensor: open / closed',
    fits: (e) => domain(e) === 'binary_sensor' && OPENINGS.includes(dc(e)),
    seed: configDoor,
    rank: (e) => (dc(e) === 'door' ? 2 : 0) + (/front|main|entry/.test(name(e)) ? 1 : 0),
  },
  temperature: {
    label: 'Indoor temperature',
    about: 'a temperature sensor inside',
    fits: (e) => domain(e) === 'sensor' && dc(e) === 'temperature',
    seed: fan?.type === 'fan' ? fan.temperature : undefined,
    rank: (e) => -(/cpu|processor|battery|outdoor|outside|weather|forecast|water|fridge|freezer/.test(name(e)) ? 1 : 0),
  },
  humidity: {
    label: 'Indoor humidity',
    about: 'a humidity sensor inside',
    fits: (e) => domain(e) === 'sensor' && dc(e) === 'humidity',
    seed: fan?.type === 'fan' ? fan.humidity : undefined,
    rank: (e) => -(/outdoor|outside|weather|forecast/.test(name(e)) ? 1 : 0),
  },
  camera: {
    label: 'Camera',
    about: 'the camera `cam` shows when you don’t name one',
    fits: (e) => domain(e) === 'camera',
    seed: configCam?.type === 'security' ? configCam.camera : undefined,
  },
  download: {
    label: 'Internet download',
    about: 'a download speed sensor, e.g. Speedtest',
    fits: (e) => speed(e) && !/upload|\bup\b|sent|tx/.test(name(e)),
    seed: configNet?.kind === 'network' ? configNet.down : undefined,
    rank: (e) => (/download|\bdown\b/.test(name(e)) ? 2 : 0) + (/speedtest|speed test/.test(name(e)) ? 1 : 0),
  },
  upload: {
    label: 'Internet upload',
    about: 'an upload speed sensor, e.g. Speedtest',
    fits: (e) => speed(e) && !/download|\bdown\b|received|rx/.test(name(e)),
    seed: configNet?.kind === 'network' ? configNet.up : undefined,
    rank: (e) => (/upload|\bup\b/.test(name(e)) ? 2 : 0) + (/speedtest|speed test/.test(name(e)) ? 1 : 0),
  },
}

/** '' = automatic; '-' = none. */
type Picks = Partial<Record<SourceKey, string>>
type State = { picks: Picks; doorName: string }
const KEY = 'ha-terminal-house-sources'
const DEFAULT: State = { picks: {}, doorName: 'door' }
const load = (): State => {
  try {
    return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULT
  }
}

export const useHouseSources = create<State & { pick: (k: SourceKey, id: string) => void; setDoorName: (n: string) => void }>((set, get) => {
  const commit = (s: State) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s))
    } catch {
      /* per-viewer preference only */
    }
    set(s)
  }
  return {
    ...load(),
    pick: (k, id) => commit({ picks: { ...get().picks, [k]: id }, doorName: get().doorName }),
    setDoorName: (doorName) => commit({ picks: get().picks, doorName: doorName.trim().toLowerCase() || 'door' }),
  }
})

/** The automatic choice: this project's seed if it exists, else the best-ranked live match. */
export function autoSource(k: SourceKey, entities: HassEntities): string | undefined {
  const s = SOURCES[k]
  if (s.seed && entities[s.seed]) return s.seed
  const pool = candidates(k, entities).filter(live)
  return pool[0]?.entity_id
}

/** Every entity that can fill this, best first. */
export function candidates(k: SourceKey, entities: HassEntities): HassEntity[] {
  const s = SOURCES[k]
  const mine = onYourCards()
  // Best first: its own ranking, then (for everything but the weather service) what's on your cards, and away from
  // weather-service readings (they carry a data attribution) and forecast-ish ones (max, min, feels like, later).
  const score = (e: HassEntity) =>
    (s.rank?.(e) ?? 0) +
    (mine.has(e.entity_id) ? 3 : 0) -
    (k !== 'weather' && e.attributes.attribution ? 2 : 0) -
    (k === 'temperature' || k === 'humidity' ? (/\b(max|min|feels|later|tomorrow|forecast|dew)\b/.test(name(e)) ? 2 : 0) : 0)
  return Object.values(entities)
    .filter(s.fits)
    .sort((a, b) => score(b) - score(a) || name(a).localeCompare(name(b)))
}

/** The entity id in use for this, or undefined (none chosen, or nothing suitable in HA). */
export function sourceId(k: SourceKey, entities: HassEntities, picks: Picks): string | undefined {
  const p = picks[k]
  if (p === '-') return undefined
  if (p && entities[p]) return p
  return autoSource(k, entities)
}

/** The entity in use for this, live. */
export function useSource(k: SourceKey): HassEntity | undefined {
  const picks = useHouseSources((s) => s.picks)
  // Re-renders only when that entity (or which one it is) changes, not on every update.
  return useHaSelect((entities) => {
    const id = sourceId(k, entities, picks)
    return id ? entities[id] : undefined
  })
}

/** How many lights are on (your counter, or the lights that count), live. Re-renders only when the number changes. */
export function useLightsOn(): number {
  // The rules decide what counts: follow them too.
  useLightRules((s) => s)
  return useHaSelect(lightsOn)
}

/**
 * Which lights "lights on" counts (user 2026-11-20: a motion sensor's Z-Wave "Basic" light was counted as a light).
 * Left out automatically, from Home Assistant's entity registry (read once when connected, needs an admin token):
 * hidden and disabled lights, config / diagnostic ones, and Z-Wave "Basic" lights (the Basic command class, which
 * Z-Wave JS shows as a light on sensors; it turns on with motion). Plus any light you leave out yourself
 * (Settings → Your home), saved in this browser and synced.
 */
type LightRule = {
  /** The registry has been read (or couldn't be): the start-up log waits for this. */
  loaded: boolean
  auto: Record<string, string>
  /** Lights you left out. */
  mine: string[]
  /** Light groups you chose to count (groups don't count unless picked: their lights already do). */
  groups: string[]
  /** Count from this entity instead (a counter, sensor or number already in Home Assistant), or null. */
  counter: string | null
  toggle: (id: string) => void
  toggleGroup: (id: string) => void
  setCounter: (id: string | null) => void
  setAuto: (auto: Record<string, string>) => void
}
const SKIP_KEY = 'ha-terminal-lights-skip'
const GROUPS_KEY = 'ha-terminal-lights-groups'
const COUNTER_KEY = 'ha-terminal-lights-counter'
const read = <T,>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem(k)
    return v === null ? d : (JSON.parse(v) as T)
  } catch {
    return d
  }
}
const write = (k: string, v: unknown) => {
  try {
    if (v === null) localStorage.removeItem(k)
    else localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* this browser only */
  }
}
const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
export const useLightRules = create<LightRule>((set, get) => ({
  loaded: false,
  auto: {},
  mine: read<string[]>(SKIP_KEY, []),
  groups: read<string[]>(GROUPS_KEY, []),
  counter: read<string | null>(COUNTER_KEY, null),
  toggle: (id) => {
    const mine = flip(get().mine, id)
    write(SKIP_KEY, mine)
    set({ mine })
  },
  toggleGroup: (id) => {
    const groups = flip(get().groups, id)
    write(GROUPS_KEY, groups)
    set({ groups })
  },
  setCounter: (counter) => {
    write(COUNTER_KEY, counter)
    set({ counter })
  },
  setAuto: (auto) => set({ auto, loaded: true }),
}))
/** A light group (it lists its member lights). */
export const isLightGroup = (e: HassEntity) => e.entity_id.startsWith('light.') && Array.isArray(e.attributes.entity_id)

type RegLight = { entity_id: string; platform: string; unique_id: string; hidden_by: string | null; disabled_by: string | null; entity_category: string | null }
/** Why the registry says a light shouldn't count, or null. */
export function autoSkipReason(r: RegLight): string | null {
  if (r.platform === 'zwave_js' && /-32-\d+-(current|target)Value$/.test(r.unique_id)) return 'Z-Wave “Basic” light (not a real light)'
  if (r.hidden_by) return 'hidden in Home Assistant'
  if (r.disabled_by) return 'disabled in Home Assistant'
  if (r.entity_category) return `a ${r.entity_category} entity`
  return null
}
/** Read the registry once when connected. Without an admin token nothing is skipped automatically. */
export async function loadLightRules(conn: { sendMessagePromise: <T>(m: { type: string }) => Promise<T> }) {
  try {
    const reg = await conn.sendMessagePromise<RegLight[]>({ type: 'config/entity_registry/list' })
    const auto: Record<string, string> = {}
    for (const r of reg) {
      if (!r.entity_id.startsWith('light.')) continue
      const why = autoSkipReason(r)
      if (why) auto[r.entity_id] = why
    }
    useLightRules.getState().setAuto(auto)
  } catch {
    /* no admin token: count every light */
    useLightRules.setState({ loaded: true })
  }
}
/**
 * Whether a light counts in "lights on": not skipped automatically and not left out by you. Light groups only
 * count when you pick them (user 2026-11-20: "any light entity but also any light group").
 */
export const countsAsLight = (e: HassEntity) => {
  if (!e.entity_id.startsWith('light.')) return false
  const r = useLightRules.getState()
  if (isLightGroup(e)) return r.groups.includes(e.entity_id)
  return !r.auto[e.entity_id] && !r.mine.includes(e.entity_id)
}
/**
 * Lights that are on. From your counter entity when you picked one and it has a number (user 2026-11-20: "in case
 * they have a preset one"), else counted from Home Assistant's lights (see countsAsLight).
 */
export const lightsOn = (entities: HassEntities) => {
  const c = useLightRules.getState().counter
  const v = c ? Number(entities[c]?.state) : NaN
  if (Number.isFinite(v)) return Math.round(v)
  return Object.values(entities).filter((e) => e.state === 'on' && countsAsLight(e)).length
}
/** Counters that look like a lights-on count: numeric sensors, counters and numbers with "light" in their id or name. */
export const lightCounters = (entities: HassEntities) =>
  Object.values(entities).filter((e) => /^(sensor|counter|input_number|number)\./.test(e.entity_id) && Number.isFinite(Number(e.state)) && /light/i.test(`${e.entity_id} ${e.attributes.friendly_name ?? ''}`))
