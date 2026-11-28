// The chart card's own options in the card window (user 2026-11-18), in the same style as Glance and Camera:
// time range, style (line / bars / sparkline), height, the min · max · now line, and the sensors as rows.
// A row's pencil opens the entity row editor in its "chart line" form (entity, name, colour) on a sub-page.
// Sensors and hours live in the card's line (chart sensor.a sensor.b 48); the look lives in opts.chart.
import { Switch } from './Switch'
import { ArrowDown, ArrowUp, Pencil, X } from 'lucide-react'
import { CardList, CardSection, ROW, ROW_ID, ROW_NAME, StateChip } from './CardSection'
import { LineChart } from 'lucide-react'
import { cardOpts } from './cardOpts'
import { useState } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { CHART_RANGES, CHART_STYLES, chartLine, makeChartLine, seriesColour, type ChartOpts, type SeriesOpts } from './chartOpts'
import { EntityRowEditor } from './EntityRowEditor'
import { ui } from './settingsUi'
import { useTabs, type Tab, type TabView } from './tabs'

const label = ui.label
const seg = ui.seg

export function ChartSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const st = useTabs()
  const entities = useHa((s) => s.entities)
  const [editing, setEditing] = useState<string | null>(null)
  const c: ChartOpts = view.opts?.chart ?? {}
  // Read and save through cardOpts (always what's saved right now, so quick edits never overwrite each other).
  const { card: latest, set } = cardOpts(tab, view, 'chart')
  const now = () => chartLine(latest()?.line ?? view.line)
  const setLine = (ids: string[], hours: number) => st.setViewLine(tab.id, view.id, makeChartLine(ids, hours))
  const { ids, hours } = chartLine(view.line)

  const setRow = (id: string, patch: Partial<SeriesOpts>) => {
    const rows = latest()?.opts?.chart?.rows ?? {}
    const row: SeriesOpts = { ...(rows[id] ?? {}), ...patch }
    for (const k of Object.keys(row) as (keyof SeriesOpts)[]) if (row[k] === undefined) delete row[k]
    set({ rows: { ...rows, [id]: row } })
  }
  const move = (i: number, dir: -1 | 1) => {
    const l = now()
    const next = [...l.ids]
    ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
    setLine(next, l.hours)
  }
  const remove = (id: string) => {
    const l = now()
    const rows = { ...(latest()?.opts?.chart?.rows ?? {}) }
    delete rows[id]
    setLine(l.ids.filter((x) => x !== id), l.hours)
    set({ rows })
  }
  // Swapping a sensor keeps its name and colour.
  const swap = (from: string, to: string) => {
    const l = now()
    if (l.ids.includes(to)) return
    const rows = { ...(latest()?.opts?.chart?.rows ?? {}) }
    rows[to] = rows[from] ?? {}
    delete rows[from]
    setLine(l.ids.map((x) => (x === from ? to : x)), l.hours)
    set({ rows })
    setEditing(to)
  }

  if (editing && ids.includes(editing)) {
    return <EntityRowEditor series entity={editing} row={c.rows?.[editing] ?? {}} onRow={(p) => setRow(editing, Object.fromEntries(Object.entries(p).filter(([k]) => k === 'name' || k === 'colour')))} onEntity={(to) => swap(editing, to)} onBack={() => setEditing(null)} />
  }

  const style = c.style ?? 'line'
  return (
    <CardSection icon={LineChart} title="Chart options" help="Time range, style, height, and each sensor’s name and colour.">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <span className={label}>Time range</span>
          <span role="radiogroup" aria-label="Time range" className="inline-flex w-fit flex-wrap rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border-strong)] p-0.5">
            {CHART_RANGES.map((r) => (
              <button key={r.h} type="button" role="radio" aria-checked={hours === r.h} onClick={() => setLine(now().ids, r.h)} className={seg(hours === r.h)}>
                {r.label}
              </button>
            ))}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={label}>Style</span>
          <span role="radiogroup" aria-label="Chart style" className="inline-flex w-fit rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border-strong)] p-0.5">
            {CHART_STYLES.map((s) => (
              <button key={s.v} type="button" role="radio" aria-checked={style === s.v} onClick={() => set({ style: s.v === 'line' ? undefined : s.v })} className={seg(style === s.v)}>
                {s.label}
              </button>
            ))}
          </span>
          <span className={ui.hint}>{CHART_STYLES.find((s) => s.v === style)?.about}</span>
        </div>

        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          {style !== 'spark' && (
            <label className="flex flex-col gap-1.5">
              <span className={label}>Height</span>
              <select value={c.height ?? ''} onChange={(e) => set({ height: e.target.value ? Number(e.target.value) : undefined })} className={cn(ui.select, 'h-10 w-44')}>
                <option value="">Fit the width</option>
                {[3, 4, 5, 6, 8, 10, 12, 14].map((n) => (
                  <option key={n} value={n}>
                    {n} lines
                  </option>
                ))}
              </select>
            </label>
          )}
          <Switch on={c.stats !== false} onFlip={() => set({ stats: c.stats === false ? undefined : false })} label={style === 'spark' ? 'Show the value' : 'Show min · max · now'} />
        </div>

        <CardList title="Sensors" count={ids.length} empty="Add sensors above: temperature, humidity, power, speed…">
          {ids.map((id, i) => {
            const e = entities[id]
            const row = c.rows?.[id] ?? {}
            const ha = String(e?.attributes.friendly_name ?? id)
            return (
              <div key={id} className={ROW}>
                <span className="t-raw h-1 w-6 shrink-0 rounded-full" style={{ background: seriesColour(row.colour, i) }} aria-hidden />
                <button type="button" onClick={() => setEditing(id)} className="min-w-0 flex-1 rounded-lg px-1 py-0.5 text-left outline-none hover:text-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
                  <span className={ROW_NAME}>{row.name ?? ha}</span>
                  <span className={ROW_ID}>{id}</span>
                </button>
                <StateChip e={e} />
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
                  <button type="button" className={cn(ui.icon, 'hover:text-[var(--t-red)]')} onClick={() => remove(id)} aria-label={`Remove ${ha}`}>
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

