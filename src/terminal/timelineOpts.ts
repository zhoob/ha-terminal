// The day timeline card's options (user 2026-11-18), set in its card window and saved on the card
// (opts.timeline). What it shows and which day stay in the line (history yesterday light.x driveway), so typing
// still works: entity ids, group words from this dashboard's own setup (driveway, around…), and a day word.
import type { HassEntities } from 'home-assistant-js-websocket'
import type { LaneGroup } from '@/config/daylog.config'
import { onYourCards } from './alerts'
import { everydayLanes, findGroup, lanesFor, parseDay } from './historyArgs'
import type { SeriesOpts } from './chartOpts'

export type TimelineOpts = {
  /** Sort rows into On and off / Happenings / Readings (default), or keep them in your order. */
  byKind?: boolean
  /** Parts (default shown). */
  daylight?: boolean
  date?: boolean
  summary?: boolean
  footer?: boolean
  /** Each entity row's name and colour. */
  rows?: Record<string, SeriesOpts>
}

export const DAY_CHOICES: { v: number; label: string }[] = [
  { v: 0, label: 'Today' },
  { v: 1, label: 'Yesterday' },
  ...[2, 3, 4, 5, 6, 7].map((v) => ({ v, label: `${v} days ago` })),
]

/** The day, entities and group words in a timeline line. */
export function timelineLine(line: string) {
  const words = line.trim().split(/\s+/).slice(1)
  let day = 0
  const ids: string[] = []
  const groups: string[] = []
  for (const w of words) {
    const d = parseDay(w.toLowerCase())
    if (d !== null) day = d
    else if (w.includes('.')) ids.push(w)
    else if (findGroup(w.toLowerCase())) groups.push(w.toLowerCase())
  }
  return { day, ids, groups }
}

export const makeTimelineLine = (day: number, groups: string[], ids: string[]) => ['history', ...(day === 1 ? ['yesterday'] : day ? [`-${day}`] : []), ...groups, ...ids].join(' ')

/** The lanes the card draws: its groups, then its entities (sorted by kind, or in your order), named and coloured. */
export function timelineGroups(line: string, opts: TimelineOpts, entities: HassEntities): LaneGroup[] {
  const { ids, groups } = timelineLine(line)
  const own = groups.map((w) => findGroup(w)).filter((g): g is LaneGroup => !!g)
  if (!ids.length) return own.length ? own : everydayLanes(entities, onYourCards())
  const named = (gs: LaneGroup[]) =>
    gs.map((g) => ({
      ...g,
      lanes: g.lanes.map((l) => {
        const r = opts.rows?.[l.entity]
        if (!r) return l
        const colour = r.colour && r.colour !== 'state' && r.colour !== 'plain' ? `var(--t-${r.colour})` : undefined
        return { ...l, label: r.name ?? l.label, ...(colour ? { colour, light: false } : {}) }
      }),
    }))
  const mine = opts.byKind === false ? [{ title: '', lanes: ids.flatMap((id) => lanesFor([id], entities).flatMap((g) => g.lanes)) }] : lanesFor(ids, entities)
  return [...own, ...named(mine)]
}
