// The history log card's options (user 2026-11-18), set in its card window and saved on the card (opts.log).
// The entity and hours stay in the line (log light.kitchen 12), so typing still works.
import type { SeriesOpts } from './chartOpts'

export type LogOpts = {
  /** Parts (default shown): the name line, the timeline or chart, the list of changes, how long each lasted. */
  header?: boolean
  graph?: boolean
  list?: boolean
  durations?: boolean
  /** How many changes to list (default 14). */
  rows?: number
  /** Oldest first instead of newest first. */
  oldestFirst?: boolean
  /** Leave out unavailable / unknown (e.g. while Home Assistant restarts). */
  hideUnavailable?: boolean
  /** Its name and colour. */
  row?: SeriesOpts
}

export const LOG_RANGES = [1, 3, 6, 12, 24, 48, 168]
export const rangeLabel = (h: number) => (h === 168 ? '7d' : h === 48 ? '2d' : `${h}h`)
export const LOG_ROWS = [5, 10, 14, 25, 50]

/** The entity and hours in a log line; null when it names something that isn't an entity id (log kettle). */
export function logLine(line: string) {
  const [cmd, a, h] = line.trim().split(/\s+/)
  if ((cmd !== 'log' && cmd !== 'hist') || !a || !/^[a-z_]+\.[a-z0-9_]+$/.test(a)) return null
  return { entity: a, hours: Math.min(168, Math.max(1, parseInt(h ?? '24', 10) || 24)) }
}

export const makeLogLine = (entity: string, hours: number) => ['log', entity, ...(hours === 24 ? [] : [String(hours)])].join(' ')
