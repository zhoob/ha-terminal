// The power use card's own options in the card window (user 2026-11-19), in the same style as the other cards:
// live or today, at most how many, leave out idle or offline sensors, costs, the notes, and which sensors (live)
// or Energy-settings devices (today) it shows. Everything is read from Home Assistant.
import { Switch } from './Switch'
import { ui } from './settingsUi'
import { useEffect, useState } from 'react'
import { CardSection } from './CardSection'
import { Zap } from 'lucide-react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { cardOpts } from './cardOpts'
import { POWER_MAX, powerSensorIds } from './powerOpts'
import { useTabs, type Tab, type TabView } from './tabs'

const label = ui.label
const seg = ui.seg
const group = ui.segGroup
const chip = (on: boolean) => cn(ui.chipToggle(on), !on && 'line-through')

/** The devices in Home Assistant's Energy settings (for "today"). */
function useEnergyDevices() {
  const conn = useHa((s) => s.connection)
  const [devices, setDevices] = useState<{ id: string; name?: string }[]>([])
  useEffect(() => {
    if (!conn) return
    conn
      .sendMessagePromise<{ device_consumption?: { stat_consumption: string; name?: string }[] } | null>({ type: 'energy/get_prefs' })
      .then((p) => setDevices((p?.device_consumption ?? []).map((d) => ({ id: d.stat_consumption, name: d.name }))))
      .catch(() => setDevices([]))
  }, [conn])
  return devices
}

export function PowerSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const st = useTabs()
  const entities = useHa((s) => s.entities)
  const devices = useEnergyDevices()
  const { opts: latest, set } = cardOpts(tab, view, 'power')
  const o = view.opts?.power ?? {}
  const today = /\btoday\b/.test(view.line)
  const sw = (on: boolean, text: string, hint: string, flip: () => void) => <Switch on={on} label={text} hint={hint} onFlip={flip} />
  const name = (id: string, given?: string) => given ?? String(entities[id]?.attributes.friendly_name ?? id)
  const list = today ? devices.map((d) => ({ id: d.id, name: name(d.id, d.name) })) : powerSensorIds(entities).map((id) => ({ id, name: name(id) }))
  const toggle = (id: string) => {
    const was = latest().hide ?? []
    const hide = was.includes(id) ? was.filter((x) => x !== id) : [...was, id]
    set({ hide: hide.length ? hide : undefined })
  }

  return (
    <CardSection icon={Zap} title="Power use options" help="Live watts or today’s kWh, which ones, and costs.">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <span className={label}>Shows</span>
            <span role="radiogroup" aria-label="Shows" className={group}>
              <button type="button" role="radio" aria-checked={!today} onClick={() => st.setViewLine(tab.id, view.id, 'power')} className={seg(!today)}>
                Live watts
              </button>
              <button type="button" role="radio" aria-checked={today} onClick={() => st.setViewLine(tab.id, view.id, 'power today')} className={seg(today)}>
                Today’s kWh
              </button>
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className={label}>At most</span>
            <span role="radiogroup" aria-label="At most this many" className={group}>
              <button type="button" role="radio" aria-checked={o.max === undefined} onClick={() => set({ max: undefined })} className={seg(o.max === undefined)}>
                All
              </button>
              {POWER_MAX.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={o.max === n} onClick={() => set({ max: n })} className={seg(o.max === n)}>
                  {n}
                </button>
              ))}
            </span>
          </div>
        </div>
        <span className="-mt-3 text-[13px] text-[var(--t-muted)]">{today ? 'The grid and the devices in Home Assistant’s Energy settings, with today’s kWh and cost.' : 'Every power sensor in Home Assistant, biggest first, with what it costs per hour.'}</span>

        <div className="flex flex-col gap-2">
          {!today && sw(!!o.idle, 'Only what’s using power', 'Leave out sensors reading 0 W right now.', () => set({ idle: o.idle ? undefined : true }))}
          {!today && sw(!o.offline, 'Show offline ones', 'Sensors that aren’t reporting, in red.', () => set({ offline: o.offline ? undefined : true }))}
          {sw(o.cost !== false, 'Show costs', 'Uses the price in Home Assistant’s Energy settings.', () => set({ cost: o.cost === false ? undefined : false }))}
          {sw(o.notes !== false, 'Show the notes', 'The small lines saying where the numbers come from.', () => set({ notes: o.notes === false ? undefined : false }))}
        </div>

        <div className="flex flex-col gap-1.5 border-t border-[var(--t-border)] pt-4">
          <span className={label}>{today ? 'Devices' : 'Sensors'}</span>
          {list.length ? (
            <div className="flex flex-wrap gap-2">
              {list.map((x) => {
                const on = !o.hide?.includes(x.id)
                return (
                  <button key={x.id} type="button" aria-pressed={on} onClick={() => toggle(x.id)} title={x.id} className={chip(on)}>
                    {x.name}
                  </button>
                )
              })}
            </div>
          ) : (
            <span className="text-[13.5px] text-[var(--t-muted)]">{today ? 'No devices in Home Assistant’s Energy settings yet (Settings → Dashboards → Energy).' : 'No power sensors in Home Assistant yet. Smart plugs and energy meters usually add them.'}</span>
          )}
          {list.length > 0 && <span className={ui.hint}>Tap one to leave it out. New ones show up by themselves.</span>}
        </div>
      </div>
    </CardSection>
  )
}
