// The health check card's own options in the card window (user 2026-11-18), in the same style as the other cards:
// only what needs a look, a one-line summary, hints, which sections, and your own limits for low battery, disk,
// backup age and internet speed. Everything is still found in Home Assistant itself.
import { Switch } from './Switch'
import { ui } from './settingsUi'
import { useHa } from '@/ha/store'
import { CardSection } from './CardSection'
import { HeartPulse } from 'lucide-react'
import { cardOpts } from './cardOpts'
import { LIMITS, SECTIONS, diagnose } from './doctorChecks'
import { LIMIT_CHOICES, type DoctorOpts } from './doctorOpts'
import { useTabs, type Tab, type TabView } from './tabs'

const TITLES: Record<string, string> = { 'home assistant': 'Home Assistant', backups: 'Backups', 'z-wave': 'Z-Wave', batteries: 'Batteries', 'your devices': 'Your devices', network: 'Network' }
const label = ui.label
const seg = ui.seg
const group = ui.segGroup
const chip = ui.chipToggle

export function DoctorSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const st = useTabs()
  const entities = useHa((s) => s.entities)
  const o: DoctorOpts = view.opts?.doctor ?? {}
  const quiet = /\s-q\b/.test(view.line)
  // Read and save through cardOpts (always what's saved right now, so quick edits never overwrite each other).
  const { opts: latest, set } = cardOpts(tab, view, 'doctor')
  const sw = (on: boolean, text: string, hint: string, flip: () => void) => <Switch on={on} label={text} hint={hint} onFlip={flip} />
  // Only the sections your Home Assistant can fill.
  const present = new Set(diagnose(entities).map((s) => s.title))
  const sections = SECTIONS.filter((s) => present.has(s))

  return (
    <CardSection icon={HeartPulse} title="Health check options" help="Which checks show, how much detail, and when to warn.">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          {sw(quiet, 'Only what needs a look', 'Problems and warnings; everything fine is left out.', () => st.setViewLine(tab.id, view.id, quiet ? 'doctor' : 'doctor -q'))}
          {sw(!!o.summary, 'One-line summary', 'Just “✗ 3 problems · 2 warnings”, for a dock or a small card.', () => set({ summary: o.summary ? undefined : true }))}
          {!o.summary && sw(o.hints !== false, 'Hints', 'What to do about each one, under it.', () => set({ hints: o.hints === false ? undefined : false }))}
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={label}>Sections</span>
          <div className="flex flex-wrap gap-2">
            {sections.map((s) => {
              const on = !o.hide?.includes(s)
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    const was = latest().hide ?? []
                    const hide = was.includes(s) ? was.filter((x) => x !== s) : [...was, s]
                    set({ hide: hide.length ? hide : undefined })
                  }}
                  className={chip(on)}
                >
                  {TITLES[s] ?? s}
                </button>
              )
            })}
          </div>
          <span className={ui.hint}>Only what your Home Assistant has: backups, Z-Wave, batteries and so on show up once their sensors exist.</span>
        </div>

        <div className="flex flex-col gap-4 border-t border-[var(--t-border)] pt-4">
          <span className={label}>When to warn</span>
          {LIMIT_CHOICES.map((c) => {
            const cur = o.limits?.[c.k] ?? LIMITS[c.k]
            return (
              <div key={c.k} className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <span className="w-44 text-[14px] text-[var(--t-text)]">{c.label}</span>
                <span role="radiogroup" aria-label={c.label} className={group}>
                  {c.values.map((v) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={cur === v}
                      onClick={() => {
                        const limits = { ...(latest().limits ?? {}), [c.k]: v }
                        if (v === LIMITS[c.k]) delete limits[c.k]
                        set({ limits: Object.keys(limits).length ? limits : undefined })
                      }}
                      className={seg(cur === v)}
                    >
                      {c.k === 'backupMaxAgeHours' && v >= 48 ? `${v / 24}d` : `${v}${c.unit}`}
                    </button>
                  ))}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </CardSection>
  )
}
