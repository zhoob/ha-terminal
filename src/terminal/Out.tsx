// Rich output blocks for terminal commands.
import { plot } from 'asciichart'
import { CamHud } from './CamHud'
import type { HassEntities } from 'home-assistant-js-websocket'
import { useEffect, useState, type ReactNode, useMemo } from 'react'
import { LiveCamera } from '@/components/LiveCamera'
import { toPct } from '@/ha/actions'
import { fetchHistory, resample } from '@/ha/history'
import { isUnavailable, useHa, useHaSelect } from '@/ha/store'
import { cn } from '@/lib/utils'
import { lightColour } from '@/lib/lightColour'
import { rooms, security, targets, type Target } from './registry'
import { HEX, T, bar, lamp, usePromptInsert } from './theme'
import { useColumns } from './fit'
import { ZoomMark } from './CamZoom'
import { useCamZoom } from './camZoomStore'
import type { CameraOpts } from './camOpts'
import { useViewRunner } from './viewRunner'
import { useEditingPage } from './pageCards'
import { lightsOn, sourceId, useHouseSources, useLightRules } from './houseSources'
import { formatValue } from './topLayout'

export const Ok = ({ children }: { children: ReactNode }) => (
  <div>
    <span className={T.green}>✓</span> {children}
  </div>
)
export const Err = ({ children }: { children: ReactNode }) => (
  <div>
    <span className={T.red}>✗</span> <span className={T.red}>{children}</span>
  </div>
)
/** A path or command, highlighted. */
export const P = ({ children }: { children: ReactNode }) => <span className={T.cyan}>{children}</span>
export const Hint = ({ children }: { children: ReactNode }) => <div className={T.dim}>{children}</div>

/** While a card or command is fetching: two faint placeholder lines and a short label. */
export const Loading = ({ label = 'loading' }: { label?: string }) => (
  <div role="status" className="flex flex-col gap-2 py-1">
    <span aria-hidden className="h-2.5 w-2/3 animate-pulse rounded-full bg-[var(--t-hover)] motion-reduce:animate-none" />
    <span aria-hidden className="h-2.5 w-2/5 animate-pulse rounded-full bg-[var(--t-hover)] motion-reduce:animate-none" />
    <span className={T.meta}>{label}…</span>
  </div>
)

/** Nothing to show yet: a calm centred line, and what will appear or what to do. */
export const Empty = ({ children, hint }: { children: ReactNode; hint?: ReactNode }) => (
  <div className="flex flex-col items-center gap-1 px-2 py-6 text-center">
    <span className={T.muted}>{children}</span>
    {hint && <span className={T.meta}>{hint}</span>}
  </div>
)

const rgbOf = (e?: HassEntities[string]) => {
  const [r, g, b] = lightColour(e)
  return lamp(`rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`)
}

/** A name in the output: click to drop its full path into the prompt. */
export function Fill({ path, children, className }: { path: string; children?: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => usePromptInsert.getState().insert(path)}
      title={`click to use ${path} in the prompt`}
      className={cn('cursor-pointer text-left whitespace-pre underline-offset-2 outline-none hover:text-[var(--t-cyan)] hover:underline focus-visible:text-[var(--t-cyan)]', className)}
    >
      {children ?? path}
    </button>
  )
}

function TargetRow({ t, e, pathWidth, fill }: { t: Target; e?: HassEntities[string]; pathWidth: number; fill?: string }) {
  const on = e?.state === 'on'
  const unavailable = isUnavailable(e)
  const pct = t.kind === 'light' || t.kind === 'group' ? (on ? toPct(e?.attributes.brightness ?? 255) : 0) : on ? 100 : 0
  const colour = t.kind === 'light' || t.kind === 'group' ? rgbOf(e) : HEX.cyan
  return (
    <div className="flex gap-3 whitespace-pre">
      <span style={{ width: `${pathWidth}ch` }}>
        <Fill path={fill ?? t.path} className={T.text}>
          {t.path}
        </Fill>
      </span>
      {unavailable ? (
        <span className={T.dim}>unavailable</span>
      ) : t.kind === 'scene' ? (
        <span className={T.dim}>scene</span>
      ) : (
        <>
          <span style={{ color: on ? colour : HEX.dim }}>{bar(pct)}</span>
          <span className={on ? T.text : T.dim} style={{ width: '5ch', textAlign: 'right' }}>
            {on ? (t.kind === 'light' || t.kind === 'group' ? `${pct}%` : 'on') : 'off'}
          </span>
        </>
      )}
    </div>
  )
}

/** `ls`: lights and devices, optionally one room. */
export function List({ entities, room }: { entities: HassEntities; room?: string | null }) {
  const show = targets.filter((t) => t.kind !== 'scene' && t.kind !== 'sensor' && (!room || t.room === room))
  const w = Math.max(...show.map((t) => t.path.length)) + 2
  return (
    <div>
      {show.map((t) => (
        <TargetRow key={t.path} t={t} e={entities[t.entity]} pathWidth={w} />
      ))}
    </div>
  )
}

function Kv({ k, v, tone }: { k: string; v: ReactNode; tone?: string }) {
  return (
    <div className="flex gap-3 whitespace-pre">
      <span className={T.muted} style={{ width: '14ch' }}>
        {k}
      </span>
      <span className={tone ?? T.text}>{v}</span>
    </div>
  )
}

/** `status` (snapshot) and `watch` (live): rooms, devices, sensors. */
export function Status({ entities }: { entities: HassEntities }) {
  const n = (id: string) => Number(entities[id]?.state)
  const picks = useHouseSources((s) => s.picks)
  const doorName = useHouseSources((s) => s.doorName)
  const doorId = sourceId('door', entities, picks)
  const door = doorId ? { entity: doorId } : undefined
  const weatherId = sourceId('weather', entities, picks)
  const weather = weatherId ? entities[weatherId] : undefined
  // Redraw when the light rules load or change (they arrive just after start-up).
  useLightRules((s) => s)
  const lights = lightsOn(entities)
  const down = sourceId('download', entities, picks)
  const up = sourceId('upload', entities, picks)
  const temp = sourceId('temperature', entities, picks)
  const hum = sourceId('humidity', entities, picks)
  return (
    <div className="grid gap-x-10 gap-y-4 lg:grid-cols-2">
      <div>
        <div className={cn(T.violet, 'mb-1')}># rooms</div>
        {rooms.map((r) => (
          <div key={r.slug} className="mb-1">
            <div className={T.muted}>{r.slug}/</div>
            {targets
              .filter((t) => t.room === r.slug && t.kind === 'light')
              .map((t) => (
                <TargetRow key={t.path} t={{ ...t, path: `  ${t.path.split('/')[1]}` }} fill={t.path} e={entities[t.entity]} pathWidth={14} />
              ))}
          </div>
        ))}
      </div>
      <div>
        <div className={cn(T.violet, 'mb-1')}># devices</div>
        {targets
          .filter((t) => t.kind === 'fan' || t.kind === 'switch' || t.kind === 'toggle')
          .map((t) => (
            <TargetRow key={t.path} t={t} e={entities[t.entity]} pathWidth={18} />
          ))}
        <div className={cn(T.violet, 'mt-3 mb-1')}># sensors</div>
        {weather && <Kv k="weather" v={`${Math.round(weather.attributes.temperature as number)}° ${weather.state}`} />}
        {door && (
          <Kv
            k={doorName.replace(/\s+/g, '-')}
            v={entities[door.entity]?.state === 'on' ? 'open' : 'closed'}
            tone={entities[door.entity]?.state === 'on' ? T.amber : T.text}
          />
        )}
        <Kv k="lights-on" v={String(lights)} />
        {temp && Number.isFinite(n(temp)) && <Kv k="temperature" v={formatValue(entities[temp]).text} />}
        {hum && Number.isFinite(n(hum)) && <Kv k="humidity" v={`${Math.round(n(hum))}%`} />}
        {down && Number.isFinite(n(down)) && <Kv k="network" v={`↓${Math.round(n(down))}${up && Number.isFinite(n(up)) ? ` ↑${Math.round(n(up))}` : ''} ${String(entities[down]?.attributes.unit_of_measurement ?? 'Mbps')}`} />}
      </div>
    </div>
  )
}

export function Watch() {
  const entities = useHa((s) => s.entities)
  return (
    <div>
      <div className={cn(T.green, 'mb-2 flex items-center gap-2')}>
        <span className="size-1.5 animate-pulse rounded-full bg-[var(--t-green)]" /> live
      </div>
      <Status entities={entities} />
    </div>
  )
}

/** Text chart of recorder history, one plot per series. Fills the width it's given (card or pane).
 *  look: the chart card's options (style line / bars / sparkline, height, stats); the command uses the defaults. */
export function Chart({ series, hours, look = {} }: { series: { entity: string; label: string; colour: string; unit?: string }[]; hours: number; look?: { style?: 'line' | 'bars' | 'spark'; height?: number; stats?: boolean } }) {
  const conn = useHa((s) => s.connection)
  const [raw, setRaw] = useState<Awaited<ReturnType<typeof fetchHistory>> | null>(null)
  const [err, setErr] = useState(false)
  const [box, cols] = useColumns()
  const key = series.map((s) => s.entity).join(',')
  const style = look.style ?? 'line'
  const stats = look.stats !== false

  useEffect(() => {
    if (!conn) return
    fetchHistory(conn, key.split(','), hours)
      .then(setRaw)
      .catch(() => setErr(true))
  }, [conn, key, hours])

  // A sparkline row is "name ▁▂▃▅▇ now", so its line is shorter; the others lose only the axis labels.
  const nameW = Math.min(18, Math.max(6, ...series.map((s) => s.label.length)))
  const points = Math.min(600, Math.max(12, (cols || 81) - (style === 'spark' ? nameW + 11 : 9)))
  const height = look.height ?? (cols > 140 ? 9 : cols > 90 ? 7 : 6)
  const data = useMemo(() => (raw ? Object.fromEntries(key.split(',').map((id) => [id, raw[id] ? resample(raw[id], points, hours) : []])) : null), [raw, key, points, hours])
  const fmt = (x: number, span: number) => x.toFixed(span < 10 ? 1 : 0)

  let body: React.ReactNode
  if (err) body = <Err>couldn’t read history</Err>
  else if (!data) body = <Loading label={`reading ${hours}h of history`} />
  else if (style === 'spark')
    body = (
      <div className="space-y-1">
        {series.map((s) => {
          const vals = data[s.entity]
          if (!vals?.length) return <div key={s.entity} className={T.dim}>{s.label.padEnd(nameW)} no readings</div>
          const min = Math.min(...vals)
          const max = Math.max(...vals)
          const now = vals[vals.length - 1]
          return (
            <div key={s.entity} className="flex items-baseline gap-2 whitespace-pre" title={`min ${fmt(min, max - min)} · max ${fmt(max, max - min)} · last ${hours}h`}>
              <span className="text-[var(--t-text)]">{(s.label.length > nameW ? s.label.slice(0, nameW - 1) + '…' : s.label).padEnd(nameW)}</span>
              <span style={{ color: s.colour }}>{spark(vals, min, max)}</span>
              {stats && (
                <span className={T.meta}>
                  {fmt(now, max - min)}
                  {s.unit ?? ''}
                </span>
              )}
            </div>
          )
        })}
      </div>
    )
  else
    body = (
      <div className="space-y-3">
        {series.map((s) => {
          const vals = data[s.entity]
          if (!vals?.length) return <Empty key={s.entity} hint="Nothing recorded in this window yet.">{s.label}: no readings</Empty>
          const min = Math.min(...vals)
          const max = Math.max(...vals)
          return (
            <div key={s.entity}>
              <div className="mb-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
                <span className={T.title} style={{ color: s.colour }}>{s.label}</span>
                {stats && (
                  <span className={T.meta}>
                    min {fmt(min, max - min)} · max {fmt(max, max - min)} · now {fmt(vals[vals.length - 1], max - min)}
                    {s.unit ?? ''} · last {hours}h
                  </span>
                )}
              </div>
              {style === 'bars' ? (
                <Bars vals={vals} min={min} max={max} height={height} colour={s.colour} label={(x) => fmt(x, max - min).padStart(6)} />
              ) : (
                <pre className="leading-[1.15]" style={{ color: s.colour }}>
                  {plot(vals, { height, format: (x: number) => fmt(x, max - min).padStart(6) })}
                </pre>
              )}
            </div>
          )
        })}
      </div>
    )
  return (
    <div ref={box} className="relative w-full min-w-0">
      {body}
    </div>
  )
}

const EIGHTHS = ' ▁▂▃▄▅▆▇█'

/** One row of ▁▂▃▅▇ for a sparkline. */
function spark(vals: number[], min: number, max: number) {
  const span = max - min || 1
  return vals.map((v) => EIGHTHS[1 + Math.round(((v - min) / span) * 7)]).join('')
}

/** Filled columns, height text lines tall, one per reading, with the max and min on a scale like the line chart's. */
function Bars({ vals, min, max, height, label, colour }: { vals: number[]; min: number; max: number; height: number; label: (x: number) => string; colour: string }) {
  const span = max - min || 1
  const h = `${height * 1.15}em`
  return (
    <div className="flex items-stretch" style={{ height: h }}>
      <pre className="flex flex-col justify-between leading-[1.15]" style={{ color: colour }}>
        <span>{label(max)} </span>
        <span>{label(min)} </span>
      </pre>
      <div className="flex min-w-0 flex-1 items-end gap-px border-l pl-px" style={{ borderColor: colour }}>
        {vals.map((v, i) => (
          // At least a sliver, so the lowest reading still shows.
          <span key={i} className="min-w-0 flex-1 rounded-t-[1px]" style={{ height: `${Math.max(4, ((v - min) / span) * 100)}%`, background: colour, opacity: 0.85 }} />
        ))}
      </div>
    </div>
  )
}

/** opts: the camera card's own options (caption, live badge, tap); the plain command uses the defaults. */
export function Cam({ hd, entity, opts = {} }: { hd: boolean; entity?: string; opts?: CameraOpts }) {
  // Box takes the stream's real shape (the substream is 704×576, the main one 16:9).
  const [ratio, setRatio] = useState(16 / 9)
  const editing = useEditingPage()
  const picks = useHouseSources((s) => s.picks)
  // The camera named, else the one picked in Settings (or the first one Home Assistant has).
  const { cam, camName } = useHaSelect((entities) => {
    const cam = entity ?? sourceId('camera', entities, picks)
    return { cam, camName: cam ? (entities[cam]?.attributes.friendly_name as string | undefined) : undefined }
  })
  if (!cam) return <Err>no camera in Home Assistant · try cam camera.your_camera</Err>
  // An install with its own go2rtc streams for this camera (optional config) uses them; anyone else streams the entity.
  const own = security && security.camera === cam ? security : undefined
  const stream = own ? ((hd ? (own.streamHd ?? own.stream) : (own.stream ?? own.streamHd)) ?? cam) : cam
  const tapKind = opts.tap ?? 'enlarge'
  const openZoom = () => {
    if (editing || !stream || tapKind === 'none') return
    if (tapKind === 'command') return void (opts.command?.trim() && useViewRunner.getState().act?.(opts.command.trim()))
    const name = String(camName ?? cam)
    useCamZoom.getState().open({ stream: own?.streamHd ?? stream, fallback: cam, label: name })
  }
  return (
    <div className="t-cam max-w-[720px]">
      {opts.caption !== false && !opts.hud && (
        <div className={cn(T.dim, 'mb-1.5 truncate')} title={stream}>
          {stream} · webrtc · {hd ? 'main' : 'sub'} stream · {ratio.toFixed(2)}:1
        </div>
      )}
      {/* Click to see it full size (the main stream when this is the dashboard's own camera). Not while editing a view. */}
      <div
        role="button"
        tabIndex={0}
        aria-label={tapKind === 'command' ? `Run ${opts.command}` : `Enlarge ${stream}`}
        title={tapKind === 'command' ? `tap: ${opts.command}` : tapKind === 'none' ? undefined : 'click to enlarge'}
        onClick={openZoom}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), openZoom())}
        className={cn('group/cam relative overflow-hidden rounded-[var(--t-radius)] border border-[var(--t-border)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', !editing && tapKind === 'enlarge' && 'cursor-zoom-in', !editing && tapKind === 'command' && 'cursor-pointer')}
        style={{ aspectRatio: ratio }}
      >
        <LiveCamera
          stream={stream}
          fallback={cam}
          // With the badge hidden the picture stays clean: no "retry" pill either (it retries by itself anyway).
          allowRetry={opts.badge !== false && !opts.hud}
          fit="contain"
          onAspect={setRatio}
          bare={opts.badge === false || !!opts.hud}
          className="size-full aspect-auto"
        />
        {opts.hud && <CamHud label={String(camName ?? (entity ?? 'camera').replace(/^camera./, '').replace(/_/g, ' '))} opts={opts} />}
        {!editing && tapKind === 'enlarge' && <ZoomMark />}
      </div>
    </div>
  )
}

/** A help section. Sections sit inside one HelpGrid so every usage column lines up; narrow panes stack. */
export function HelpSection({ title, rows }: { title: string; rows: { key: string; usage: string; summary: string }[] }) {
  if (!rows.length) return null
  return (
    <div className="contents">
      <div className={cn(T.violet, 'mt-2 @xl:col-span-2')}># {title}</div>
      {rows.map((r) => (
        <div key={r.key} className="contents">
          <span className="pl-2 whitespace-nowrap">
            <Fill path={r.key} className={T.cyan}>
              {r.usage}
            </Fill>
          </span>
          <span className={cn(T.muted, 'pl-6 whitespace-normal @xl:pl-0')}>{r.summary}</span>
        </div>
      ))}
    </div>
  )
}

export const HELP_GRID = 'flex flex-col gap-0.5 @xl:grid @xl:grid-cols-[max-content_minmax(0,1fr)] @xl:gap-x-6 @xl:gap-y-0.5'
