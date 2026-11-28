// Read-only recorder history over the websocket.
import type { Connection } from 'home-assistant-js-websocket'

export type Point = { time: number; value: number }
type Row = { s: string; lu: number }

/** Numeric history for some entities over the last `hours`. */
export async function fetchHistory(conn: Connection, entityIds: string[], hours: number): Promise<Record<string, Point[]>> {
  const end = new Date()
  const start = new Date(end.getTime() - hours * 3600 * 1000)
  const res = await conn.sendMessagePromise<Record<string, Row[]>>({
    type: 'history/history_during_period',
    start_time: start.toISOString(),
    end_time: end.toISOString(),
    entity_ids: entityIds,
    minimal_response: true,
    no_attributes: true,
    significant_changes_only: false,
  })
  const out: Record<string, Point[]> = {}
  for (const id of entityIds) {
    out[id] = (res[id] ?? []).map((r) => ({ time: r.lu, value: Number(r.s) })).filter((p) => Number.isFinite(p.value))
  }
  return out
}

export type StateChange = { time: number; state: string; attrs: Record<string, unknown> }

/** Full state history (with attributes) for one entity over the last `hours`. Read-only. */
export async function fetchStates(conn: Connection, entityId: string, hours: number): Promise<StateChange[]> {
  const end = new Date()
  const start = new Date(end.getTime() - hours * 3600 * 1000)
  const res = await conn.sendMessagePromise<Record<string, { s: string; a?: Record<string, unknown>; lu: number; lc?: number }[]>>({
    type: 'history/history_during_period',
    start_time: start.toISOString(),
    end_time: end.toISOString(),
    entity_ids: [entityId],
    minimal_response: false,
    no_attributes: false,
    significant_changes_only: false,
  })
  return (res[entityId] ?? []).map((r) => ({ time: r.lu, state: r.s, attrs: r.a ?? {} }))
}

/** Resample to `n` evenly spaced values (last known value carried forward). */
export function resample(points: Point[], n: number, hours: number): number[] {
  if (!points.length) return []
  const end = Date.now() / 1000
  const start = end - hours * 3600
  const out: number[] = []
  let j = 0
  let last = points[0].value
  for (let i = 0; i < n; i++) {
    const t = start + ((i + 1) / n) * (end - start)
    while (j < points.length && points[j].time <= t) last = points[j++].value
    out.push(last)
  }
  return out
}
