// Build a dock from anyone's Home Assistant: one group per area (from the area, device and entity
// registries; read-only websocket calls), with the useful things in it. Nothing in HA changes.
import type { Connection } from 'home-assistant-js-websocket'
import type { TopGroup } from './topLayout'
import { slug } from './registry'

type Area = { area_id: string; name: string }
type Device = { id: string; area_id: string | null }
type Ent = { entity_id: string; area_id: string | null; device_id: string | null; disabled_by: string | null; hidden_by: string | null; entity_category: string | null }

/** What goes in a room group: things you control, and the sensors people actually look at. */
const CONTROL = ['light', 'switch', 'fan', 'input_boolean', 'cover', 'climate', 'lock']
const SENSOR_CLASSES = ['temperature', 'humidity']
const BINARY_CLASSES = ['door', 'window', 'garage_door', 'motion', 'occupancy', 'opening']

export async function discoverDock(conn: Connection, states: Record<string, { attributes: Record<string, unknown> }>): Promise<{ groups: TopGroup[]; count: number }> {
  const [areas, devices, ents] = await Promise.all([
    conn.sendMessagePromise<Area[]>({ type: 'config/area_registry/list' }),
    conn.sendMessagePromise<Device[]>({ type: 'config/device_registry/list' }),
    conn.sendMessagePromise<Ent[]>({ type: 'config/entity_registry/list' }),
  ])
  const deviceArea = new Map(devices.map((d) => [d.id, d.area_id]))
  const byArea = new Map<string, string[]>()
  const scenes: string[] = []
  for (const e of ents) {
    if (e.disabled_by || e.hidden_by || e.entity_category || !states[e.entity_id]) continue
    const domain = e.entity_id.split('.')[0]
    const dc = states[e.entity_id].attributes.device_class as string | undefined
    const useful = CONTROL.includes(domain) || (domain === 'sensor' && SENSOR_CLASSES.includes(dc ?? '')) || (domain === 'binary_sensor' && BINARY_CLASSES.includes(dc ?? ''))
    if (domain === 'scene') {
      scenes.push(e.entity_id)
      continue
    }
    if (!useful) continue
    const area = e.area_id ?? (e.device_id ? deviceArea.get(e.device_id) : null)
    if (!area) continue
    byArea.set(area, [...(byArea.get(area) ?? []), e.entity_id])
  }
  // Controls first (lights, switches…), then sensors, inside each room.
  const rank = (id: string) => (CONTROL.includes(id.split('.')[0]) ? 0 : 1)
  const groups: TopGroup[] = areas
    .filter((a) => byArea.get(a.area_id)?.length)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((a) => ({ id: slug(a.name) || a.area_id, title: a.name.toLowerCase(), items: byArea.get(a.area_id)!.sort((x, y) => rank(x) - rank(y) || x.localeCompare(y)) }))
  if (scenes.length) groups.push({ id: 'scenes', title: 'scenes', items: scenes.slice(0, 16) })
  return { groups, count: groups.reduce((n, g) => n + g.items.length, 0) }
}
