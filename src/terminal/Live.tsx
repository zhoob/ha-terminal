// `log` (an entity's history) and live `watch` blocks.
import { useContentAlign } from './contentAlign'
import { plot } from 'asciichart'
import { useEffect, useState, type ReactNode } from 'react'
import { toPct } from '@/ha/actions'
import { fetchHistory, fetchStates, resample, type StateChange } from '@/ha/history'
import { isUnavailable, useHa } from '@/ha/store'
import { useNow } from '@/ha/useData'
import { cn } from '@/lib/utils'
import { lightColour } from '@/lib/lightColour'
import { tidy } from './format'
import { Empty, Err, Hint, Loading } from './Out'
import { HEX, T, lamp } from './theme'
import { formatValue } from './topLayout'
import { asciiIcon } from './glanceIcons'
import { tap } from './tapAction'
import type { WatchOpts } from './watchOpts'
import type { LogOpts } from './logOpts'

const SPARK = '▁▂▃▄▅▆▇█'
const SLOTS = 72

type Kind = 'light' | 'binary' | 'numeric' | 'text'

function kindOf(entityId: string, sample?: string): Kind {
  const domain = entityId.split('.')[0]
  if (domain === 'light') return 'light'
  if (['binary_sensor', 'switch', 'input_boolean', 'fan'].includes(domain)) return 'binary'
  if (sample !== undefined && Number.isFinite(Number(sample))) return 'numeric'
  return 'text'
}

/** The value a change represents: brightness % for lights, 1/0 for on/off, the number for sensors. */
function valueOf(kind: Kind, c: Pick<StateChange, 'state' | 'attrs'>): number | null {
  // No recorded brightness: treat 'on' as full for the timeline, but never print a made-up %.
  if (kind === 'light') return c.state === 'on' ? (typeof c.attrs.brightness === 'number' ? toPct(c.attrs.brightness) : 100) : 0
  if (kind === 'binary') return c.state === 'on' ? 1 : 0
  const n = Number(c.state)
  return Number.isFinite(n) ? n : null
}

/** Value at each of `n` slots across the window (carried forward). */
function timeline(changes: StateChange[], kind: Kind, hours: number, endMs: number, n = SLOTS): (number | null)[] {
  const end = endMs / 1000
  const start = end - hours * 3600
  const out: (number | null)[] = []
  let j = 0
  let cur: number | null = null
  for (let i = 0; i < n; i++) {
    const t = start + ((i + 1) / n) * (end - start)
    while (j < changes.length && changes[j].time <= t) cur = valueOf(kind, changes[j++])
    out.push(cur)
  }
  return out
}

const sparkChar = (v: number | null, max: number) =>
  v === null ? ' ' : v <= 0 ? '·' : SPARK[Math.min(SPARK.length - 1, Math.round((v / (max || 1)) * (SPARK.length - 1)))]

function fmtWhen(t: number) {
  const d = new Date(t * 1000)
  const today = new Date().toDateString() === d.toDateString()
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
  return today ? time : `${d.toLocaleDateString(undefined, { weekday: 'short' }).toLowerCase()} ${time.slice(0, 5)}`
}

function fmtDur(s: number) {
  if (s < 60) return `${Math.round(s)}s`
  const mins = Math.round(s / 60)
  if (mins < 60) return `${mins}m`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m ? `${h}h ${m}m` : `${h}h`
}

/** Words for on/off by device class: open/closed, detected/clear, on/off. */
function binaryWord(state: string, deviceClass?: unknown) {
  if (state !== 'on' && state !== 'off') return state
  const on = state === 'on'
  if (['door', 'window', 'opening', 'garage_door'].includes(String(deviceClass))) return on ? 'open' : 'closed'
  if (['motion', 'occupancy', 'presence', 'moving'].includes(String(deviceClass))) return on ? 'detected' : 'clear'
  return state
}

function describe(kind: Kind, c: StateChange, unit: string, deviceClass?: unknown) {
  if (kind === 'light') return c.state === 'on' && typeof c.attrs.brightness === 'number' ? `on ${toPct(c.attrs.brightness)}%` : c.state
  if (kind === 'numeric') return `${tidy(c.state)}${unit ? ` ${unit}` : ''}`
  if (kind === 'binary') return binaryWord(c.state, deviceClass)
  return c.state
}

/** Axis labels under a timeline strip. */
function Axis({ hours }: { hours: number }) {
  // Days once it's two days or more (-7d, not -168h).
  const ago = (h: number) => (h >= 48 ? `-${+(h / 24).toFixed(1)}d` : h >= 1 ? `-${Math.round(h)}h` : `-${Math.round(h * 60)}m`)
  const mid = ago(hours / 2)
  return (
    <div className={cn(T.dim, 'flex justify-between whitespace-pre')} style={{ width: `${SLOTS}ch` }}>
      <span>{ago(hours)}</span>
      <span>{mid}</span>
      <span>now</span>
    </div>
  )
}

/** `log <target> [hours]`: timeline strip, recent changes, and a chart for numbers.
 *  look: the history log card's options (parts, how many changes, order, hide unavailable, name and colour). */
export function EntityLog({ entityId, label: labelIn, name, hours, look = {} }: { entityId: string; label: string; name: string; hours: number; look?: LogOpts }) {
  const label = look.row?.name ?? labelIn
  const conn = useHa((s) => s.connection)
  const live = useHa((s) => s.entities[entityId])
  const [changes, setChanges] = useState<StateChange[] | null>(null)
  const [err, setErr] = useState(false)
  const now = useNow(30000)

  useEffect(() => {
    if (!conn) return
    fetchStates(conn, entityId, hours)
      .then(setChanges)
      .catch(() => setErr(true))
  }, [conn, entityId, hours])

  if (err) return <Err>couldn’t read history for {entityId}</Err>
  if (!changes) return <Loading label={`reading ${hours}h of history`} />

  const kind = kindOf(entityId, changes.find((c) => c.state !== 'unavailable')?.state ?? live?.state)
  const unit = (live?.attributes.unit_of_measurement as string | undefined) ?? ''
  // Keep real changes only (attribute-only updates collapse unless brightness moved).
  const kept = look.hideUnavailable ? changes.filter((c) => c.state !== 'unavailable' && c.state !== 'unknown') : changes
  const real = kept.filter((c, i) => {
    if (i === 0) return true
    const p = kept[i - 1]
    return p.state !== c.state || (kind === 'light' && valueOf(kind, p) !== valueOf(kind, c))
  })
  const slots = timeline(real, kind, hours, now)
  const max = kind === 'numeric' ? Math.max(...slots.map((v) => v ?? 0)) : kind === 'light' ? 100 : 1
  const fixed = look.row?.colour && look.row.colour !== 'state' && look.row.colour !== 'plain' ? `var(--t-${look.row.colour})` : null
  const colour = fixed ?? (kind === 'light' ? (() => {
    const [r, g, b] = lightColour(live?.state === 'on' ? live : { ...live!, state: 'on' })
    return lamp(`rgb(${r * 255} ${g * 255} ${b * 255})`)
  })() : kind === 'binary' ? HEX.amber : HEX.cyan)
  const nowS = now / 1000
  const most = look.rows ?? 14
  // Newest first; each change lasts until the next one (or until now).
  const newest = real.slice(-most).reverse()
  const until = (i: number) => (i === 0 ? nowS : newest[i - 1].time)
  const recent = newest.map((c, i) => ({ c, dur: until(i) - c.time, latest: i === 0 }))
  if (look.oldestFirst) recent.reverse()
  // The earlier changes that didn't fit, at the old end of the list.
  const more = real.length > most && <Hint>… {real.length - most} earlier changes · {look.rows === undefined ? `try a shorter window, e.g. log ${name} 6` : 'show more in the card’s options'}</Hint>
  const noBrightness = kind === 'light' && !changes.some((c) => typeof c.attrs.brightness === 'number')

  return (
    <div className="space-y-3">
      {look.header !== false && (
        <div>
          <span className={T.text}>{label}</span> <span className={T.dim}>· {entityId} · {Math.max(0, real.length - 1)} changes in {hours}h</span>
        </div>
      )}
      {noBrightness && <Hint>Home Assistant doesn’t record brightness for this light, so history shows on/off. `watch` shows live brightness.</Hint>}

      {look.graph === false ? null : kind === 'numeric' ? (
        <pre className="leading-[1.15]" style={{ color: colour }}>
          {plot(
            slots.map((v) => v ?? 0),
            { height: 6, format: (x: number) => x.toFixed(x < 10 ? 1 : 0).padStart(6) },
          )}
        </pre>
      ) : (
        <div>
          <div className="whitespace-pre" style={{ color: colour }} aria-label={`${label} timeline`}>
            {slots.map((v) => sparkChar(v, max)).join('')}
          </div>
          <Axis hours={hours} />
        </div>
      )}

      {look.list !== false && (
      <div>
        {look.oldestFirst && more}
        {recent.map(({ c, dur, latest }, i) => {
          return (
            <div key={`${c.time}-${i}`} className="flex gap-3 whitespace-pre">
              <span className={T.muted} style={{ width: '13ch' }}>
                {fmtWhen(c.time)}
              </span>
              <span className={c.state === 'unavailable' ? T.red : c.state === 'on' ? T.text : T.muted} style={{ width: '14ch' }}>
                {describe(kind, c, unit, live?.attributes.device_class)}
              </span>
              {look.durations !== false && (
                <span className={T.dim}>
                  {latest ? 'now, ' : ''}for {fmtDur(dur)}
                </span>
              )}
            </div>
          )
        })}
        {!look.oldestFirst && more}
      </div>
      )}
    </div>
  )
}

function LiveDot() {
  return <span className="inline-block size-1.5 animate-pulse rounded-full bg-[var(--t-green)]" aria-hidden />
}

/** `watch <target>`: a live value with a sparkline seeded from the last hours and growing as it changes.
 *  look: the live value card's options (big number, trend, hours, brackets, name / icon / colour / tap). */
export function WatchEntity({ entityId, label, hours: hoursIn = 6, look = {} }: { entityId: string; label: string; hours?: number; look?: WatchOpts }) {
  // The card's Position: centred or right, the name, number and note line up that way (user 2026-11-21).
  const place = useContentAlign()
  const hours = look.hours ?? hoursIn
  const row = look.row ?? {}
  const big = look.style === 'big'
  const conn = useHa((s) => s.connection)
  const e = useHa((s) => s.entities[entityId])
  const [seed, setSeed] = useState<(number | null)[] | null>(null)
  const [tail, setTail] = useState<number[]>([])
  const now = useNow(1000)
  const [started] = useState(() => now)
  const kind = kindOf(entityId, e?.state)
  const v = e ? valueOf(kind, { state: e.state, attrs: e.attributes }) : null

  useEffect(() => {
    if (!conn) return
    fetchStates(conn, entityId, hours)
      .then((c) => setSeed(timeline(c, kindOf(entityId, c.at(-1)?.state), hours, Date.now(), 48)))
      .catch(() => setSeed([]))
  }, [conn, entityId, hours])

  // Append each new value as Home Assistant reports it (store subscription, not render).
  useEffect(
    () =>
      useHa.subscribe((st, prev) => {
        const ne = st.entities[entityId]
        if (!ne || ne === prev.entities[entityId]) return
        const nv = valueOf(kindOf(entityId, ne.state), { state: ne.state, attrs: ne.attributes })
        if (nv !== null) setTail((t) => [...t.slice(-23), nv])
      }),
    [entityId],
  )

  const unit = (e?.attributes.unit_of_measurement as string | undefined) ?? ''
  const series = [...(seed ?? []), ...tail]
  const max = kind === 'numeric' ? Math.max(1, ...series.map((x) => x ?? 0)) : kind === 'light' ? 100 : 1
  const [r, g, b] = lightColour(e?.state === 'on' ? e : e ? { ...e, state: 'on' } : undefined)
  const fixed = row.colour && row.colour !== 'state' && row.colour !== 'plain' ? `var(--t-${row.colour})` : null
  const colour = fixed ?? (row.colour === 'plain' ? 'var(--t-text)' : kind === 'light' ? lamp(`rgb(${r * 255} ${g * 255} ${b * 255})`) : kind === 'binary' ? HEX.amber : HEX.cyan)
  const num = kind === 'numeric' ? tidy(e?.state ?? '') : ''
  const valueText =
    isUnavailable(e) ? 'unavailable' : kind === 'light' ? (e?.state === 'on' ? `${v}%` : 'off') : kind === 'numeric' ? `${num}${unit ? ` ${unit}` : ''}` : kind === 'binary' ? binaryWord(e?.state ?? '', e?.attributes.device_class) : formatValue(e).text
  // Colour by meaning: red unavailable, amber needs a look (update available, binary on), green on, dim off.
  const tone = row.colour === 'plain' ? T.text : isUnavailable(e) ? T.red : entityId.startsWith('update.') && e?.state === 'on' ? T.amber : kind === 'binary' && e?.state === 'on' ? T.amber : e?.state === 'on' || (kind === 'light' && e?.state === 'on') ? T.green : e?.state === 'off' ? T.dim : T.text
  const name = row.name ?? label
  const icon = row.icon === 'auto' ? asciiIcon(entityId, e) : row.icon
  const tapKind = row.tap ?? 'info'
  const changed = e ? `changed ${fmtDur((now - new Date(e.last_changed).getTime()) / 1000)} ago` : ''
  const trend = look.trend !== false
  const footer = look.footer ?? !(big || look.look === 'modern')
  // The value is a button: tap opens more info by default, or toggles / runs a command / does nothing.
  const value = (className: string | undefined, children: ReactNode) =>
    tapKind === 'none' ? (
      <span className={className}>{children}</span>
    ) : (
      <button type="button" onClick={() => tap(entityId, row)} title={`${tapKind === 'info' ? 'more info' : tapKind} · ${entityId}`} className={cn('rounded outline-none hover:brightness-125 focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', className)}>
        {children}
      </button>
    )

  // Modern look (user 2026-11-28: like the media card's): sans, the name, a big value, a smooth trend line, when it changed.
  if (look.look === 'modern') {
    const pts = series.map((x, i) => [i, x] as const).filter((p): p is readonly [number, number] => p[1] !== null)
    const lo = kind === 'numeric' ? Math.min(...pts.map((p) => p[1])) : 0
    const hi = Math.max(lo + 1e-9, ...pts.map((p) => p[1]))
    const W = 200
    const H = 40
    const xs = (i: number) => (series.length > 1 ? (i / (series.length - 1)) * W : 0)
    const ys = (y: number) => H - 2 - ((y - lo) / (hi - lo || 1)) * (H - 6)
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${xs(p[0]).toFixed(1)},${ys(p[1]).toFixed(1)}`).join(' ')
    const mid = place === 'center'
    const end = place === 'end'
    return (
      <div className={cn('flex min-w-0 flex-col gap-2 font-sans', mid && 'items-center text-center', end && 'items-end text-right')}>
        <div className={cn('flex min-w-0 items-center gap-2 text-[13px] font-medium text-[var(--t-muted)]', end && 'flex-row-reverse')}>
          <LiveDot />
          {icon && <span className="font-[family-name:var(--t-font)]" style={{ color: colour }}>{icon}</span>}
          <span className="truncate">{name}</span>
        </div>
        {value('w-fit', <>
          <span className={cn('text-[2.6rem] leading-none font-semibold tabular-nums', !fixed && tone)} style={fixed ? { color: fixed } : undefined}>
            {kind === 'numeric' && !isUnavailable(e) ? num : valueText}
          </span>
          {kind === 'numeric' && unit && !isUnavailable(e) && <span className="ml-1.5 text-[1.05rem] text-[var(--t-muted)]">{unit}</span>}
        </>)}
        {trend && pts.length > 1 && (
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-10 w-full" aria-label={`last ${hours}h`}>
            <path d={`${path} L${xs(pts.at(-1)![0]).toFixed(1)},${H} L${xs(pts[0][0]).toFixed(1)},${H} Z`} fill={colour} opacity={0.14} />
            <path d={path} fill="none" stroke={colour} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        )}
        {(row.changed || footer) && (
          <span className="text-[12.5px] text-[var(--t-muted)]">{[row.changed && changed, footer && `last ${hours}h, then live`].filter(Boolean).join(' · ')}</span>
        )}
      </div>
    )
  }

  if (big) {
    const lo = kind === 'numeric' ? Math.min(...series.map((x) => x ?? Infinity)) : 0
    const span = max - (Number.isFinite(lo) ? lo : 0) || 1
    const c = 'absolute size-4 border-[var(--t-muted)]'
    return (
      <div className={cn('relative flex min-w-0 flex-col gap-2', look.brackets && 'px-5 py-4', place === 'center' && 'items-center text-center', place === 'end' && 'items-end text-right')}>
        {look.brackets && (
          <span aria-hidden>
            <span className={cn(c, 'top-0 left-0 border-t border-l')} />
            <span className={cn(c, 'top-0 right-0 border-t border-r')} />
            <span className={cn(c, 'bottom-0 left-0 border-b border-l')} />
            <span className={cn(c, 'right-0 bottom-0 border-r border-b')} />
          </span>
        )}
        <div className="flex items-center gap-2 text-[0.85em] tracking-[0.18em] uppercase">
          <LiveDot />
          {icon && <span style={{ color: colour }}>{icon}</span>}
          <span className={cn(T.dim, 'truncate')}>{name}</span>
        </div>
        {value(cn('w-fit', place === 'center' ? 'text-center' : place === 'end' ? 'text-right' : 'text-left'), <>
          <span className={cn('text-[2.6em] leading-none font-semibold tabular-nums', !fixed && tone)} style={fixed ? { color: fixed } : undefined}>
            {kind === 'numeric' && !isUnavailable(e) ? num : valueText}
          </span>
          {kind === 'numeric' && unit && !isUnavailable(e) && <span className={cn(T.dim, 'ml-1.5 text-[1.1em]')}>{unit}</span>}
        </>)}
        {trend && seed !== null && series.some((x) => x !== null) && (
          <div className="flex h-[2.4em] w-full items-end gap-px" aria-label={`last ${hours}h`}>
            {series.map((x, i) => (
              <span key={i} className="min-w-0 flex-1 rounded-t-[1px]" style={{ height: x === null ? '0' : `${Math.max(6, ((x - (kind === 'numeric' ? lo : 0)) / span) * 100)}%`, background: colour, opacity: i >= series.length - tail.length ? 1 : 0.55 }} />
            ))}
          </div>
        )}
        {(row.changed || footer) && (
          <div className={cn(T.dim, 'text-[0.85em]')}>
            {[row.changed && changed, footer && `last ${hours}h, then live`].filter(Boolean).join(' · ')}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={cn('space-y-1', place === 'center' && 'text-center', place === 'end' && 'text-right')}>
      <div className={cn('flex items-center gap-2', place !== 'start' && 'flex-wrap', place === 'center' && 'justify-center', place === 'end' && 'justify-end')}>
        <LiveDot />
        {icon && <span style={{ color: colour }}>{icon}</span>}
        <span className={T.text}>{name}</span>
        {place === 'start' && <span className={T.dim}>· {entityId}</span>}
        {value(cn('ml-2 font-semibold tabular-nums', !fixed && tone), <span style={fixed ? { color: fixed } : undefined}>{valueText}</span>)}
        {row.changed && <span className={T.dim}>· {changed}</span>}
      </div>
      {!trend ? null : seed === null ? (
        <Loading label="reading history" />
      ) : series.some((x) => x !== null) ? (
        <div className="whitespace-pre" style={{ color: colour }}>
          {series.map((x) => sparkChar(x, max)).join('')}
          <span className={T.dim}> ◂ now</span>
        </div>
      ) : (
        <div className={T.dim}>nothing to chart for this one · {changed}</div>
      )}
      {footer && (
        <Hint>
          last {hours}h, then live · watching for {fmtDur((now - started) / 1000)} · updates as Home Assistant reports changes
        </Hint>
      )}
    </div>
  )
}

/** `watch net` / `watch temp`: live text charts seeded from history, re-plotted as values arrive. */
export function WatchChart({ series, hours = 6 }: { series: { entity: string; label: string; colour: string; unit?: string }[]; hours?: number }) {
  const conn = useHa((s) => s.connection)
  const [seed, setSeed] = useState<Record<string, number[]> | null>(null)
  const [tails, setTails] = useState<Record<string, number[]>>({})
  const key = series.map((s) => s.entity).join(',')

  useEffect(() => {
    if (!conn) return
    const ids = key.split(',')
    fetchHistory(conn, ids, hours)
      .then((res) => setSeed(Object.fromEntries(ids.map((id) => [id, resample(res[id], 60, hours)]))))
      .catch(() => setSeed({}))
  }, [conn, key, hours])

  // Append live values when a watched entity updates (store subscription).
  useEffect(
    () =>
      useHa.subscribe((st, prev) => {
        for (const id of key.split(',')) {
          const ne = st.entities[id]
          if (!ne || ne === prev.entities[id]) continue
          const n = Number(ne.state)
          if (Number.isFinite(n)) setTails((t) => ({ ...t, [id]: [...(t[id] ?? []).slice(-19), n] }))
        }
      }),
    [key],
  )

  if (!seed) return <Loading label={`reading ${hours}h of history`} />
  return (
    <div className="space-y-3">
      <div className={cn(T.green, 'flex items-center gap-2')}>
        <LiveDot /> live · last {hours}h then streaming
      </div>
      {series.map((s) => {
        const vals = [...(seed[s.entity] ?? []), ...(tails[s.entity] ?? [])].slice(-72)
        if (!vals.length) return <Empty key={s.entity} hint="Nothing recorded in this window yet.">{s.label}: no readings</Empty>
        const now = vals[vals.length - 1]
        return (
          <div key={s.entity}>
            <div className="mb-1 flex gap-4">
              <span style={{ color: s.colour }}>{s.label}</span>
              <span className={T.text}>
                {now.toFixed(now < 10 ? 1 : 0)}
                {s.unit ?? ''}
              </span>
              <span className={T.dim}>
                min {Math.min(...vals).toFixed(1)} · max {Math.max(...vals).toFixed(1)}
              </span>
            </div>
            <pre className="leading-[1.15]" style={{ color: s.colour }}>
              {plot(vals, { height: 5, format: (x: number) => x.toFixed(0).padStart(5) })}
            </pre>
          </div>
        )
      })}
    </div>
  )
}
