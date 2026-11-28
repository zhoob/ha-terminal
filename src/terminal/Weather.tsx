// The weather card (and the `weather` command): the current weather, then a daily or hourly forecast as a
// list or as columns, with ASCII condition pictures. Options (opts.weather, see weatherOpts.ts) come from the
// card window; the command uses the defaults. Works with any weather entity in Home Assistant.
import { Cloud, CloudFog, CloudHail, CloudLightning, CloudRain, CloudRainWind, CloudSnow, CloudSun, Moon, Snowflake, Sun, TriangleAlert, Wind } from 'lucide-react'
import { useContentAlign } from './contentAlign'
import { dashboard } from '@/config/dashboard.config'
import { useHaSelect } from '@/ha/store'
import { useForecast, type ForecastDay } from '@/ha/useData'
import { cn } from '@/lib/utils'
import { sourceId, useHouseSources } from './houseSources'
import { Err } from './Out'
import { T } from './theme'
import { hasHourly, wx, type WeatherOpts } from './weatherOpts'

/** Real icons for Home Assistant's weather conditions (the Modern look). */
const WX_ICON: Record<string, typeof Sun> = {
  sunny: Sun,
  'clear-night': Moon,
  partlycloudy: CloudSun,
  cloudy: Cloud,
  fog: CloudFog,
  rainy: CloudRain,
  pouring: CloudRainWind,
  snowy: Snowflake,
  'snowy-rainy': CloudSnow,
  hail: CloudHail,
  lightning: CloudLightning,
  'lightning-rainy': CloudLightning,
  windy: Wind,
  'windy-variant': Wind,
  exceptional: TriangleAlert,
}

const round = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : null)

export function Weather({ entity, opts = {} }: { entity?: string; opts?: WeatherOpts }) {
  const panel = dashboard.panels.find((p) => p.type === 'calendar')
  const picks = useHouseSources((s) => s.picks)
  const { id, w } = useHaSelect((entities) => {
    const id = entity ?? sourceId('weather', entities, picks) ?? Object.keys(entities).find((k) => k.startsWith('weather.'))
    return { id, w: id ? entities[id] : undefined }
  })
  const kind = opts.forecast ?? 'daily'
  const hourly = kind === 'hourly'
  const source = entity ?? (panel?.type === 'calendar' && panel.forecast ? panel.forecast : id)
  const forecast = useForecast(kind === 'none' ? undefined : source, hourly ? 'hourly' : 'daily')
  const place = useContentAlign()
  const mid = place === 'center'
  const end = place === 'end'
  if (!id) return <Err>no weather entity in Home Assistant</Err>

  const icons = opts.icons !== false
  const rain = opts.rain !== false
  const count = opts.count ?? (hourly ? 8 : 7)
  const days = forecast.slice(0, count)
  const a = w?.attributes ?? {}
  const unit = String(a.temperature_unit ?? '°').replace(/^°[CF]$/, '°')
  const extras = (opts.extras ?? ['humidity'])
    .map((x) => {
      if (x === 'humidity' && round(a.humidity) !== null) return `humidity ${round(a.humidity)}%`
      if (x === 'wind' && round(a.wind_speed) !== null) return `wind ${round(a.wind_speed)} ${String(a.wind_speed_unit ?? '')}`.trim()
      if (x === 'feels' && round(a.apparent_temperature) !== null) return `feels like ${round(a.apparent_temperature)}${unit}`
      if (x === 'pressure' && round(a.pressure) !== null) return `pressure ${round(a.pressure)} ${String(a.pressure_unit ?? '')}`.trim()
      if (x === 'uv' && a.uv_index !== undefined) return `uv ${String(a.uv_index)}`
      return null
    })
    .filter(Boolean)
  const when = (f: ForecastDay) => {
    const d = new Date(f.datetime)
    return hourly ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) : d.toLocaleDateString([], { weekday: 'short' }).toLowerCase()
  }
  const chance = (f: ForecastDay) => (rain && typeof f.precipitation_probability === 'number' ? `${Math.round(f.precipitation_probability)}%` : '')
  const now = w ? wx(w.state) : null
  // Centred or right (the card's Position): the current weather and the list line up the same way, so it sits with
  // centred cards around it even when it fills a narrow dock.

  // Modern look (user 2026-11-28: like the media card's): sans, real icons, a big temperature, forecast tiles or rows.
  if (opts.look === 'modern') {
    const Icon = (c: string, size: string) => {
      const I = WX_ICON[c] ?? Cloud
      return <I className={cn(size, 'shrink-0')} style={{ color: wx(c).tone }} strokeWidth={1.75} aria-hidden />
    }
    return (
      <div className={cn('flex min-w-0 flex-col gap-4 font-sans', mid && 'items-center text-center', end && 'items-end text-right')}>
        {opts.current !== false && w && now && (
          <div className={cn('flex min-w-0 items-center gap-4', end && 'flex-row-reverse')}>
            {icons && Icon(w.state, 'size-12')}
            <div className={cn('flex min-w-0 flex-col', mid && 'items-center', end && 'items-end')}>
              <div className="flex items-baseline gap-2">
                <span className="text-[2.6rem] leading-none font-semibold text-[var(--t-text)] tabular-nums">
                  {round(a.temperature) ?? '–'}
                  {unit}
                </span>
                <span className="text-[15px] text-[var(--t-muted)] first-letter:uppercase">{now.word}</span>
              </div>
              <span className="mt-1 truncate text-[13px] text-[var(--t-muted)]">{[opts.name?.trim() || String(a.friendly_name ?? id), ...extras].join(' · ')}</span>
            </div>
          </div>
        )}
        {kind !== 'none' && hourly && !forecast.length && !hasHourly(a.supported_features) && <span className="text-[13px] text-[var(--t-muted)]">This weather service has no hourly forecast. Try another, or daily.</span>}
        {kind !== 'none' &&
          (opts.layout === 'columns' ? (
            <div className="grid w-full gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.max(1, days.length)}, minmax(0, 1fr))` }}>
              {days.map((f) => (
                <div key={f.datetime} title={wx(f.condition).word} className="flex min-w-0 flex-col items-center gap-1.5 rounded-[calc(var(--t-radius)+2px)] bg-[color-mix(in_oklab,var(--t-text)_5%,transparent)] px-1 py-2.5">
                  <span className="text-[12px] font-medium text-[var(--t-muted)] first-letter:uppercase">{when(f)}</span>
                  {icons && Icon(f.condition, 'size-6')}
                  <span className="text-[15px] font-semibold text-[var(--t-text)] tabular-nums">{Math.round(f.temperature)}°</span>
                  {f.templow !== undefined && <span className="-mt-1 text-[12.5px] text-[var(--t-muted)] tabular-nums">{Math.round(f.templow)}°</span>}
                  {chance(f) && <span className="text-[11.5px] text-[var(--t-cyan)] tabular-nums">{chance(f)}</span>}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex w-full min-w-0 max-w-md flex-col self-stretch">
              {days.map((f) => (
                <div key={f.datetime} className="flex min-w-0 items-center gap-3 border-t border-[color-mix(in_oklab,var(--t-text)_8%,transparent)] py-1.5 text-left first:border-t-0">
                  <span className="w-12 shrink-0 text-[13.5px] font-medium text-[var(--t-text)] first-letter:uppercase">{when(f)}</span>
                  {icons && Icon(f.condition, 'size-5')}
                  <span className="min-w-0 flex-1 truncate text-[13px] text-[var(--t-muted)] first-letter:uppercase">{wx(f.condition).word}</span>
                  {rain && <span className="w-10 shrink-0 text-right text-[12.5px] text-[var(--t-cyan)] tabular-nums">{chance(f)}</span>}
                  <span className="w-20 shrink-0 text-right text-[13.5px] tabular-nums">
                    <span className="font-semibold text-[var(--t-text)]">{Math.round(f.temperature)}°</span>
                    {f.templow !== undefined && <span className="text-[var(--t-muted)]"> / {Math.round(f.templow)}°</span>}
                  </span>
                </div>
              ))}
            </div>
          ))}
      </div>
    )
  }

  return (
    <div className={cn('flex min-w-0 flex-col', mid && 'items-center text-center', end && 'items-end text-right')}>
      {opts.current !== false && w && now && (
        <div className={cn(kind !== 'none' && 'mb-2', 'flex flex-col', mid && 'items-center', end && 'items-end')}>
          <div className="flex items-baseline gap-3">
            {icons && (
              <span className="whitespace-pre" style={{ color: now.tone }} aria-hidden>
                {now.icon}
              </span>
            )}
            <span className="text-2xl text-[var(--t-text)]">
              {round(a.temperature) ?? '–'}
              {unit}
            </span>
            <span className={T.muted}>{now.word}</span>
          </div>
          <div className={T.meta}>{[opts.name?.trim() || String(a.friendly_name ?? id), ...extras].join(' · ')}</div>
        </div>
      )}
      {kind !== 'none' && hourly && !forecast.length && !hasHourly(a.supported_features) && <div className={T.dim}>this weather service has no hourly forecast · try another, or daily</div>}
      {kind !== 'none' &&
        (opts.layout === 'columns' ? (
          <div className="grid w-full gap-x-2 gap-y-0.5 text-center" style={{ gridTemplateColumns: `repeat(${Math.max(1, days.length)}, minmax(0, 1fr))` }}>
            {days.map((f) => {
              const c = wx(f.condition)
              return (
                <div key={f.datetime} className="flex min-w-0 flex-col items-center whitespace-pre" title={c.word}>
                  <span className={T.cyan}>{when(f)}</span>
                  {icons && <span style={{ color: c.tone }}>{c.icon}</span>}
                  <span className={T.text}>
                    {Math.round(f.temperature)}
                    {unit}
                  </span>
                  {f.templow !== undefined && (
                    <span className={T.dim}>
                      {Math.round(f.templow)}
                      {unit}
                    </span>
                  )}
                  {chance(f) && <span className="text-[var(--t-cyan)] opacity-80">{chance(f)}</span>}
                </div>
              )
            })}
          </div>
        ) : (
          <div className={cn('flex max-w-full flex-col overflow-hidden', (mid || end) && 'w-fit text-left', mid && 'self-center', end && 'self-end')}>
          {days.map((f) => {
            const c = wx(f.condition)
            return (
              <div key={f.datetime} className="flex gap-3 whitespace-pre">
                <span className={T.cyan} style={{ width: '5ch' }}>
                  {when(f)}
                </span>
                {icons && (
                  <span style={{ color: c.tone, width: '3ch' }} aria-hidden>
                    {c.icon}
                  </span>
                )}
                <span className={T.text} style={{ width: '9ch' }}>
                  {Math.round(f.temperature)}
                  {unit}
                  {f.templow !== undefined ? ` / ${Math.round(f.templow)}${unit}` : ''}
                </span>
                {rain && <span className="text-[var(--t-cyan)] opacity-80" style={{ width: '4ch' }}>{chance(f)}</span>}
                <span className={T.meta}>{c.word}</span>
              </div>
            )
          })}
          </div>
        ))}
    </div>
  )
}
