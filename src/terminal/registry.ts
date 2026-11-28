// Everything the terminal can address: rooms and named things ("living/ceiling", "fan", "kettle").
// Built from Home Assistant's areas (areaNames.ts) or from this project's dashboard.config.ts, as chosen in
// Settings → Command line (automatic: the config while most of its entities exist in the connected HA).
// `targets` and `rooms` are live bindings: importers always read the current set. `useRegistry`
// changes when they do, so components can re-render.
import Fuse from 'fuse.js'
import type { HassEntities } from 'home-assistant-js-websocket'
import { create } from 'zustand'
import { dashboard } from '@/config/dashboard.config'
import { telemetry } from '@/config/telemetry.config'
import type { FanPanel, RoomPanel, SecurityPanel } from '@/config/types'

export type TargetKind = 'light' | 'group' | 'scene' | 'toggle' | 'switch' | 'fan' | 'sensor'

/** Kinds that can be switched. Sensors are look-only (log / watch). */
export const ACTIONABLE: TargetKind[] = ['light', 'group', 'scene', 'toggle', 'switch', 'fan']

export type Target = {
  path: string
  kind: TargetKind
  entity: string
  label: string
  room?: string
  /** Extra words that match this target. */
  aliases: string[]
  /** Fan IR buttons. */
  buttons?: { name: string; entity: string; label: string }[]
}

/** panel: only for rooms from this project's config. */
export type Room = { slug: string; title: string; panel?: RoomPanel }

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const roomSlug = (p: RoomPanel) => slug(p.id.replace(/_room$/, ''))

const configRooms: Room[] = dashboard.panels
  .filter((p): p is RoomPanel => p.type === 'room')
  .map((p) => ({ slug: roomSlug(p), title: p.title, panel: p }))
export let rooms: Room[] = configRooms

const fanPanel = dashboard.panels.find((p): p is FanPanel => p.type === 'fan')
export const security = dashboard.panels.find((p): p is SecurityPanel => p.type === 'security')

function build(): Target[] {
  const out: Target[] = []
  for (const r of configRooms) {
    const p = r.panel!
    for (const l of [p.primary, ...(p.lights ?? [])]) {
      const name = slug(l.label ?? l.entity)
      out.push({
        path: `${r.slug}/${name}`,
        kind: 'light',
        entity: l.entity,
        label: `${r.title} ${l.label ?? ''}`.trim(),
        room: r.slug,
        aliases: [name, (l.label ?? '').toLowerCase(), `${r.title} ${l.label}`.toLowerCase(), l.entity],
      })
    }
    for (const s of p.scenes ?? []) {
      const name = slug(s.label ?? s.entity)
      out.push({
        path: s.kind === 'light' ? `${r.slug}/${name}` : name,
        kind: s.kind === 'scene' ? 'scene' : s.kind === 'toggle' ? 'toggle' : 'group',
        entity: s.entity,
        label: s.label ?? s.entity,
        room: r.slug,
        aliases: [name, (s.label ?? '').toLowerCase(), s.entity],
      })
    }
    for (const d of p.devices ?? []) {
      const name = slug(d.label ?? d.entity)
      out.push({
        path: name,
        kind: d.kind === 'switch' ? 'switch' : 'toggle',
        entity: d.entity,
        label: d.label ?? d.entity,
        room: r.slug,
        aliases: [name, (d.label ?? '').toLowerCase(), d.entity],
      })
    }
  }
  if (fanPanel) {
    out.push({
      path: 'fan',
      kind: 'fan',
      entity: fanPanel.fan.entity,
      label: fanPanel.fan.label ?? 'Fan',
      aliases: ['fan', 'tower-fan', (fanPanel.fan.label ?? '').toLowerCase(), fanPanel.fan.entity],
      buttons: (fanPanel.buttons ?? []).map((b) => ({ name: slug(b.label ?? b.entity), entity: b.entity, label: b.label ?? b.entity })),
    })
  }
  // Look-only sensors, named so you don't need entity IDs (log door, watch bedroom-temp).
  const sensor = (path: string, entity: string, label: string) => {
    if (!out.some((t) => t.entity === entity)) out.push({ path, kind: 'sensor', entity, label, aliases: [path, label.toLowerCase(), entity] })
  }
  for (const b of dashboard.badges) {
    if (b.type === 'binary') sensor(slug(b.label ?? 'door').replace('front-', ''), b.entity, b.label ?? b.entity)
    else if (b.type === 'sensor') sensor(`${slug(b.label ?? 'temp')}-temp`, b.entity, `${b.label} temperature`)
    else sensor(slug(b.label ?? b.entity), b.entity, b.label ?? b.entity)
  }
  for (const a of dashboard.alerts) sensor(slug(a.label ?? a.entity), a.entity, a.label ?? a.entity)
  if (fanPanel?.temperature) sensor('bedroom-temp', fanPanel.temperature, 'Bedroom temperature')
  if (fanPanel?.humidity) sensor('bedroom-humidity', fanPanel.humidity, 'Bedroom humidity')
  if (security?.motion) sensor('motion', security.motion.entity, 'Driveway motion')
  for (const st of security?.stats ?? []) sensor(slug(st.label ?? st.entity), st.entity, `Driveway ${(st.label ?? '').toLowerCase()}`)
  for (const c of telemetry.cells) {
    if (c.kind === 'network') {
      sensor('net-down', c.down, 'Network download')
      sensor('net-up', c.up, 'Network upload')
    } else if (c.kind === 'fuel') sensor('fuel', c.price, 'Cheapest fuel')
    else if (c.kind === 'percent') sensor(slug(c.label), c.entity, c.label)
  }
  return out
}

const configTargets = build()
export let targets: Target[] = configTargets

const makeFuse = (list: Target[]) =>
  new Fuse(list, {
    keys: [
      { name: 'path', weight: 2 },
      { name: 'aliases', weight: 1 },
    ],
    threshold: 0.38,
    ignoreLocation: true,
  })
let fuse = makeFuse(targets)

// ---------------------------------------------------------------- where names come from

export type NameSource = 'auto' | 'areas' | 'config'
const KEY = 'ha-terminal-names'
const loadSource = (): NameSource => {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'areas' || v === 'config' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

export const useRegistry = create<{ choice: NameSource; using: 'areas' | 'config'; version: number; refreshes: number; note: string | null; choose: (c: NameSource) => void; reread: () => void }>((set) => ({
  refreshes: 0,
  // Read the areas again (after changing them in Home Assistant).
  reread: () => set((s) => ({ refreshes: s.refreshes + 1 })),
  choice: loadSource(),
  using: 'config',
  version: 0,
  note: null,
  choose: (choice) => {
    try {
      localStorage.setItem(KEY, choice)
    } catch {
      /* per-viewer preference only */
    }
    set({ choice })
  },
}))

/** Share of this project's own config entities that exist in the connected HA (0–1). */
export function configCoverage(states: HassEntities) {
  if (!configTargets.length) return 0
  return configTargets.filter((t) => states[t.entity]).length / configTargets.length
}

/** Which set "auto" means for these states. */
export const autoSource = (states: HassEntities): 'areas' | 'config' => (configCoverage(states) >= 0.5 ? 'config' : 'areas')

/** Swap in a set of rooms and targets (from areas, or back to the config). */
export function setRegistry(next: { rooms: Room[]; targets: Target[] } | null, using: 'areas' | 'config', note: string | null = null) {
  rooms = next ? next.rooms : configRooms
  targets = next ? next.targets : configTargets
  fuse = makeFuse(targets)
  useRegistry.setState((s) => ({ using, note, version: s.version + 1 }))
}

/**
 * Resolve a name to targets. Exact path or alias wins; then the same name
 * inside the current room (cwd); then a fuzzy match.
 */
export function resolve(name: string, cwd: string | null, kinds?: TargetKind[]): Target[] {
  const n = name.toLowerCase().replace(/^\/+/, '')
  const pool = kinds ? targets.filter((t) => kinds.includes(t.kind)) : targets
  const exact = pool.filter((t) => t.path === n || t.aliases.includes(n))
  if (exact.length === 1) return exact
  if (cwd) {
    const local = pool.filter((t) => t.path === `${cwd}/${n}`)
    if (local.length) return local
    const inRoom = exact.filter((t) => t.room === cwd)
    if (inRoom.length === 1) return inRoom
  }
  if (exact.length) return exact
  return fuse
    .search(n)
    .map((r) => r.item)
    .filter((t) => !kinds || kinds.includes(t.kind))
    .slice(0, 5)
}

/** Paths for completion, shortest relative form first when inside a room. */
export function completions(cwd: string | null, kinds?: TargetKind[]): string[] {
  const pool = kinds ? targets.filter((t) => kinds.includes(t.kind)) : targets
  const rel = cwd ? pool.filter((t) => t.path.startsWith(`${cwd}/`)).map((t) => t.path.slice(cwd.length + 1)) : []
  return [...rel, ...pool.map((t) => t.path)]
}
