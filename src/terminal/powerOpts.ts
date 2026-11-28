// The power use card's options (user 2026-11-19), set in its card window and saved on the card (opts.power).
// Live or today stays in the line (power / power today), so typing still works.

export type PowerOpts = {
  /** Sensors (live) or devices (today) left out. */
  hide?: string[]
  /** At most this many rows (default all). */
  max?: number
  /** Leave out sensors using nothing right now (live). */
  idle?: boolean
  /** Leave out offline sensors (live). */
  offline?: boolean
  /** Cost per hour / today's cost (default shown when Energy settings have a price). */
  cost?: boolean
  /** The line about where it comes from, at the top and bottom (default shown). */
  notes?: boolean
}

export const POWER_MAX = [3, 5, 10]

/** Every power sensor Home Assistant has (sensors measuring watts). */
export const powerSensorIds = (entities: Record<string, { entity_id: string; attributes: Record<string, unknown> }>) =>
  Object.values(entities)
    .filter((e) => e.entity_id.startsWith('sensor.') && e.attributes.device_class === 'power')
    .map((e) => e.entity_id)
