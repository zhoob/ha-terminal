// The calendar card's own options in the card window (user 2026-11-18), in the same style as the other cards:
// how far ahead, list or agenda, at most how many, which parts show, and the calendars as rows whose pencil
// opens the entity row editor in its short form (calendar, name, colour).
import { Switch } from './Switch'
import { ArrowDown, ArrowUp, Pencil, X } from 'lucide-react'
import { CardList, CardSection, ROW, ROW_ID, ROW_NAME } from './CardSection'
import { CalendarDays } from 'lucide-react'
import { cardOpts } from './cardOpts'
import { useState } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { CAL_COLOURS, CAL_MAX, CAL_RANGES, calLine, makeCalLine, type CalOpts } from './calOpts'
import type { SeriesOpts } from './chartOpts'
import { EntityRowEditor } from './EntityRowEditor'
import { ui } from './settingsUi'
import { useTabs, type Tab, type TabView } from './tabs'

const label = ui.label
const seg = ui.seg
const group = ui.segGroup

export function CalSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const st = useTabs()
  const entities = useHa((s) => s.entities)
  const [editing, setEditing] = useState<string | null>(null)
  const o: CalOpts = view.opts?.cal ?? {}
  // Read and save through cardOpts (always what's saved right now, so quick edits never overwrite each other).
  const { card: latest, set } = cardOpts(tab, view, 'cal')
  const now = () => calLine(latest()?.line ?? view.line)
  const setLine = (ids: string[], days: number) => st.setViewLine(tab.id, view.id, makeCalLine(ids, days))
  const { ids, days } = calLine(view.line)
  const rows = o.rows ?? {}
  const setRow = (id: string, patch: Partial<SeriesOpts>) => {
    const cur = latest()?.opts?.cal?.rows ?? {}
    const row: SeriesOpts = { ...(cur[id] ?? {}), ...patch }
    for (const k of Object.keys(row) as (keyof SeriesOpts)[]) if (row[k] === undefined) delete row[k]
    set({ rows: { ...cur, [id]: row } })
  }
  const swap = (from: string, to: string) => {
    const l = now()
    if (l.ids.includes(to)) return
    const cur = { ...(latest()?.opts?.cal?.rows ?? {}) }
    cur[to] = cur[from] ?? {}
    delete cur[from]
    setLine(l.ids.map((x) => (x === from ? to : x)), l.days)
    set({ rows: cur })
    setEditing(to)
  }
  const move = (i: number, dir: -1 | 1) => {
    const l = now()
    const next = [...l.ids]
    ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
    setLine(next, l.days)
  }

  if (editing && ids.includes(editing)) {
    return <EntityRowEditor series entity={editing} row={rows[editing] ?? {}} onRow={(p) => setRow(editing, Object.fromEntries(Object.entries(p).filter(([k]) => k === 'name' || k === 'colour')))} onEntity={(to) => swap(editing, to)} onBack={() => setEditing(null)} />
  }

  const sw = (on: boolean, text: string, flip: () => void) => <Switch on={on} label={text} onFlip={flip} />
  const showCal = o.calName ?? ids.length !== 1

  return (
    <CardSection icon={CalendarDays} title="Calendar options" help="How far ahead, how it’s laid out, and which calendars.">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <span className={label}>How far ahead</span>
          <span role="radiogroup" aria-label="How far ahead" className={group}>
            {CAL_RANGES.map((r) => (
              <button key={r.d} type="button" role="radio" aria-checked={days === r.d} onClick={() => setLine(now().ids, r.d)} className={seg(days === r.d)}>
                {r.label}
              </button>
            ))}
          </span>
        </div>

        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <span className={label}>Layout</span>
            <span role="radiogroup" aria-label="Layout" className={group}>
              <button type="button" role="radio" aria-checked={o.layout !== 'agenda'} onClick={() => set({ layout: undefined })} className={seg(o.layout !== 'agenda')}>
                List
              </button>
              <button type="button" role="radio" aria-checked={o.layout === 'agenda'} onClick={() => set({ layout: 'agenda' })} className={seg(o.layout === 'agenda')}>
                Agenda
              </button>
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className={label}>At most</span>
            <span role="radiogroup" aria-label="At most this many events" className={group}>
              <button type="button" role="radio" aria-checked={o.max === undefined} onClick={() => set({ max: undefined })} className={seg(o.max === undefined)}>
                All
              </button>
              {CAL_MAX.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={o.max === n} onClick={() => set({ max: n })} className={seg(o.max === n)}>
                  {n}
                </button>
              ))}
            </span>
          </div>
        </div>
        <span className="-mt-3 text-[13px] text-[var(--t-muted)]">{o.layout === 'agenda' ? 'Events under Today, Tomorrow and each day after.' : 'One event per line with its date.'}</span>

        <div className="flex flex-col gap-1.5">
          <span className={label}>Show</span>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {sw(!!o.end, 'End times', () => set({ end: o.end ? undefined : true }))}
            {sw(!!o.location, 'Locations', () => set({ location: o.location ? undefined : true }))}
            {sw(showCal, 'Calendar names', () => set({ calName: !showCal }))}
            {sw(o.allDay !== false, 'All-day events', () => set({ allDay: o.allDay === false ? undefined : false }))}
            {sw(!!o.hidePast, 'Hide finished events', () => set({ hidePast: o.hidePast ? undefined : true }))}
          </div>
        </div>

        <CardList title="Calendars" count={ids.length} empty="Showing every calendar. Pick some above to choose which, and give each a name and colour.">
          {ids.map((id, i) => {
            const ha = String(entities[id]?.attributes.friendly_name ?? id)
            const row = rows[id] ?? {}
            const c = row.colour && row.colour !== 'state' && row.colour !== 'plain' ? row.colour : CAL_COLOURS[i % CAL_COLOURS.length]
            return (
              <div key={id} className={ROW}>
                <span className="t-raw h-4 w-1 shrink-0 rounded-full" style={{ background: `var(--t-${c})` }} aria-hidden />
                <button type="button" onClick={() => setEditing(id)} className="min-w-0 flex-1 rounded-lg px-1 py-0.5 text-left outline-none hover:text-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
                  <span className={ROW_NAME}>{row.name ?? ha}</span>
                  <span className={ROW_ID}>{id}</span>
                </button>
                <span className="flex shrink-0 items-center">
                  <button type="button" className={ui.icon} onClick={() => setEditing(id)} aria-label={`Edit ${ha}`} title="edit: name, colour">
                    <Pencil className="size-4" />
                  </button>
                  <button type="button" className={ui.icon} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${ha} earlier`}>
                    <ArrowUp className="size-4" />
                  </button>
                  <button type="button" className={ui.icon} disabled={i === ids.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${ha} later`}>
                    <ArrowDown className="size-4" />
                  </button>
                  <button type="button" className={cn(ui.icon, 'hover:text-[var(--t-red)]')} onClick={() => setLine(now().ids.filter((x) => x !== id), now().days)} aria-label={`Remove ${ha}`}>
                    <X className="size-4" />
                  </button>
                </span>
              </div>
            )
          })}
        </CardList>
      </div>
    </CardSection>
  )
}
