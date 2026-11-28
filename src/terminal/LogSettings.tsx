// The history log card's own options in the card window (user 2026-11-18), in the same style as the other
// cards: how far back, which parts show, how many changes and in what order, hiding unavailable, and the
// entity as a row whose pencil opens the entity row editor in its short form (entity, name, colour).
import { Switch } from './Switch'
import { Pencil } from 'lucide-react'
import { CardList, CardSection, ROW, ROW_ID, ROW_NAME, StateChip } from './CardSection'
import { History } from 'lucide-react'
import { cardOpts } from './cardOpts'
import { useState } from 'react'
import { useHa } from '@/ha/store'
import type { SeriesOpts } from './chartOpts'
import { EntityRowEditor } from './EntityRowEditor'
import { LOG_RANGES, LOG_ROWS, logLine, makeLogLine, rangeLabel, type LogOpts } from './logOpts'
import { ui } from './settingsUi'
import { useTabs, type Tab, type TabView } from './tabs'

const label = ui.label
const seg = ui.seg
const group = ui.segGroup

export function LogSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const st = useTabs()
  const entities = useHa((s) => s.entities)
  const [editing, setEditing] = useState(false)
  const o: LogOpts = view.opts?.log ?? {}
  const l = logLine(view.line)
  // Read and save through cardOpts (always what's saved right now, so quick edits never overwrite each other).
  const { card: latest, set } = cardOpts(tab, view, 'log')
  if (!l) return null
  const setRow = (patch: Partial<SeriesOpts>) => {
    const row: SeriesOpts = { ...(latest()?.opts?.log?.row ?? {}), ...patch }
    for (const k of Object.keys(row) as (keyof SeriesOpts)[]) if (row[k] === undefined) delete row[k]
    set({ row })
  }
  if (editing)
    return <EntityRowEditor series entity={l.entity} row={o.row ?? {}} onRow={(p) => setRow(Object.fromEntries(Object.entries(p).filter(([k]) => k === 'name' || k === 'colour')))} onEntity={(to) => st.setViewLine(tab.id, view.id, makeLogLine(to, logLine(latest()?.line ?? view.line)?.hours ?? 24))} onBack={() => setEditing(false)} />

  const sw = (on: boolean, text: string, flip: () => void) => <Switch on={on} label={text} onFlip={flip} />
  const part = (k: 'header' | 'graph' | 'list' | 'durations', text: string) => sw(o[k] !== false, text, () => set({ [k]: o[k] === false ? undefined : false }))
  const e = entities[l.entity]
  const ha = String(e?.attributes.friendly_name ?? l.entity)
  const rows = o.rows ?? 14
  const c = o.row?.colour

  return (
    <CardSection icon={History} title="History log options" help="How far back, which parts show, and the entity’s name and colour.">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <span className={label}>How far back</span>
          <span role="radiogroup" aria-label="How far back" className={group}>
            {LOG_RANGES.map((h) => (
              <button key={h} type="button" role="radio" aria-checked={l.hours === h} onClick={() => st.setViewLine(tab.id, view.id, makeLogLine(logLine(latest()?.line ?? view.line)?.entity ?? l.entity, h))} className={seg(l.hours === h)}>
                {rangeLabel(h)}
              </button>
            ))}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={label}>Show</span>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {part('header', 'Name and count')}
            {part('graph', e && Number.isFinite(Number(e.state)) ? 'Chart' : 'Timeline')}
            {part('list', 'List of changes')}
            {o.list !== false && part('durations', 'How long each lasted')}
          </div>
        </div>

        {o.list !== false && (
          <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
            <div className="flex flex-col gap-1.5">
              <span className={label}>Changes listed</span>
              <span role="radiogroup" aria-label="How many changes to list" className={group}>
                {LOG_ROWS.map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={rows === n} onClick={() => set({ rows: n === 14 ? undefined : n })} className={seg(rows === n)}>
                    {n}
                  </button>
                ))}
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className={label}>Order</span>
              <span role="radiogroup" aria-label="Order" className={group}>
                <button type="button" role="radio" aria-checked={!o.oldestFirst} onClick={() => set({ oldestFirst: undefined })} className={seg(!o.oldestFirst)}>
                  Newest first
                </button>
                <button type="button" role="radio" aria-checked={!!o.oldestFirst} onClick={() => set({ oldestFirst: true })} className={seg(!!o.oldestFirst)}>
                  Oldest first
                </button>
              </span>
            </div>
          </div>
        )}
        <div>{sw(!!o.hideUnavailable, 'Leave out unavailable (e.g. while Home Assistant restarts)', () => set({ hideUnavailable: o.hideUnavailable ? undefined : true }))}</div>

        <CardList icon={History} title="Entity">
          <div className={ROW}>
            {c && c !== 'state' && <span className="t-raw h-1 w-6 shrink-0 rounded-full" style={{ background: `var(--t-${c})` }} aria-hidden />}
            <button type="button" onClick={() => setEditing(true)} className="min-w-0 flex-1 rounded-lg px-1 py-0.5 text-left outline-none hover:text-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
              <span className={ROW_NAME}>{o.row?.name ?? ha}</span>
              <span className={ROW_ID}>{l.entity}</span>
            </button>
            <StateChip e={e} />
            <button type="button" className={ui.icon} onClick={() => setEditing(true)} aria-label={`Edit ${ha}`} title="edit: name, colour, or swap the entity">
              <Pencil className="size-4" />
            </button>
          </div>
        </CardList>
      </div>
    </CardSection>
  )
}
