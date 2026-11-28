// Calendar events (REST) and weather forecast (websocket subscription).
import { useEffect, useState } from 'react'
import { useHa } from './store'
import { connectionSource, haBase, haToken, hostConnection, savedConnection } from './savedConnection'

export type CalendarEvent = {
  calendar: string
  summary: string
  start: Date
  /** When it ends (all-day events end at midnight after their last day). */
  end?: Date
  allDay: boolean
  location?: string
}

type RawEvent = {
  summary: string
  start: { dateTime?: string; date?: string }
  end?: { dateTime?: string; date?: string }
  location?: string
}

const REFRESH_MS = 10 * 60 * 1000

/** Events for the next `days` days across several calendars. Same-origin /api goes through the Vite proxy. */
export function useCalendarEvents(calendarIds: string[], days: number) {
  const [events, setEvents] = useState<CalendarEvent[] | null>(null)
  const [error, setError] = useState(false)
  const key = calendarIds.join(',')

  useEffect(() => {
    const token = haToken()
    if (!token) return
    let cancelled = false

    async function load() {
      const start = new Date()
      start.setHours(0, 0, 0, 0)
      const end = new Date(start)
      end.setDate(end.getDate() + days)
      const qs = `start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`
      try {
        const lists = await Promise.all(
          key.split(',').map(async (id) => {
            // Saved connection: that HA directly (needs HA's cors_allowed_origins for this page); otherwise the proxy.
            const path = `/api/calendars/${encodeURIComponent(id)}?${qs}`
            const rest = hostConnection()?.rest
            let raw: RawEvent[]
            if (rest) raw = (await rest(path)) as RawEvent[]
            else {
              const res = await fetch(`${savedConnection() && connectionSource() !== 'ha' ? haBase() : ''}${path}`, { headers: { Authorization: `Bearer ${token}` } })
              if (!res.ok) throw new Error(String(res.status))
              raw = (await res.json()) as RawEvent[]
            }
            return raw.map((e) => ({
              calendar: id,
              summary: e.summary,
              allDay: !e.start.dateTime,
              start: e.start.dateTime ? new Date(e.start.dateTime) : new Date(`${e.start.date}T00:00:00`),
              end: e.end?.dateTime ? new Date(e.end.dateTime) : e.end?.date ? new Date(`${e.end.date}T00:00:00`) : undefined,
              location: e.location,
            }))
          }),
        )
        if (!cancelled) {
          setEvents(lists.flat().sort((a, b) => a.start.getTime() - b.start.getTime()))
          setError(false)
        }
      } catch {
        if (!cancelled) setError(true)
      }
    }

    void load()
    const t = setInterval(load, REFRESH_MS)
    return () => {
      cancelled = true
      clearInterval(t)
    }
  }, [key, days])

  return { events, error }
}

export type ForecastDay = { datetime: string; condition: string; temperature: number; templow?: number; precipitation?: number; precipitation_probability?: number; wind_speed?: number }

/** A weather entity's forecast, kept live. type: daily (default) or hourly, if the service has it. */
export function useForecast(entityId: string | undefined, type: 'daily' | 'hourly' = 'daily') {
  const connection = useHa((s) => s.connection)
  const [forecast, setForecast] = useState<ForecastDay[]>([])

  useEffect(() => {
    if (!connection || !entityId) return
    let unsub: (() => void) | undefined
    let cancelled = false
    connection
      .subscribeMessage<{ forecast: ForecastDay[] }>((msg) => setForecast(msg.forecast ?? []), {
        type: 'weather/subscribe_forecast',
        forecast_type: type,
        entity_id: entityId,
      })
      .then((u) => {
        if (cancelled) u()
        else unsub = u
      })
      .catch(() => setForecast([]))
    return () => {
      cancelled = true
      unsub?.()
    }
  }, [connection, entityId, type])

  return forecast
}

/** Re-renders every `ms` while `active`. Returns the current time. */
export function useNow(ms: number, active = true) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms, active])
  return now
}
