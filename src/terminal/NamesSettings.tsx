// Settings → Command line → "Rooms and names": where the names you type (cd living-room, on kettle)
// come from, with a live list of the rooms and how many things each has.
import { RefreshCw } from 'lucide-react'
import { useHa } from '@/ha/store'
import { autoSource, configCoverage, rooms, targets, useRegistry, type NameSource } from './registry'
import { ui } from './settingsUi'

const SECTION = ui.label
const OPTIONS: { v: NameSource; label: string; about: string }[] = [
  { v: 'auto', label: 'Automatic', about: 'Home Assistant’s areas, unless this app was set up by hand for this home.' },
  { v: 'areas', label: 'Home Assistant areas', about: 'One room per area; things keep the names you gave them in Home Assistant.' },
  { v: 'config', label: 'This app’s setup file', about: 'The rooms and short names written in the app’s own config.' },
]

/** bare: without its own heading (inside a section that has one). */
export function NamesSettings({ bare }: { bare?: boolean } = {}) {
  const { choice, using, note, choose, reread } = useRegistry()
  useRegistry((s) => s.version) // re-render when the names change
  const states = useHa((s) => s.entities)
  const cover = Math.round(configCoverage(states) * 100)
  const loose = targets.filter((t) => !t.room && t.kind !== 'sensor' && t.kind !== 'scene').length
  return (
    <div className="flex flex-col gap-2">
      {!bare && <div className={SECTION}>Rooms and names</div>}
      <p className={ui.hint}>
        The names you type: <span className="text-[var(--t-cyan)]">cd living-room</span>, <span className="text-[var(--t-cyan)]">on ceiling</span>, <span className="text-[var(--t-cyan)]">dim kitchen/pendant 40</span>.
      </p>
      <div className={ui.segGroup} role="radiogroup" aria-label="Where names come from">
        {OPTIONS.map((o) => (
          <button key={o.v} type="button" role="radio" aria-checked={choice === o.v} onClick={() => choose(o.v)} title={o.about} className={ui.seg(choice === o.v)}>
            {o.label}
          </button>
        ))}
        {using === 'areas' && (
          <button type="button" onClick={reread} className={ui.btn} title="after adding or renaming areas in Home Assistant">
            <RefreshCw className="size-3.5" /> Read areas again
          </button>
        )}
      </div>
      <p className={ui.hint}>
        {OPTIONS.find((o) => o.v === choice)!.about}
        {choice === 'auto' && <> Right now: <b className="text-[var(--t-text)]">{autoSource(states) === 'areas' ? 'areas' : 'the setup file'}</b> ({cover}% of the setup file’s entities are in this Home Assistant).</>}
      </p>
      {note && <p className="text-[12px] text-[var(--t-amber)]">{note}</p>}
      <div className="flex flex-wrap gap-1.5">
        {rooms.map((r) => (
          <span key={r.slug} className="rounded-[var(--t-radius)] border border-[var(--t-border)] px-2 py-0.5 text-[12px]">
            <span className="text-[var(--t-violet)]">{r.slug}/</span> <span className="text-[var(--t-dim)]">{targets.filter((t) => t.room === r.slug).length}</span>
          </span>
        ))}
        {!rooms.length && <span className="text-[12px] text-[var(--t-dim)]">no rooms: give your devices areas in Home Assistant</span>}
        {loose > 0 && <span className="rounded-[var(--t-radius)] border border-dashed border-[var(--t-border)] px-2 py-0.5 text-[12px] text-[var(--t-dim)]">{loose} without a room</span>}
      </div>
    </div>
  )
}
