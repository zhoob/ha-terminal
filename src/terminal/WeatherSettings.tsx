// The weather card's own options in the card window (user 2026-11-18), like Home Assistant's weather forecast
// card: name, show the current weather and which readings under it, forecast daily / hourly / none, how many,
// list or columns, ASCII pictures and the chance of rain.
import { LookPicker } from './LookPicker'
import { Switch } from './Switch'
import { useHa } from '@/ha/store'
import { CardSection } from './CardSection'
import { CloudSun } from 'lucide-react'
import { cardOpts } from './cardOpts'
import { cn } from '@/lib/utils'
import { LiveInput } from './LiveInput'
import { ui } from './settingsUi'
import type { Tab, TabView } from './tabs'
import { WEATHER_EXTRAS, hasHourly, type WeatherExtra, type WeatherOpts } from './weatherOpts'

const label = ui.label
const seg = ui.seg
const group = ui.segGroup

export function WeatherSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const id = view.line.split(/\s+/).find((a) => a.startsWith('weather.'))
  const e = useHa((s) => (id ? s.entities[id] : undefined))
  const o: WeatherOpts = view.opts?.weather ?? {}
  // Read and save through cardOpts (always what's saved right now, so quick edits never overwrite each other).
  const { card: latest, set } = cardOpts(tab, view, 'weather')
  const sw = (on: boolean, text: string, flip: () => void) => <Switch on={on} label={text} onFlip={flip} />
  const kind = o.forecast ?? 'daily'
  const hourlyOk = hasHourly(e?.attributes.supported_features)
  const counts = kind === 'hourly' ? [4, 6, 8, 12, 24] : [3, 5, 7]
  const count = o.count ?? (kind === 'hourly' ? 8 : 7)
  const extras = o.extras ?? ['humidity']
  const flipExtra = (x: WeatherExtra) => {
    const was = latest()?.opts?.weather?.extras ?? ['humidity']
    const next = was.includes(x) ? was.filter((y) => y !== x) : WEATHER_EXTRAS.map((w) => w.v).filter((v) => v === x || was.includes(v))
    set({ extras: next.length === 1 && next[0] === 'humidity' ? undefined : next })
  }
  const has = (k: string) => e?.attributes[k] !== undefined

  return (
    <CardSection icon={CloudSun} title="Weather options" help="Modern or ASCII, the current weather, the forecast and its layout.">
      <div className="flex flex-col gap-5">
        <LookPicker
          modern={o.look === 'modern'}
          onChange={(m) => set({ look: m ? 'modern' : undefined })}
          modernHint="Real weather icons, a big temperature and forecast tiles or rows, in the clean style of the media card."
          asciiHint="The terminal’s own look: ASCII weather pictures in its font and colours."
        />
        <div className="flex flex-col gap-3">
          {sw(o.current !== false, 'Show the current weather', () => set({ current: o.current === false ? undefined : false }))}
          {o.current !== false && (
            <>
              <label className="flex flex-col gap-1.5">
                <span className={label}>Name</span>
                <LiveInput value={o.name ?? ''} onValue={(v) => set({ name: v.trim() ? v : undefined })} placeholder={String(e?.attributes.friendly_name ?? 'Home')} className={cn(ui.input, 'h-10 w-full')} />
              </label>
              <div className="flex flex-col gap-1.5">
                <span className={label}>Readings under it</span>
                <div className="flex flex-wrap gap-2">
                  {WEATHER_EXTRAS.map((x) => {
                    const on = extras.includes(x.v)
                    const avail = x.v === 'humidity' ? has('humidity') : x.v === 'wind' ? has('wind_speed') : x.v === 'feels' ? has('apparent_temperature') : x.v === 'pressure' ? has('pressure') : has('uv_index')
                    return (
                      <button
                        key={x.v}
                        type="button"
                        aria-pressed={on}
                        onClick={() => flipExtra(x.v)}
                        title={avail ? undefined : 'this weather service doesn’t give this'}
                        className={cn('h-8 rounded-full border px-3 text-[13.5px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', on ? 'border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_14%,transparent)] text-[var(--t-text)]' : 'border-[var(--t-border-strong)] text-[var(--t-muted)] hover:text-[var(--t-text)]', !avail && 'opacity-50')}
                      >
                        {x.label}
                      </button>
                    )
                  })}
                </div>
                <span className={ui.hint}>Faded ones aren’t given by this weather service.</span>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col gap-1.5 border-t border-[var(--t-border)] pt-4">
          <span className={label}>Forecast</span>
          <span role="radiogroup" aria-label="Forecast" className={group}>
            {(['daily', 'hourly', 'none'] as const).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} disabled={k === 'hourly' && !hourlyOk && kind !== 'hourly'} onClick={() => set({ forecast: k === 'daily' ? undefined : k, count: undefined })} className={seg(kind === k)}>
                {k === 'daily' ? 'Daily' : k === 'hourly' ? 'Hourly' : 'None'}
              </button>
            ))}
          </span>
          {!hourlyOk && <span className={ui.hint}>This weather service has no hourly forecast. Pick one that does above to use it.</span>}
        </div>

        {kind !== 'none' && (
          <>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
              <div className="flex flex-col gap-1.5">
                <span className={label}>{kind === 'hourly' ? 'Hours' : 'Days'}</span>
                <span role="radiogroup" aria-label={kind === 'hourly' ? 'Hours' : 'Days'} className={group}>
                  {counts.map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={count === n} onClick={() => set({ count: n === (kind === 'hourly' ? 8 : 7) ? undefined : n })} className={seg(count === n)}>
                      {n}
                    </button>
                  ))}
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className={label}>Layout</span>
                <span role="radiogroup" aria-label="Layout" className={group}>
                  <button type="button" role="radio" aria-checked={o.layout !== 'columns'} onClick={() => set({ layout: undefined })} className={seg(o.layout !== 'columns')}>
                    List
                  </button>
                  <button type="button" role="radio" aria-checked={o.layout === 'columns'} onClick={() => set({ layout: 'columns' })} className={seg(o.layout === 'columns')}>
                    Columns
                  </button>
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {sw(o.icons !== false, 'Weather pictures', () => set({ icons: o.icons === false ? undefined : false }))}
              {sw(o.rain !== false, 'Chance of rain', () => set({ rain: o.rain === false ? undefined : false }))}
            </div>
          </>
        )}
      </div>
    </CardSection>
  )
}
