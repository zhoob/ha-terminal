// The live value card's own options in the card window (user 2026-11-18), in the same style as Glance, Camera
// and Chart: Row or Big number, how far back the trend starts, trend / brackets / footer switches, and the
// entity as a row whose pencil opens the entity row editor (name, icon, colour, last changed, tap).
import { LookPicker } from './LookPicker'
import { Switch } from './Switch'
import { Pencil } from 'lucide-react'
import { CardList, CardSection, ROW, ROW_ID, ROW_NAME, StateChip } from './CardSection'
import { Activity } from 'lucide-react'
import { cardOpts } from './cardOpts'
import { useState } from 'react'
import { useHa } from '@/ha/store'
import { EntityRowEditor } from './EntityRowEditor'
import { asciiIcon, type RowOpts } from './glanceIcons'
import { ui } from './settingsUi'
import { useTabs, type Tab, type TabView } from './tabs'
import { WATCH_HOURS, watchEntity, type WatchOpts } from './watchOpts'

const label = ui.label
const seg = ui.seg

export function WatchSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const st = useTabs()
  const entities = useHa((s) => s.entities)
  const [editing, setEditing] = useState(false)
  const w: WatchOpts = view.opts?.watch ?? {}
  const id = watchEntity(view.line)
  // Read and save through cardOpts (always what's saved right now, so quick edits never overwrite each other).
  const { card: latest, set } = cardOpts(tab, view, 'watch')
  const setRow = (patch: Partial<RowOpts>) => {
    const row: RowOpts = { ...(latest()?.opts?.watch?.row ?? {}), ...patch }
    for (const k of Object.keys(row) as (keyof RowOpts)[]) if (row[k] === undefined) delete row[k]
    set({ row })
  }

  if (!id) return null
  if (editing) return <EntityRowEditor entity={id} row={w.row ?? {}} onRow={setRow} onEntity={(to) => st.setViewLine(tab.id, view.id, `watch ${to}`)} onBack={() => setEditing(false)} />

  const big = w.style === 'big'
  const hours = w.hours ?? 6
  const sw = (on: boolean, text: string, hint: string, flip: () => void) => <Switch on={on} label={text} hint={hint} onFlip={flip} />
  const e = entities[id]
  const ha = String(e?.attributes.friendly_name ?? id)
  const row = w.row ?? {}
  return (
    <CardSection icon={Activity} title="Live value options" help="Modern or ASCII, the trend, and the entity’s name, icon and tap.">
      <div className="flex flex-col gap-5">
        <LookPicker
          modern={w.look === 'modern'}
          onChange={(m) => set({ look: m ? 'modern' : undefined })}
          modernHint="Its name, a big number and a smooth trend line, in the clean style of the media card."
          asciiHint="The terminal’s own look: one row with a sparkline, or a big number."
        />
        {w.look !== 'modern' && (
        <div className="flex flex-col gap-1.5">
          <span className={label}>Style</span>
          <span role="radiogroup" aria-label="Style" className={ui.segGroup}>
            <button type="button" role="radio" aria-checked={!big} onClick={() => set({ style: undefined })} className={seg(!big)}>
              Row
            </button>
            <button type="button" role="radio" aria-checked={big} onClick={() => set({ style: 'big' })} className={seg(big)}>
              Big number
            </button>
          </span>
          <span className={ui.hint}>{big ? 'One large value with its name above and the trend below. Good for a wall panel.' : 'One terminal line: name, value, and a sparkline under it.'}</span>
        </div>
        )}

        <div className="flex flex-col gap-1.5">
          <span className={label}>Trend starts</span>
          <span role="radiogroup" aria-label="How far back the trend starts" className="inline-flex w-fit flex-wrap rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border-strong)] p-0.5">
            {WATCH_HOURS.map((h) => (
              <button key={h} type="button" role="radio" aria-checked={hours === h} onClick={() => set({ hours: h === 6 ? undefined : h })} className={seg(hours === h)}>
                {h}h ago
              </button>
            ))}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {sw(w.trend !== false, 'Show the trend', `The last ${hours}h, then each new value as it arrives.`, () => set({ trend: w.trend === false ? undefined : false }))}
          {big && w.look !== 'modern' && sw(!!w.brackets, 'Corner brackets', 'A frame like the camera HUD.', () => set({ brackets: w.brackets ? undefined : true }))}
          {sw(w.footer ?? !big, 'Show the footer', 'The small "last 6h, then live" line underneath.', () => set({ footer: !(w.footer ?? !big) }))}
        </div>

        <CardList icon={Activity} title="Entity">
          <div className={ROW}>
            <span className="w-10 shrink-0 text-center font-[family-name:var(--t-font)] text-[15px] font-semibold text-[var(--t-text)]" aria-hidden>
              {row.icon && row.icon !== 'auto' ? row.icon : row.icon === 'auto' ? asciiIcon(id, e) : '·'}
            </span>
            <button type="button" onClick={() => setEditing(true)} className="min-w-0 flex-1 rounded-lg px-1 py-0.5 text-left outline-none hover:text-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
              <span className={ROW_NAME}>{row.name ?? ha}</span>
              <span className={ROW_ID}>{id}</span>
            </button>
            <StateChip e={e} />
            <button type="button" className={ui.icon} onClick={() => setEditing(true)} aria-label={`Edit ${ha}`} title="edit: name, icon, colour, tap">
              <Pencil className="size-4" />
            </button>
          </div>
          <span className="px-1 pt-0.5 text-[13px] text-[var(--t-muted)]">The pencil sets its name, icon, colour, and what tapping the value does.</span>
        </CardList>
      </div>
    </CardSection>
  )
}
