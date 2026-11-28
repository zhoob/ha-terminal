// The calendar card (and the `cal` command): upcoming events from any calendars in Home Assistant, as a plain
// list or an agenda grouped by day, each calendar in its own colour. Options (opts.cal, see calOpts.ts) come
// from the card window; the command uses the defaults.
import { dashboard } from '@/config/dashboard.config'
import { useEntitiesWhere } from '@/ha/store'
import { useCalendarEvents, useNow, type CalendarEvent } from '@/ha/useData'
import { cn } from '@/lib/utils'
import { CAL_COLOURS, type CalOpts } from './calOpts'
import { Empty, Err, Loading } from './Out'
import { T } from './theme'

const hm = (d: Date) => d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
const dayKey = (d: Date) => d.toDateString()

const isCalendar = (id: string) => id.startsWith('calendar.')

/** Upcoming events from the calendars given, else the configured ones, else every calendar in Home Assistant. */
export function Cal({ days, calendars, opts = {} }: { days: number; calendars?: string[]; opts?: CalOpts }) {
  const panel = dashboard.panels.find((p) => p.type === 'calendar')
  const entities = useEntitiesWhere(isCalendar)
  const now = useNow(60_000)
  const configured = panel?.type === 'calendar' ? panel.calendars : []
  const ids = calendars?.length ? calendars : configured.length ? configured.map((c) => c.entity) : Object.keys(entities).filter((id) => id.startsWith('calendar.'))
  const { events, error } = useCalendarEvents(ids, days)
  if (!ids.length) return <Err>no calendars in Home Assistant</Err>
  if (error) return <Err>calendar unavailable</Err>
  if (!events) return <Loading label="reading calendars" />

  const over = (e: CalendarEvent) => (e.end ? e.end.getTime() <= now : !e.allDay && e.start.getTime() < now - 3600_000)
  const shown = events.filter((e) => (opts.allDay !== false || !e.allDay) && !(opts.hidePast && over(e))).slice(0, opts.max ?? Infinity)
  if (!shown.length) return <Empty hint="Events from your calendars show here.">Nothing in the next {days === 1 ? 'day' : `${days} days`}</Empty>

  const name = (id: string) => opts.rows?.[id]?.name ?? configured.find((c) => c.entity === id)?.label ?? String(entities[id]?.attributes.friendly_name ?? id.split('.')[1])
  const colour = (id: string) => {
    const c = opts.rows?.[id]?.colour
    return `var(--t-${c && c !== 'state' && c !== 'plain' ? c : CAL_COLOURS[Math.max(0, ids.indexOf(id)) % CAL_COLOURS.length]})`
  }
  const showCal = opts.calName ?? ids.length > 1
  const time = (e: CalendarEvent) => (e.allDay ? 'all day' : opts.end && e.end ? `${hm(e.start)}–${hm(e.end)}` : hm(e.start))
  const timeW = opts.end ? '12ch' : '7ch'
  const calW = `${Math.min(12, Math.max(4, ...ids.map((id) => name(id).length)))}ch`
  const what = (e: CalendarEvent) => (
    <span className="min-w-0 whitespace-normal">
      <span className={T.text}>{e.summary}</span>
      {opts.location && e.location && <span className={T.dim}> · {e.location}</span>}
    </span>
  )
  const calTag = (e: CalendarEvent) =>
    showCal && (
      <span className="shrink-0 truncate" style={{ width: calW, color: colour(e.calendar) }}>
        {name(e.calendar).toLowerCase()}
      </span>
    )

  if (opts.layout === 'agenda') {
    const today = new Date(now)
    const tomorrow = new Date(now + 86_400_000)
    const groups: { key: string; date: Date; events: CalendarEvent[] }[] = []
    for (const e of shown) {
      const k = dayKey(e.start)
      const g = groups.find((x) => x.key === k)
      if (g) g.events.push(e)
      else groups.push({ key: k, date: e.start, events: [e] })
    }
    return (
      <div className="space-y-2">
        {groups.map((g) => {
          const word = g.key === dayKey(today) ? 'today' : g.key === dayKey(tomorrow) ? 'tomorrow' : g.date.toLocaleDateString(undefined, { weekday: 'long' }).toLowerCase()
          return (
            <div key={g.key}>
              <div>
                <span className={T.cyan}>{word}</span>
                <span className={T.dim}> · {g.date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }).toLowerCase()}</span>
              </div>
              {g.events.map((e, i) => (
                <div key={i} className={cn('flex gap-3 pl-2 whitespace-pre', over(e) && 'opacity-45')}>
                  <span style={{ color: colour(e.calendar) }} aria-hidden>
                    │
                  </span>
                  <span className={cn(T.meta, 'shrink-0')} style={{ width: timeW }}>
                    {time(e)}
                  </span>
                  {calTag(e)}
                  {what(e)}
                </div>
              ))}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div>
      {shown.map((e, i) => (
        <div key={i} className={cn('flex gap-3 whitespace-pre', over(e) && 'opacity-45')}>
          <span className={cn(T.cyan, 'shrink-0')} style={{ width: '10ch' }}>
            {e.start.toLocaleDateString(undefined, { weekday: 'short', day: '2-digit' })}
          </span>
          <span className={cn(T.meta, 'shrink-0')} style={{ width: timeW }}>
            {time(e)}
          </span>
          {calTag(e)}
          {what(e)}
        </div>
      ))}
    </div>
  )
}
