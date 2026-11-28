// Day Log data: one read-only recorder query per day, turned into spans, events and series.
import type { Connection } from 'home-assistant-js-websocket'
import { daylog, type Lane } from '@/config/daylog.config'

export type Row = { t: number; s: string }
export type Day = { start: number; end: number; until: number; rows: Record<string, Row[]> }
export type Span = { from: number; to: number; s: string }

const HOUR = 3600_000

/** Local midnight `offset` days ago (0 = today). */
export function dayStart(offset: number) {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - offset)
  return d.getTime()
}

export const allEntities = () => [...new Set([daylog.sun, ...daylog.groups.flatMap((g) => g.lanes.map((l) => l.entity))])]

export async function fetchDay(conn: Connection, offset: number, ids: string[] = allEntities()): Promise<Day> {
  const start = dayStart(offset)
  const end = start + 24 * HOUR
  const until = Math.min(end, Date.now())
  const res = await conn.sendMessagePromise<Record<string, { s: string; lu?: number; lc?: number }[]>>({
    type: 'history/history_during_period',
    start_time: new Date(start).toISOString(),
    end_time: new Date(until).toISOString(),
    entity_ids: ids,
    minimal_response: true,
    no_attributes: true,
    significant_changes_only: false,
  })
  const rows: Record<string, Row[]> = {}
  for (const id of ids) {
    rows[id] = (res[id] ?? [])
      .map((r) => ({ t: Math.max(start, (r.lu ?? r.lc ?? start / 1000) * 1000), s: r.s }))
      .sort((a, b) => a.t - b.t)
  }
  return { start, end, until, rows }
}

/** Consecutive spans of each state, the last one running until `until`. */
export function spans(rows: Row[], until: number): Span[] {
  const out: Span[] = []
  rows.forEach((r, i) => {
    const to = i + 1 < rows.length ? rows[i + 1].t : until
    if (to <= r.t) return
    const prev = out[out.length - 1]
    if (prev && prev.s === r.s) prev.to = to
    else out.push({ from: r.t, to, s: r.s })
  })
  return out
}

export const onSpans = (rows: Row[], until: number) => spans(rows, until).filter((s) => s.s === 'on')

/** Moments something switched on (off → on). Being on at midnight doesn't count. */
export function onsets(rows: Row[]) {
  const out: number[] = []
  for (let i = 1; i < rows.length; i++) if (rows[i].s === 'on' && rows[i - 1].s !== 'on') out.push(rows[i].t)
  return out
}

/** Every real change after the day's starting state (scenes change state each time they run). */
export function changes(rows: Row[]) {
  const out: number[] = []
  for (let i = 1; i < rows.length; i++) if (rows[i].s !== rows[i - 1].s && rows[i].s !== 'unavailable') out.push(rows[i].t)
  return out
}

export const numeric = (rows: Row[]) => rows.map((r) => ({ t: r.t, v: Number(r.s) })).filter((p) => Number.isFinite(p.v))

/** The state at time t. */
export function stateAt(rows: Row[], t: number) {
  let s: string | undefined
  for (const r of rows) {
    if (r.t > t) break
    s = r.s
  }
  return s
}

export const total = (sp: Span[]) => sp.reduce((a, s) => a + (s.to - s.from), 0)

export function duration(ms: number) {
  const m = Math.round(ms / 60000)
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  return `${h}h ${String(m % 60).padStart(2, '0')}m`
}

export const clock = (t: number) => new Date(t).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', hour12: false })

/** Headline numbers for the day. */
export function summarise(day: Day) {
  const lanes = daylog.groups.flatMap((g) => g.lanes) as Lane[]
  const lights = lanes.filter((l) => l.kind === 'onoff' && l.light)
  const lightMs = lights.reduce((a, l) => a + total(onSpans(day.rows[l.entity] ?? [], day.until)), 0)
  const door = lanes.find((l) => l.kind === 'events' && l.entity.includes('door'))
  const person = lanes.find((l) => l.kind === 'events' && l.entity.includes('person'))
  const temp = lanes.find((l) => l.kind === 'line' && l.unit === '°')
  const tv = temp ? numeric(day.rows[temp.entity] ?? []).map((p) => p.v) : []
  const sun = spans(day.rows[daylog.sun] ?? [], day.until)
  const rise = sun.find((s, i) => s.s === 'above_horizon' && i > 0)?.from
  const set = sun.find((s, i) => s.s === 'below_horizon' && i > 0 && sun[i - 1].s === 'above_horizon')?.from
  const down = lanes.find((l) => l.kind === 'line' && l.unit.includes('Mbps'))
  const dv = down ? numeric(day.rows[down.entity] ?? []).map((p) => p.v) : []
  return {
    lightHours: lightMs / HOUR,
    doorOpens: door ? onsets(day.rows[door.entity] ?? []).length : 0,
    people: person ? onsets(day.rows[person.entity] ?? []).length : 0,
    tempMin: tv.length ? Math.min(...tv) : null,
    tempMax: tv.length ? Math.max(...tv) : null,
    sunrise: rise ?? null,
    sunset: set ?? null,
    download: dv.length ? dv.reduce((a, b) => a + b, 0) / dv.length : null,
  }
}
