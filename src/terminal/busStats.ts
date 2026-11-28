// What's coming over the wire from Home Assistant (user 2026-11-19): how often each entity changes since this
// page loaded (for `top`), the changes per second (status bar), and how fast HA answers a ping. Counting starts
// when this module loads and only reads; nothing is sent except the websocket's own ping.
import { useEffect, useState } from 'react'
import { useHa } from '@/ha/store'

export type BusEntry = { id: string; n: number; last: number }
const counts = new Map<string, BusEntry>()
const recent: number[] = []
export const busStart = Date.now()

useHa.subscribe((s, prev) => {
  if (s.entities === prev.entities || !Object.keys(prev.entities).length) return
  const now = Date.now()
  for (const id in s.entities) {
    if (s.entities[id] === prev.entities[id]) continue
    const c = counts.get(id) ?? { id, n: 0, last: 0 }
    c.n += 1
    c.last = now
    counts.set(id, c)
    recent.push(now)
  }
  // Keep a minute of timestamps for the rate.
  while (recent.length && recent[0] < now - 60_000) recent.shift()
})

/** Every entity that has changed since the page loaded, busiest first. */
export const busiest = () => [...counts.values()].sort((a, b) => b.n - a.n || b.last - a.last)

/** Changes in the last `secs` seconds, per second. */
export const busRate = (secs = 10) => recent.filter((t) => t >= Date.now() - secs * 1000).length / secs

/** Changes per second, refreshed every 2 seconds. */
export function useBusRate() {
  const [rate, setRate] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setRate(busRate()), 2000)
    return () => clearInterval(t)
  }, [])
  return rate
}

/** How long Home Assistant takes to answer a ping, in ms (every 10 seconds); null until the first answer. */
export function usePing() {
  const conn = useHa((s) => s.connection)
  const [ms, setMs] = useState<number | null>(null)
  useEffect(() => {
    if (!conn) return
    let alive = true
    const go = async () => {
      const t0 = performance.now()
      try {
        await conn.ping()
        if (alive) setMs(Math.round(performance.now() - t0))
      } catch {
        if (alive) setMs(null)
      }
    }
    void go()
    const t = setInterval(go, 10_000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [conn])
  return ms
}
