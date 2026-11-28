// Argument helpers for the `history` command (kept apart from History.tsx so fast refresh works).
import { daylog } from '@/config/daylog.config'
import type { HassEntities } from 'home-assistant-js-websocket'
import type { Lane, LaneGroup } from '@/config/daylog.config'

/** Day offset from an argument: today, yesterday, -3, 3. */
export function parseDay(word?: string): number | null {
  if (!word || word === 'today') return 0
  if (word === 'yesterday' || word === 'y') return 1
  const n = Math.abs(Number(word))
  return Number.isInteger(n) && n <= daylog.maxDaysBack ? n : null
}

/** Group by its title's first word: lights, around, driveway, climate, network. */
export const GROUP_WORDS = daylog.groups.map((g) => g.title.split(' ')[0].toLowerCase())
export const findGroup = (word: string) => daylog.groups.find((g) => g.title.toLowerCase().split(' ').some((w) => w.startsWith(word)))


/** Words a binary sensor's device class gives its marks: "3 opened", "5 motion". */
const WORD: Record<string, string> = { door: 'opened', window: 'opened', opening: 'opened', garage_door: 'opened', motion: 'motion', occupancy: 'seen', presence: 'seen', moisture: 'wet', smoke: 'alarm', vibration: 'shakes' }
const ONOFF = ['light', 'switch', 'fan', 'input_boolean', 'siren', 'humidifier']

/**
 * Timeline lanes for any entities, from what Home Assistant says they are: lights and switches as
 * on/off bars, binary sensors as marks, numeric sensors as a line, anything else as a mark at each change.
 * Grouped so like sits with like. Works with anyone's entities: no config needed.
 */
export function lanesFor(ids: string[], entities: HassEntities): LaneGroup[] {
  const onoff: Lane[] = []
  const marks: Lane[] = []
  const lines: Lane[] = []
  for (const id of ids) {
    const e = entities[id]
    const domain = id.split('.')[0]
    const label = String(e?.attributes.friendly_name ?? id)
    if (ONOFF.includes(domain)) onoff.push({ kind: 'onoff', entity: id, label, light: domain === 'light' })
    else if (domain === 'binary_sensor') {
      const dc = String(e?.attributes.device_class ?? '')
      marks.push({ kind: 'events', entity: id, label, colour: 'var(--t-amber)', word: WORD[dc] })
    } else if (e && e.state !== 'unknown' && e.state !== 'unavailable' && Number.isFinite(Number(e.state)) && domain !== 'input_button' && domain !== 'button') {
      const unit = String(e.attributes.unit_of_measurement ?? '')
      lines.push({ kind: 'line', entity: id, label, colour: 'var(--t-cyan)', unit: unit === '°C' || unit === '°F' ? '°' : unit ? ` ${unit}` : '', decimals: Number(e.state) % 1 && Math.abs(Number(e.state)) < 100 ? 1 : 0 })
    } else marks.push({ kind: 'events', entity: id, label, colour: 'var(--t-violet)', changes: true, word: domain === 'scene' || domain.endsWith('button') ? 'times' : 'changes' })
  }
  return [
    { title: 'On and off', lanes: onoff },
    { title: 'Happenings', lanes: marks },
    { title: 'Readings', lanes: lines },
  ].filter((g) => g.lanes.length)
}

/**
 * A timeline with nothing picked (user 2026-11-18: from Home Assistant, not this project's config): the lights
 * (not light groups), then doors, windows and motion, at most 16 rows. `prefer`: what's on your cards; when any of
 * those fit, only they are used (so a strip's dozen segments don't crowd out the room lights).
 */
export function everydayLanes(entities: HassEntities, prefer?: Set<string>): LaneGroup[] {
  const every = Object.values(entities)
  const mine = prefer ? every.filter((e) => prefer.has(e.entity_id)) : []
  const all = mine.some((e) => e.entity_id.startsWith('light.')) ? mine.concat(every.filter((e) => e.entity_id.startsWith('binary_sensor.') && !prefer!.has(e.entity_id))) : every
  const lights = all.filter((e) => e.entity_id.startsWith('light.') && !Array.isArray(e.attributes.entity_id))
  const sensed = all.filter((e) => e.entity_id.startsWith('binary_sensor.') && ['door', 'window', 'garage_door', 'opening', 'motion', 'occupancy'].includes(String(e.attributes.device_class ?? '')))
  const ids = [...lights.slice(0, 10), ...sensed.slice(0, 16 - Math.min(lights.length, 10))].map((e) => e.entity_id)
  return lanesFor(ids, entities)
}
