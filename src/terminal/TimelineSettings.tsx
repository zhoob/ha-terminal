// The day timeline card's own options in the card window (user 2026-11-18), in the same style as the other
// cards: which day, which parts show (daylight, date, summary, hover footer), sorting rows by kind, and the
// rows themselves: this dashboard's own groups (driveway, around…) and your entities, whose pencil opens the
// entity row editor in its short form (entity, name, colour).
import { Switch } from './Switch'
import { ArrowDown, ArrowUp, Pencil, X } from 'lucide-react'
import { CardList, CardSection, ROW, ROW_ID, ROW_NAME, StateChip } from './CardSection'
import { GanttChart } from 'lucide-react'
import { cardOpts } from './cardOpts'
import { useState } from 'react'
import { daylog } from '@/config/daylog.config'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import type { SeriesOpts } from './chartOpts'
import { EntityRowEditor } from './EntityRowEditor'
import { findGroup } from './historyArgs'
import { ui } from './settingsUi'
import { useTabs, type Tab, type TabView } from './tabs'
import { DAY_CHOICES, makeTimelineLine, timelineLine, type TimelineOpts } from './timelineOpts'

const label = ui.label

export function TimelineSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const st = useTabs()
  const entities = useHa((s) => s.entities)
  const [editing, setEditing] = useState<string | null>(null)
  const o: TimelineOpts = view.opts?.timeline ?? {}
  // Read and save through cardOpts (always what's saved right now, so quick edits never overwrite each other).
  const { card: latest, set } = cardOpts(tab, view, 'timeline')
  const now = () => timelineLine(latest()?.line ?? view.line)
  const write = (p: Partial<ReturnType<typeof timelineLine>>) => {
    const l = { ...now(), ...p }
    st.setViewLine(tab.id, view.id, makeTimelineLine(l.day, l.groups, l.ids))
  }
  const { day, ids, groups } = timelineLine(view.line)
  const rows = latest()?.opts?.timeline?.rows ?? {}
  const setRow = (id: string, patch: Partial<SeriesOpts>) => {
    const cur = latest()?.opts?.timeline?.rows ?? {}
    const row: SeriesOpts = { ...(cur[id] ?? {}), ...patch }
    for (const k of Object.keys(row) as (keyof SeriesOpts)[]) if (row[k] === undefined) delete row[k]
    set({ rows: { ...cur, [id]: row } })
  }
  const swap = (from: string, to: string) => {
    const l = now()
    if (l.ids.includes(to)) return
    const cur = { ...(latest()?.opts?.timeline?.rows ?? {}) }
    cur[to] = cur[from] ?? {}
    delete cur[from]
    write({ ids: l.ids.map((x) => (x === from ? to : x)) })
    set({ rows: cur })
    setEditing(to)
  }
  const moved = <T,>(list: T[], i: number, dir: -1 | 1) => {
    const next = [...list]
    ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
    return next
  }

  if (editing && ids.includes(editing)) {
    return <EntityRowEditor series entity={editing} row={rows[editing] ?? {}} onRow={(p) => setRow(editing, Object.fromEntries(Object.entries(p).filter(([k]) => k === 'name' || k === 'colour')))} onEntity={(to) => swap(editing, to)} onBack={() => setEditing(null)} />
  }

  const sw = (on: boolean, text: string, flip: () => void) => <Switch on={on} label={text} onFlip={flip} />
  const part = (k: 'daylight' | 'date' | 'summary' | 'footer', text: string) => sw(o[k] !== false, text, () => set({ [k]: o[k] === false ? undefined : false }))
  const arrows = (name: string, i: number, n: number, up: () => void, down: () => void, remove: () => void) => (
    <>
      <button type="button" className={ui.icon} disabled={i === 0} onClick={up} aria-label={`Move ${name} earlier`}>
        <ArrowUp className="size-4" />
      </button>
      <button type="button" className={ui.icon} disabled={i === n - 1} onClick={down} aria-label={`Move ${name} later`}>
        <ArrowDown className="size-4" />
      </button>
      <button type="button" className={cn(ui.icon, 'hover:text-[var(--t-red)]')} onClick={remove} aria-label={`Remove ${name}`}>
        <X className="size-4" />
      </button>
    </>
  )

  return (
    <CardSection icon={GanttChart} title="Day timeline options" help="Which day, which parts show, and the rows.">
      <div className="flex flex-col gap-5">
        <label className="flex flex-col gap-1.5">
          <span className={label}>Day</span>
          <select value={day} onChange={(e) => write({ day: Number(e.target.value) })} className={cn(ui.select, 'h-10 w-48')}>
            {DAY_CHOICES.filter((d) => d.v <= daylog.maxDaysBack).map((d) => (
              <option key={d.v} value={d.v}>
                {d.label}
              </option>
            ))}
          </select>
          <span className={ui.hint}>Today keeps updating every minute.</span>
        </label>

        <div className="flex flex-col gap-1.5">
          <span className={label}>Show</span>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {part('daylight', 'Daylight and now')}
            {part('date', 'The date')}
            {part('summary', 'Totals on the right')}
            {part('footer', 'Hover read-out')}
          </div>
        </div>

        <CardList icon={GanttChart} title="Rows" count={ids.length + groups.length} empty="Showing your lights, doors and motion sensors from Home Assistant. Add things above to choose your own.">
          {groups.map((w, i) => {
            const g = findGroup(w)
            const name = g?.title ?? w
            return (
              <div key={w} className={ROW}>
                <span className="min-w-0 flex-1 px-1 py-0.5">
                  <span className={ROW_NAME}>{name}</span>
                  <span className="block truncate text-[12.5px] text-[var(--t-muted)]">Group from this install's setup · {g?.lanes.length ?? 0} rows</span>
                </span>
                <span className="flex shrink-0 items-center">{arrows(name, i, groups.length, () => write({ groups: moved(groups, i, -1) }), () => write({ groups: moved(groups, i, 1) }), () => write({ groups: groups.filter((x) => x !== w) }))}</span>
              </div>
            )
          })}
          {ids.length > 0 && <div className="px-1 py-1">{sw(o.byKind !== false, 'Sort into on and off, happenings and readings', () => set({ byKind: o.byKind === false ? undefined : false }))}</div>}
          {ids.map((id, i) => {
            const e = entities[id]
            const ha = String(e?.attributes.friendly_name ?? id)
            const row = rows[id] ?? {}
            return (
              <div key={id} className={ROW}>
                {row.colour && row.colour !== 'state' && <span className="t-raw h-1 w-6 shrink-0 rounded-full" style={{ background: `var(--t-${row.colour})` }} aria-hidden />}
                <button type="button" onClick={() => setEditing(id)} className="min-w-0 flex-1 rounded-lg px-1 py-0.5 text-left outline-none hover:text-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
                  <span className={ROW_NAME}>{row.name ?? ha}</span>
                  <span className={ROW_ID}>{id}</span>
                </button>
                <StateChip e={e} />
                <span className="flex shrink-0 items-center">
                  <button type="button" className={ui.icon} onClick={() => setEditing(id)} aria-label={`Edit ${ha}`} title="edit: name, colour">
                    <Pencil className="size-4" />
                  </button>
                  {arrows(ha, i, ids.length, () => write({ ids: moved(ids, i, -1) }), () => write({ ids: moved(ids, i, 1) }), () => write({ ids: ids.filter((x) => x !== id) }))}
                </span>
              </div>
            )
          })}
          {ids.length > 1 && o.byKind !== false && <span className="px-1 pt-0.5 text-[13px] text-[var(--t-muted)]">The order above applies within each kind. Turn sorting off to use it as-is.</span>}
        </CardList>
      </div>
    </CardSection>
  )
}
