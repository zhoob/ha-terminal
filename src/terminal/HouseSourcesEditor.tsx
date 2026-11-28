// "Which entities these use": one dropdown per house reading (weather, door, temperature, humidity),
// shown in Settings → Status bar and Settings → Command line, so they always agree.
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { SOURCES, autoSource, candidates, useHouseSources, type SourceKey } from './houseSources'
import { formatValue } from './topLayout'
import { ui } from './settingsUi'

const field = `min-w-0 ${ui.input}`
const SECTION = ui.label

/** bare: without its own heading and intro (inside a section that has them). */
export function HouseSourcesEditor({ bare }: { bare?: boolean } = {}) {
  const entities = useHa((s) => s.entities)
  const { picks, doorName, pick, setDoorName } = useHouseSources()
  const nameOf = (id?: string) => (id ? String(entities[id]?.attributes.friendly_name ?? id) : '')
  return (
    <div className="flex flex-col gap-2">
      {!bare && (
        <>
          <div className={SECTION}>Which of your entities these use</div>
          <p className={ui.hint}>Used by the status bar, the command line and commands like cam, net and temp. “Automatic” picks the best match in your Home Assistant.</p>
        </>
      )}
      <div className="grid grid-cols-1 gap-x-4 gap-y-2 md:grid-cols-[max-content_minmax(0,1fr)]">
        {(Object.keys(SOURCES) as SourceKey[]).map((k) => {
          const list = candidates(k, entities)
          const auto = autoSource(k, entities)
          const current = picks[k] ?? ''
          const shownId = current === '-' ? undefined : current && entities[current] ? current : auto
          const v = shownId ? formatValue(entities[shownId]) : null
          return (
            <label key={k} className="contents">
              <span className="pt-1 text-[var(--t-text)]">
                {SOURCES[k].label} <span className="block text-[11px] text-[var(--t-dim)]">{SOURCES[k].about}</span>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <select value={current} onChange={(e) => pick(k, e.target.value)} aria-label={`${SOURCES[k].label}: which entity`} className={cn(field, 'max-w-full flex-1')}>
                  <option value="">{auto ? `Automatic: ${nameOf(auto)}` : 'Automatic: none found in Home Assistant'}</option>
                  <option value="-">Don’t show</option>
                  {list.map((e) => (
                    <option key={e.entity_id} value={e.entity_id}>
                      {nameOf(e.entity_id)} · {e.entity_id}
                    </option>
                  ))}
                </select>
                {v && <span className={cn('text-[12px]', v.tone)}>now {v.text}</span>}
              </span>
            </label>
          )
        })}
        <label className="contents">
          <span className="pt-1 text-[var(--t-text)]">
            Door is called <span className="block text-[11px] text-[var(--t-dim)]">e.g. door, garage, back door</span>
          </span>
          <input key={doorName} defaultValue={doorName} onBlur={(e) => setDoorName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} aria-label="What to call the door" className={cn(field, 'w-48')} />
        </label>
      </div>
    </div>
  )
}
