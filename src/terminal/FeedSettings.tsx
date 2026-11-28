// The alert feed card's own options in the card window (user 2026-11-18), in the same style as the other cards:
// how many, which kinds (problems, warnings, info, good news) and which of your alert rules, how the time shows,
// order, marks, and what it says when there's nothing. The rules themselves live in Settings → Alerts.
import { Switch } from './Switch'
import { cn } from '@/lib/utils'
import { CardSection } from './CardSection'
import { Bell } from 'lucide-react'
import { cardOpts } from './cardOpts'
import { useHa } from '@/ha/store'
import { useAlertRules } from './alerts'
import { FEED_LEVELS, FEED_MAX, type FeedLevel, type FeedOpts } from './feedOpts'
import { LiveInput } from './LiveInput'
import { ui } from './settingsUi'
import type { Tab, TabView } from './tabs'

const label = ui.label
const seg = ui.seg
const group = ui.segGroup
const chip = ui.chipToggle

export function FeedSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const entities = useHa((s) => s.entities)
  const rules = useAlertRules((s) => s.rules)
  const system = useAlertRules((s) => s.system)
  const o: FeedOpts = view.opts?.feed ?? {}
  // Read and save through cardOpts (always what's saved right now, so quick edits never overwrite each other).
  const { opts: latest, set } = cardOpts(tab, view, 'feed')
  // A list filter: undefined means everything. Turning one off from "everything" keeps the rest.
  const flip = <K,>(all: K[], now: K[] | undefined, x: K): K[] | undefined => {
    const base = now ?? all
    const next = base.includes(x) ? base.filter((y) => y !== x) : [...base, x]
    return next.length === all.length ? undefined : next
  }
  const sources = [
    ...rules.map((r) => ({ id: r.id, name: r.message?.trim() || `${String(entities[r.entity]?.attributes.friendly_name ?? r.entity)} ${r.trigger}`, off: !r.enabled })),
    ...system.map((s) => ({ id: s.id, name: s.label, off: !s.enabled })),
  ]
  const levels = FEED_LEVELS.map((l) => l.v)
  const sw = (on: boolean, text: string, flipIt: () => void) => <Switch on={on} label={text} onFlip={flipIt} />
  const time = o.time ?? 'clock'

  return (
    <CardSection icon={Bell} title="Alert feed options" help="How many alerts, which kinds and rules, and how time shows.">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <span className={label}>At most</span>
            <span role="radiogroup" aria-label="At most this many alerts" className={group}>
              <button type="button" role="radio" aria-checked={o.max === undefined} onClick={() => set({ max: undefined })} className={seg(o.max === undefined)}>
                All
              </button>
              {FEED_MAX.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={o.max === n} onClick={() => set({ max: n })} className={seg(o.max === n)}>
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

        <div className="flex flex-col gap-1.5">
          <span className={label}>Kinds</span>
          <div className="flex flex-wrap gap-2">
            {FEED_LEVELS.map((l) => {
              const on = !o.levels || o.levels.includes(l.v)
              return (
                <button key={l.v} type="button" aria-pressed={on} onClick={() => set({ levels: flip<FeedLevel>(levels, latest().levels, l.v) })} className={cn(chip(on), 'font-[family-name:var(--t-font)]')}>
                  {l.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={label}>From these alerts</span>
          <div className="flex flex-wrap gap-2">
            {sources.map((s) => {
              const on = !o.hide?.includes(s.id)
              return (
                <button key={s.id} type="button" aria-pressed={on} onClick={() => {
                    const was = latest().hide ?? []
                    const hide = was.includes(s.id) ? was.filter((x) => x !== s.id) : [...was, s.id]
                    set({ hide: hide.length ? hide : undefined })
                  }} title={s.off ? 'this alert is switched off in Settings → Alerts' : undefined} className={cn(chip(on), s.off && 'opacity-50')}>
                  {s.name}
                </button>
              )
            })}
          </div>
          <span className={ui.hint}>All of them unless you turn some off. Add or change alerts in Settings → Alerts; faded ones are switched off there.</span>
        </div>

        <div className="flex flex-wrap items-end gap-x-6 gap-y-4 border-t border-[var(--t-border)] pt-4">
          <div className="flex flex-col gap-1.5">
            <span className={label}>Time</span>
            <span role="radiogroup" aria-label="Time" className={group}>
              {(['clock', 'ago', 'none'] as const).map((t) => (
                <button key={t} type="button" role="radio" aria-checked={time === t} onClick={() => set({ time: t === 'clock' ? undefined : t })} className={seg(time === t)}>
                  {t === 'clock' ? '17:42:05' : t === 'ago' ? '3m ago' : 'None'}
                </button>
              ))}
            </span>
          </div>
          <div className="pb-0.5">{sw(o.marks !== false, 'Marks ✗ ! · ✓', () => set({ marks: o.marks === false ? undefined : false }))}</div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className={label}>When there’s nothing</span>
          <LiveInput value={o.empty ?? ''} onValue={(v) => set({ empty: v.trim() ? v : undefined })} placeholder="No alerts yet" className={cn(ui.input, 'h-10 w-full')} />
        </label>
      </div>
    </CardSection>
  )
}
