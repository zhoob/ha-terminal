// Room and device names from anyone's Home Assistant: one room per HA area, things named by their own
// friendly names with the area dropped ("Living Room Ceiling" in Living Room → living-room/ceiling).
// Read-only registry calls; nothing in HA changes. Falls back to no rooms if the registries can't be read.
import type { Connection, HassEntities, HassEntity } from 'home-assistant-js-websocket'
import type { Room, Target, TargetKind } from './registry'
import { slug } from './registry'

type Area = { area_id: string; name: string }
type Device = { id: string; area_id: string | null }
type Ent = { entity_id: string; area_id: string | null; device_id: string | null; disabled_by: string | null; hidden_by: string | null; entity_category: string | null }

export type Registries = { areas: Area[]; devices: Device[]; ents: Ent[] }

export async function readRegistries(conn: Connection): Promise<Registries> {
  const [areas, devices, ents] = await Promise.all([
    conn.sendMessagePromise<Area[]>({ type: 'config/area_registry/list' }),
    conn.sendMessagePromise<Device[]>({ type: 'config/device_registry/list' }),
    conn.sendMessagePromise<Ent[]>({ type: 'config/entity_registry/list' }),
  ])
  return { areas, devices, ents }
}

const KIND: Record<string, TargetKind> = { light: 'light', switch: 'switch', input_boolean: 'toggle', fan: 'fan', scene: 'scene', script: 'scene' }
const SENSOR_CLASSES: Record<string, string> = { temperature: 'temp', humidity: 'humidity', carbon_dioxide: 'co2', power: 'power' }
const BINARY_CLASSES: Record<string, string> = { door: 'door', window: 'window', garage_door: 'garage', opening: 'opening', motion: 'motion', occupancy: 'occupancy' }

const GENERIC: Record<string, string[]> = { switch: ['switch', 'plug'], scene: ['scene'], script: ['script'], input_boolean: ['toggle'] }

/**
 * A short, typeable name from HA's friendly name: the area dropped ("Living Room Ceiling" → "ceiling"),
 * words said twice dropped ("Acme IR Fan Acme Fan" → "acme ir fan"), a trailing "switch" /
 * "scene" dropped ("Kettle Switch" → "kettle"), and an owner's name dropped ("Acme IR Fan Fan Off"
 * with owner "Acme IR Fan" → "fan off").
 */
function shortName(e: HassEntity, area?: string, owner?: string) {
  let words = String(e.attributes.friendly_name ?? e.entity_id.split('.')[1]).trim().split(/\s+/)
  const drop = (prefix?: string) => {
    const pw = prefix?.toLowerCase().split(/\s+/) ?? []
    if (pw.length && words.length > pw.length && pw.every((w, i) => words[i].toLowerCase() === w)) words = words.slice(pw.length)
  }
  drop(area)
  drop(owner)
  const seen = new Set<string>()
  words = words.filter((w) => {
    const k = w.toLowerCase().replace(/[()]/g, '')
    if (seen.has(k) && !/^\d+$/.test(k)) return false
    seen.add(k)
    return true
  })
  const generic = GENERIC[e.entity_id.split('.')[0]] ?? []
  if (words.length > 1 && generic.includes(words[words.length - 1].toLowerCase())) words = words.slice(0, -1)
  return words.join(' ')
}

/** Rooms and targets from HA areas. Without registries (non-admin token), every entity is room-less. */
export function fromAreas(states: HassEntities, reg: Registries | null): { rooms: Room[]; targets: Target[] } {
  const deviceArea = new Map((reg?.devices ?? []).map((d) => [d.id, d.area_id]))
  const areaOf = new Map<string, string>()
  const skip = new Set<string>()
  const deviceOf = new Map<string, string>()
  for (const e of reg?.ents ?? []) {
    if (e.disabled_by || e.hidden_by || e.entity_category) skip.add(e.entity_id)
    const a = e.area_id ?? (e.device_id ? deviceArea.get(e.device_id) : null)
    if (a) areaOf.set(e.entity_id, a)
    if (e.device_id) deviceOf.set(e.entity_id, e.device_id)
  }
  const areaName = new Map((reg?.areas ?? []).map((a) => [a.area_id, a.name]))
  const roomSlug = new Map((reg?.areas ?? []).map((a) => [a.area_id, slug(a.name) || a.area_id]))
  const used = new Set<string>()
  const unique = (p: string) => {
    let q = p
    for (let i = 2; used.has(q); i++) q = `${p}-${i}`
    used.add(q)
    return q
  }

  const targets: Target[] = []
  const ids = Object.keys(states).sort()
  for (const id of ids) {
    if (skip.has(id)) continue
    const e = states[id]
    const domain = id.split('.')[0]
    const dc = String(e.attributes.device_class ?? '')
    const a = areaOf.get(id)
    const room = a ? roomSlug.get(a) : undefined
    const area = a ? areaName.get(a) : undefined
    const name = shortName(e, area)
    const base = slug(name) || slug(id.split('.')[1])
    const aliases = [base, name.toLowerCase(), String(e.attributes.friendly_name ?? '').toLowerCase(), id].filter(Boolean)
    let kind = KIND[domain]
    // Light groups act like one light but are listed as a group.
    if (kind === 'light' && Array.isArray(e.attributes.entity_id)) kind = 'group'
    if (kind) {
      // Lights live inside their room (living-room/ceiling); devices and scenes are addressed by name.
      const path = unique(room && (kind === 'light' || kind === 'group') ? `${room}/${base}` : base)
      const t: Target = { path, kind, entity: id, label: area && kind !== 'scene' ? `${area} ${name}` : name, room, aliases }
      if (kind === 'fan') {
        // Buttons on the same device (IR remotes: speed, swing…).
        const dev = deviceOf.get(id)
        const buttons = dev ? ids.filter((x) => (x.startsWith('button.') || x.startsWith('input_button.')) && deviceOf.get(x) === dev) : []
        if (buttons.length) t.buttons = buttons.map((b) => ({ name: slug(shortName(states[b], area, name)), entity: b, label: shortName(states[b], area, name) }))
      }
      targets.push(t)
      continue
    }
    // Sensors worth naming: temperature, humidity, CO2, power; doors, windows, motion.
    const word = domain === 'sensor' ? SENSOR_CLASSES[dc] : domain === 'binary_sensor' ? BINARY_CLASSES[dc] : undefined
    if (!word || e.state === 'unavailable') continue
    const path = unique(room ? `${room}-${word}` : base)
    targets.push({ path, kind: 'sensor', entity: id, label: area ? `${area} ${name}` : name, room, aliases: [...aliases, path] })
  }
  const rooms: Room[] = (reg?.areas ?? [])
    .filter((a) => targets.some((t) => t.room === roomSlug.get(a.area_id)))
    .sort((x, y) => x.name.localeCompare(y.name))
    .map((a) => ({ slug: roomSlug.get(a.area_id)!, title: a.name }))
  return { rooms, targets }
}
