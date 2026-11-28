// `history`: the Day Log as text. One row per lane on a shared 24-hour axis of 30-minute
// columns, drawn with block and sparkline characters, from one read-only recorder query.
// Lanes come from src/config/daylog.config.ts (the same ones the Day Log dashboard shows).
// Hover a row to read that half hour in the footer. Today keeps updating every minute.
import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { daylog, type Lane, type LaneGroup } from '@/config/daylog.config'
import { changes, duration, fetchDay, numeric, onsets, onSpans, stateAt, total, type Day, type Row, type Span } from '@/daylog/data'
import { useHa } from '@/ha/store'
import { lightColour } from '@/lib/lightColour'
import { Err, Loading } from './Out'
import { useColumns } from './fit'
import { T, lamp } from './theme'

const DAY = 24 * 3600_000
/** Columns across the day: more when the card is wider (each a multiple of 8, so the 3-hour axis lines up). */
const RESOLUTIONS = [48, 72, 96, 144, 192, 288]
const SPARK = '▁▂▃▄▅▆▇█'
const OFF = 'var(--t-border-strong)'

type Cell = { ch: string; colour: string }
type LaneOut = { lane: Lane; cells: Cell[]; summary: string; on: Span[]; marks: number[]; series: number[] }

const overlap = (sp: Span[], a: number, b: number) => sp.reduce((s, x) => s + Math.max(0, Math.min(b, x.to) - Math.max(a, x.from)), 0)

function laneColour(l: Lane) {
  if (l.kind === 'onoff' && l.light) {
    const [r, g, b] = lightColour(useHa.getState().entities[l.entity])
    return lamp(`rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`)
  }
  return lamp(l.colour ?? 'var(--t-green)')
}

/** Value at the middle of each slot (last known value carried forward); NaN before the first reading. */
function seriesOf(rows: Row[], day: Day, SLOTS: number) {
  const SLOT = DAY / SLOTS
  const pts = numeric(rows)
  const out: number[] = []
  let j = 0
  let last = NaN
  for (let i = 0; i < SLOTS; i++) {
    const t = day.start + i * SLOT + SLOT / 2
    if (t > day.until) {
      out.push(NaN)
      continue
    }
    while (j < pts.length && pts[j].t <= t) last = pts[j++].v
    out.push(last)
  }
  return out
}

function laneOut(l: Lane, day: Day, SLOTS: number): LaneOut {
  const SLOT = DAY / SLOTS
  const rows = day.rows[l.entity] ?? []
  const colour = laneColour(l)
  const cells: Cell[] = []
  const future = (i: number) => day.start + i * SLOT >= day.until
  const blank = { ch: ' ', colour: OFF }

  if (l.kind === 'onoff' || l.kind === 'events') {
    const on = onSpans(rows, day.until)
    const marks = l.kind === 'events' ? (l.changes ? changes(rows) : onsets(rows)) : []
    for (let i = 0; i < SLOTS; i++) {
      if (future(i)) {
        cells.push(blank)
        continue
      }
      const a = day.start + i * SLOT
      const f = overlap(on, a, a + SLOT) / SLOT
      const marked = marks.some((t) => t >= a && t < a + SLOT)
      if (l.kind === 'events') cells.push(marked ? { ch: l.changes ? '╋' : '┃', colour } : f > 0 ? { ch: '─', colour } : { ch: '·', colour: OFF })
      else cells.push(f >= 0.5 ? { ch: '█', colour } : f > 0 ? { ch: '▌', colour } : { ch: '·', colour: OFF })
    }
    const summary = l.kind === 'events' ? (marks.length ? `${marks.length} ${marks.length === 1 && l.word && /(change|time)s$/.test(l.word) ? l.word.slice(0, -1) : (l.word ?? '')}`.trim() : '—') : total(on) ? duration(total(on)) : '—'
    return { lane: l, cells, summary, on, marks, series: [] }
  }

  // line / step: sparkline scaled to the day's range (steps start at zero).
  const series = seriesOf(rows, day, SLOTS)
  const vals = series.filter(Number.isFinite)
  const lo = l.kind === 'step' ? 0 : Math.min(...vals)
  const hi = Math.max(...vals)
  for (let i = 0; i < SLOTS; i++) {
    const v = series[i]
    if (future(i) || !Number.isFinite(v)) cells.push(future(i) ? blank : { ch: '·', colour: OFF })
    else if (l.kind === 'step' && v <= 0) cells.push({ ch: '·', colour: OFF })
    else cells.push({ ch: SPARK[hi > lo ? Math.round(((v - lo) / (hi - lo)) * 7) : 3], colour })
  }
  const dp = l.kind === 'line' ? (l.decimals ?? 0) : 0
  const unit = l.unit ?? ''
  const summary = !vals.length ? '—' : l.kind === 'step' ? (hi > 0 ? `peak ${hi}` : '0') : `${lo.toFixed(dp)}–${hi.toFixed(dp)}${unit}`
  return { lane: l, cells, summary, on: [], marks: [], series }
}

/** Runs of same-coloured characters, so a row is a handful of spans. */
function runs(cells: Cell[]) {
  const out: Cell[] = []
  for (const c of cells) {
    const prev = out[out.length - 1]
    if (prev && prev.colour === c.colour) prev.ch += c.ch
    else out.push({ ...c })
  }
  return out
}

const hm = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })

/** The day timeline, as wide as the card or pane it's in. */
type Look = { daylight?: boolean; date?: boolean; summary?: boolean; footer?: boolean }

/** look: the timeline card's parts (daylight row, date line, summary column, hover footer), all shown by default. */
export function DayHistory({ offset, groups, look = {} }: { offset: number; groups: LaneGroup[]; look?: Look }) {
  const [box, cols] = useColumns()
  // Label column grows a little on wide cards so names aren't cut; the rest is the day plus a summary.
  const LABEL = cols >= 130 ? 28 : 20
  const SLOTS = [...RESOLUTIONS].reverse().find((n) => n <= cols - LABEL - (look.summary === false ? 2 : 16)) ?? 48
  return (
    <div ref={box} className="relative w-full min-w-0">
      <DayGrid offset={offset} groups={groups} SLOTS={SLOTS} LABEL={LABEL} look={look} />
    </div>
  )
}

function DayGrid({ offset, groups, SLOTS, LABEL, look }: { offset: number; groups: LaneGroup[]; SLOTS: number; LABEL: number; look: Look }) {
  const SLOT = DAY / SLOTS
  const conn = useHa((s) => s.connection)
  const [day, setDay] = useState<Day | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hoverAt, setHover] = useState<number | null>(null)
  // A column hovered before the card was resized may be past the new end.
  const hover = hoverAt !== null && hoverAt < SLOTS ? hoverAt : null

  // Only what these lanes show (plus the sun for daylight), so a timeline of anyone's entities works.
  const ids = [...new Set([daylog.sun, ...groups.flatMap((g) => g.lanes.map((l) => l.entity))])].join(',')
  useEffect(() => {
    if (!conn) return
    let alive = true
    const load = () =>
      fetchDay(conn, offset, ids.split(','))
        .then((d) => alive && setDay(d))
        .catch((e: { message?: string }) => alive && setError(e?.message ?? 'recorder query failed'))
    void load()
    const t = offset === 0 ? setInterval(load, 60_000) : undefined
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [conn, offset, ids])

  const out = useMemo(() => (day ? groups.map((g) => ({ g, lanes: g.lanes.map((l) => laneOut(l, day, SLOTS)) })) : []), [day, groups, SLOTS])

  if (error) return <Err>history: {error}</Err>
  if (!day) return <Loading label="reading the day" />

  const sun = day.rows[daylog.sun] ?? []
  const nowSlot = offset === 0 ? Math.floor((day.until - day.start) / SLOT) : -1
  const sunCells: Cell[] = Array.from({ length: SLOTS }, (_, i) => {
    const t = day.start + i * SLOT + SLOT / 2
    if (i === nowSlot) return { ch: '┃', colour: 'var(--t-cyan)' }
    if (t > day.until) return { ch: ' ', colour: OFF }
    return stateAt(sun, t) === 'above_horizon' ? { ch: '░', colour: 'var(--t-amber)' } : { ch: ' ', colour: OFF }
  })
  const axis = Array.from({ length: 8 }, (_, k) => String(k * 3).padStart(2, '0').padEnd(SLOTS / 8)).join('')
  const dateLabel = new Date(day.start).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })

  const track = (e: MouseEvent<HTMLSpanElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setHover(Math.min(SLOTS - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * SLOTS))))
  }

  // Footer: what was happening in the hovered half hour.
  let footer: React.ReactNode = <span className={T.dim}>hover a row to read a half hour · history yesterday · history -3 · history light.kitchen binary_sensor.front_door</span>
  if (hover !== null) {
    const a = day.start + hover * SLOT
    const b = a + SLOT
    if (a >= day.until) footer = <span className={T.dim}>{hm(a)} · still to come</span>
    else {
      const lanes = out.flatMap((o) => o.lanes)
      const on = lanes.filter((x) => x.lane.kind === 'onoff' && overlap(x.on, a, b) > 0).map((x) => x.lane.label)
      const events = lanes.flatMap((x) => x.marks.filter((t) => t >= a && t < b).map((t) => ({ t, text: `${x.lane.label} ${x.lane.kind === 'events' && x.lane.word && !x.lane.label.toLowerCase().endsWith(x.lane.word) ? x.lane.word : ''} ${hm(t)}` })))
      const values = lanes.filter((x) => x.lane.kind === 'line' && Number.isFinite(x.series[hover])).map((x) => `${x.lane.label} ${x.series[hover].toFixed(x.lane.kind === 'line' ? (x.lane.decimals ?? 0) : 0)}${x.lane.kind === 'line' ? x.lane.unit : ''}`)
      footer = (
        <span>
          <span className={T.cyan}>
            {hm(a)}–{hm(b)}
          </span>
          <span className={T.dim}> · </span>
          <span className={T.muted}>on:</span> <span className={T.text}>{on.length ? on.join(', ') : 'nothing'}</span>
          {events.length > 0 && (
            <>
              <span className={T.dim}> · </span>
              <span className={T.amber}>{events.sort((x, y) => x.t - y.t).map((e) => e.text.replace(/\s+/g, ' ')).join(', ')}</span>
            </>
          )}
          {values.length > 0 && (
            <>
              <span className={T.dim}> · </span>
              <span className={T.muted}>{values.join(' · ')}</span>
            </>
          )}
        </span>
      )
    }
  }

  return (
    <div className="whitespace-pre" onMouseLeave={() => setHover(null)}>
      {look.date !== false && (
      <div>
        <span className={T.title}>{dateLabel}</span>
        <span className={T.meta}>
          {' '}
          · {hm(day.start)} → {offset === 0 ? `${hm(day.until)} now · live` : '24:00'}
        </span>
      </div>
      )}
      <div className={T.dim}>
        {''.padEnd(LABEL)}
        {axis}
      </div>
      {look.daylight !== false && (
        <div>
          <span className={T.dim}>{'daylight'.padEnd(LABEL)}</span>
          <Cells cells={sunCells} hover={hover} onMove={track} />
        </div>
      )}
      {out.map(({ g, lanes }) => (
        <div key={g.title} className="mt-1">
          {g.title && <div className={T.violet}>{g.title.toLowerCase()}</div>}
          {lanes.map((x) => (
            <div key={x.lane.entity + x.lane.label}>
              <span className={T.muted}>{('  ' + x.lane.label.toLowerCase()).slice(0, LABEL - 1).padEnd(LABEL)}</span>
              <Cells cells={x.cells} hover={hover} onMove={track} />
              {look.summary !== false && <span className={x.summary === '—' ? T.dim : 'text-[var(--t-text2)]'}>{'  ' + x.summary}</span>}
            </div>
          ))}
        </div>
      ))}
      {look.footer !== false && <div className="mt-1 whitespace-normal">{footer}</div>}
    </div>
  )
}

/** One row of characters; the hovered column is underlined across every row. */
function Cells({ cells, hover, onMove }: { cells: Cell[]; hover: number | null; onMove: (e: MouseEvent<HTMLSpanElement>) => void }) {
  const before = hover === null ? [] : runs(cells.slice(0, hover))
  const shown = hover === null ? runs(cells) : [...before, { ...cells[hover] }, ...runs(cells.slice(hover + 1))]
  const hi = hover === null ? -1 : before.length
  return (
    <span onMouseMove={onMove} className="cursor-crosshair">
      {shown.map((c, i) => (
        <span key={i} style={{ color: c.colour }} className={i === hi ? 'bg-[var(--t-sel)]' : undefined}>
          {c.ch}
        </span>
      ))}
    </span>
  )
}
