// The command set. Every device action goes through src/ha/actions.ts (approved list + toasts).
import type { HassEntities } from 'home-assistant-js-websocket'
import type { ReactNode } from 'react'
import { DASHBOARDS } from '@/dashboards'
import { useHa } from '@/ha/store'
import {
  mediaControl,
  pressAny,
  pressButton,
  type MediaAction,
  runScene,
  setLightBrightness,
  setLightColour,
  toPct,
  toggleBoolean,
  toggleFan,
  toggleLight,
  toggleSwitch,
  type LightColour,
} from '@/ha/actions'
import { daylog } from '@/config/daylog.config'
import { deliver, describeTrigger, onYourCards, useAlertRules } from './alerts'
import { DoctorReport } from './Doctor'
import { Top } from './Top'
import { AlertFeed } from './Feed'
import { EntityBrowser } from './Entities'
import { approved, extraKind, findTopGroup, formatValue, resolveEntity, targetFor, useDockExtras, useTopLayout } from './topLayout'
import { sourceId, useHouseSources } from './houseSources'
import { PowerTop } from './Power'
import { HaFetch } from './Fetch'
import { Explorer } from './Explorer'
import { BusTop } from './BusTop'
import { diagnose } from './doctorChecks'
import { DayHistory } from './History'
import { remember, restore, useUndo } from './undo'
import { GROUP_WORDS, everydayLanes, findGroup, lanesFor, parseDay } from './historyArgs'
import type { LaneGroup } from '@/config/daylog.config'
import { Tail } from './Tail'
import { useEvents } from './eventsStore'
import { ALIAS_NAME, expand, parseDuration, useAliases } from './aliases'
import { EntityLog, WatchChart, WatchEntity } from './Live'
import { Cam, Chart, Err, HELP_GRID, HelpSection, Hint, List, Ok, P, Status, Watch } from './Out'
import { Weather } from './Weather'
import { MediaCard } from './MediaCard'
import { Divider } from './Heading'
import { Cal } from './Calendar'
import { Glance } from './Glance'
import { ACTIONABLE, resolve, rooms, targets, type Target, type TargetKind } from './registry'
import { HEX, T, THEMES, THEME_NAMES, shownMode, toggleFullscreen, useTermSettings, useTermTheme, type Mode, type ThemeName } from './theme'

export type Ctx = {
  args: string[]
  /** The whole line as typed (for commands that need the raw text, like alias). */
  line: string
  /** Aborted by Ctrl+C: long-running commands (sleep) stop when it fires. */
  signal: AbortSignal
  /** Run another command in the session (used by views that have buttons, like a dock on a tab). */
  run?: (line: string) => void
  cwd: string | null
  setCwd: (c: string | null) => void
  /** Snapshot of HA state when the command ran. */
  entities: HassEntities
  clear: () => void
  history: string[]
  setTail: (mode: 'ours' | 'all') => void
  /** Run a look-only command into the pinned strip. */
  pin: (line: string) => Promise<Result>
  /** Remove a pin by number, or all. */
  unpin: (which?: string) => Result
}
export type Result = { ok: boolean; out?: ReactNode }

export type ArgSpec =
  | { kind: 'target'; kinds?: TargetKind[]; extra?: string[]; optional?: boolean }
  | { kind: 'room'; optional?: boolean }
  | { kind: 'enum'; values: string[]; optional?: boolean }
  /** A number or amount; `presets` are offered on Tab (user 2026-11-20: "dim ceiling <Tab> → 10 25 50…"). */
  | { kind: 'number'; hint: string; optional?: boolean; presets?: { v: string; hint?: string }[] }
  /** Any Home Assistant entity id (of these domains), suggested with its name. */
  | { kind: 'entity'; domains?: string[]; hint?: string; optional?: boolean }

export type Command = {
  name: string
  aliases?: string[]
  usage: string
  summary: string
  args: ArgSpec[]
  run: (ctx: Ctx) => Promise<Result> | Result
}

export const COLOURS: Record<string, LightColour> = {
  warm: { name: 'Warm white', kelvin: 2700 },
  daylight: { name: 'Daylight', kelvin: 5000 },
  violet: { name: 'Violet', hs: [255, 65] },
  pink: { name: 'Pink', hs: [345, 60] },
  amber: { name: 'Amber', hs: [38, 80] },
  teal: { name: 'Teal', hs: [165, 60] },
  blue: { name: 'Blue', hs: [215, 70] },
  red: { name: 'Red', hs: [5, 75] },
}

/** #rrggbb → HA hs_color (hue 0–360, saturation 0–100). */
export function hexToHs(hex: string): [number, number] | null {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(hex.trim())
  if (!m) return null
  const h6 = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1]
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h6.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [Math.round(h * 60), Math.round(max === 0 ? 0 : (d / max) * 100)]
}

/** Sections for `help`, like the rooms in `status`. Commands not listed land in "other". */
const HELP_GROUPS: { title: string; names: string[] }[] = [
  { title: 'lights & devices', names: ['on', 'off', 'toggle', 'dim', 'colour', 'scene', 'fan', 'press', 'media'] },
  { title: 'look around', names: ['doctor', 'power', 'status', 'ls', 'cd', 'watch', 'log', 'history', 'cam', 'net', 'temp', 'cal', 'weather', 'player'] },
  { title: 'chains & aliases', names: ['alias', 'unalias', 'sleep', 'undo'] },
  { title: 'panes & views', names: ['dock', 'ents', 'pin', 'unpin', 'tail', 'notify', 'feed', 'go'] },
  { title: 'terminal', names: ['settings', 'theme', 'layout', 'fullscreen', 'clear', 'help'] },
]
const GROUPED = new Set(HELP_GROUPS.flatMap((g) => g.names))

/** Resolve exactly one target, or explain why not. */
function one(name: string | undefined, ctx: Ctx, kinds?: TargetKind[]): Target | Result {
  if (!name) return { ok: false, out: <Err>missing target. try <P>ls</P></Err> }
  // A raw entity ID works too (devices from anyone's Home Assistant, not just this config).
  if (/^[a-z_]+\.[a-z0-9_]+$/.test(name) && ctx.entities[name]) {
    const t = targetFor(name, ctx.entities[name])
    if (!kinds || kinds.includes(t.kind)) return t
  }
  const found = resolve(name, ctx.cwd, kinds)
  if (found.length === 1) return found[0]
  if (!found.length) return { ok: false, out: <Err>no match for “{name}”. try <P>ls</P></Err> }
  return {
    ok: false,
    out: (
      <>
        <Err>“{name}” is ambiguous</Err>
        <Hint>did you mean: {found.map((t) => t.path).join('  ')}</Hint>
      </>
    ),
  }
}
const isResult = (x: Target | Result): x is Result => 'ok' in x

const isOn = (ctx: Ctx, t: Target) => ctx.entities[t.entity]?.state === 'on'

async function setPower(t: Target, ctx: Ctx, want: 'on' | 'off' | 'toggle'): Promise<Result> {
  if (t.kind === 'scene') {
    if (want === 'off') return { ok: false, out: <Err>scenes can’t be turned off</Err> }
    remember(t, `scene ${t.path}`)
    const ok = await runScene(t.entity, `${t.label} scene`)
    return { ok, out: ok ? <Ok>scene <P>{t.path}</P> activated</Ok> : <Err>scene failed</Err> }
  }
  const now = isOn(ctx, t)
  if ((want === 'on' && now) || (want === 'off' && !now)) {
    return { ok: true, out: <Hint>{t.path} is already {want}</Hint> }
  }
  const label = t.label
  remember(t, `${want} ${t.path}`)
  const ok =
    t.kind === 'light' || t.kind === 'group'
      ? await toggleLight(t.entity, label)
      : t.kind === 'fan'
        ? await toggleFan(t.entity, label)
        : t.kind === 'switch'
          ? await toggleSwitch(t.entity, label)
          : await toggleBoolean(t.entity, label)
  return {
    ok,
    out: ok ? (
      <Ok>
        <P>{t.path}</P> {now ? 'on' : 'off'} → <span className={T.text}>{now ? 'off' : 'on'}</span>
      </Ok>
    ) : (
      <Err>{t.path}: Home Assistant didn’t confirm</Err>
    ),
  }
}

const power = (want: 'on' | 'off' | 'toggle'): Command['run'] =>
  async (ctx) => {
    const t = one(ctx.args[0], ctx, ACTIONABLE)
    return isResult(t) ? t : setPower(t, ctx, want)
  }

type Series = { entity: string; label: string; colour: string; unit?: string }

/** Any fan in Home Assistant, as a target (when the names come from somewhere without one). */
function lookupFan(ctx: Ctx): Target | undefined {
  const id = Object.keys(ctx.entities).find((k) => k.startsWith('fan.'))
  return id ? { path: 'fan', kind: 'fan', entity: id, label: String(ctx.entities[id].attributes.friendly_name ?? id), aliases: [] } : undefined
}
const nameOf = (entities: HassEntities, id: string) => String(entities[id]?.attributes.friendly_name ?? id).toLowerCase()

/** `temp` and `watch temp`: the temperature and humidity you picked in Settings (or the automatic ones). */
function tempSeries(entities: HassEntities): Series[] {
  const picks = useHouseSources.getState().picks
  const t = sourceId('temperature', entities, picks)
  const h = sourceId('humidity', entities, picks)
  return [
    ...(t ? [{ entity: t, label: nameOf(entities, t), colour: HEX.amber, unit: String(entities[t]?.attributes.unit_of_measurement ?? '°') }] : []),
    ...(h ? [{ entity: h, label: nameOf(entities, h), colour: HEX.cyan, unit: '%' }] : []),
  ]
}

/** `net` and `watch net`: the download and upload speed sensors you picked (or the automatic ones). */
function netSeries(entities: HassEntities): Series[] {
  const picks = useHouseSources.getState().picks
  const unit = (id: string) => ` ${String(entities[id]?.attributes.unit_of_measurement ?? 'Mbit/s')}`
  return (['download', 'upload'] as const).flatMap((k, i) => {
    const id = sourceId(k, entities, picks)
    return id ? [{ entity: id, label: k, colour: i ? HEX.violet : HEX.cyan, unit: unit(id) }] : []
  })
}

/** Any target (lights, devices, sensors) or a raw entity ID that exists in HA. */
function lookup(name: string | undefined, ctx: Ctx): Target | Result {
  if (name && /^[a-z_]+\.[a-z0-9_]+$/.test(name) && ctx.entities[name]) {
    const known = targets.find((t) => t.entity === name)
    return known ?? { path: name, kind: 'sensor', entity: name, label: (ctx.entities[name].attributes.friendly_name as string) ?? name, aliases: [] }
  }
  return one(name, ctx)
}

const ALL_COMMANDS: Command[] = [
  {
    name: 'help',
    aliases: ['?'],
    usage: 'help [command]',
    summary: 'list commands, or show one in detail',
    args: [{ kind: 'enum', values: [], optional: true }],
    run: (ctx) => {
      const c = ctx.args[0] && find(ctx.args[0])
      if (c) {
        return {
          ok: true,
          out: (
            <div>
              <div>
                <P>{c.usage}</P>
              </div>
              <div className={T.muted}>{c.summary}</div>
              {c.aliases && <div className={T.dim}>aliases: {c.aliases.join(', ')}</div>}
            </div>
          ),
        }
      }
      return {
        ok: true,
        out: (
          <div className="@container">
            <div className={HELP_GRID}>
            {Object.keys(useAliases.getState().aliases).length > 0 && (
              <HelpSection title="your aliases" rows={Object.entries(useAliases.getState().aliases).map(([n, l]) => ({ key: n, usage: n, summary: l }))} />
            )}
            {HELP_GROUPS.map((g) => (
              <HelpSection key={g.title} title={g.title} rows={g.names.map((n) => find(n)).filter((c): c is Command => !!c).map((c) => ({ key: c.name, usage: c.usage, summary: c.summary }))} />
            ))}
            {COMMANDS.some((c) => !GROUPED.has(c.name)) && (
              <HelpSection title="other" rows={COMMANDS.filter((c) => !GROUPED.has(c.name)).map((c) => ({ key: c.name, usage: c.usage, summary: c.summary }))} />
            )}
            </div>
            <Hint>
              tab completes · ↑↓ history · names are fuzzy (“tvtop” → living/tv-top) · inside a room you can drop the prefix
            </Hint>
          </div>
        ),
      }
    },
  },
  {
    name: 'status',
    aliases: ['st'],
    usage: 'status',
    summary: 'snapshot of rooms, devices and sensors',
    args: [],
    run: (ctx) => ({ ok: true, out: <Status entities={ctx.entities} /> }),
  },
  {
    name: 'watch',
    usage: 'watch [net|temp|name]',
    summary: 'live: status, network, temperatures, or one light/sensor',
    args: [{ kind: 'target', extra: ['net', 'temp'], optional: true }],
    run: (ctx) => {
      const a = ctx.args[0]?.toLowerCase()
      if (!a) return { ok: true, out: <Watch /> }
      if (a === 'net') {
        const series = netSeries(ctx.entities)
        if (!series.length) return { ok: false, out: <Err>no internet speed sensors in Home Assistant (e.g. Speedtest) · pick them in Settings → Status bar</Err> }
        return { ok: true, out: <WatchChart series={series} /> }
      }
      if (a === 'temp') {
        const series = tempSeries(ctx.entities)
        if (!series.length) return { ok: false, out: <Err>no temperature or humidity sensors in Home Assistant</Err> }
        return { ok: true, out: <WatchChart series={series} /> }
      }
      const t = lookup(a, ctx)
      if (isResult(t)) return t
      return { ok: true, out: <WatchEntity entityId={t.entity} label={t.label} /> }
    },
  },
  {
    name: 'log',
    aliases: ['hist'],
    usage: 'log <name> [hours]',
    summary: 'history of a light, device or sensor: timeline + changes',
    args: [{ kind: 'target' }, { kind: 'number', hint: 'hours, default 24', optional: true, presets: [{ v: '1', hint: 'the last hour' }, { v: '6', hint: '6 hours' }, { v: '12', hint: '12 hours' }, { v: '24', hint: 'a day' }, { v: '48', hint: '2 days' }, { v: '168', hint: 'a week' }] }],
    run: (ctx) => {
      const t = lookup(ctx.args[0], ctx)
      if (isResult(t)) return t
      const h = Math.min(168, Math.max(1, parseInt(ctx.args[1] ?? '24', 10) || 24))
      return { ok: true, out: <EntityLog entityId={t.entity} label={t.label} name={t.path} hours={h} /> }
    },
  },
  {
    name: 'ls',
    usage: 'ls [room]',
    summary: 'lights and devices with brightness bars',
    args: [{ kind: 'room', optional: true }],
    run: (ctx) => {
      const r = ctx.args[0]?.replace(/\/$/, '') ?? ctx.cwd
      if (r && r !== '~' && !rooms.some((x) => x.slug === r)) return { ok: false, out: <Err>no room “{r}”</Err> }
      return { ok: true, out: <List entities={ctx.entities} room={r === '~' ? null : r} /> }
    },
  },
  {
    name: 'cd',
    usage: 'cd <room|..>',
    summary: 'move into a room so names can drop the prefix',
    args: [{ kind: 'room', optional: true }],
    run: (ctx) => {
      const r = ctx.args[0]?.replace(/\/$/, '')
      if (!r || r === '..' || r === '~' || r === '/') {
        ctx.setCwd(null)
        return { ok: true }
      }
      const room = rooms.find((x) => x.slug === r || x.title.toLowerCase() === r)
      if (!room) return { ok: false, out: <Err>no room “{r}”. rooms: {rooms.map((x) => x.slug).join(' ')}</Err> }
      ctx.setCwd(room.slug)
      return { ok: true }
    },
  },
  { name: 'on', usage: 'on <target>', summary: 'turn a light or device on, or run a scene', args: [{ kind: 'target', kinds: ACTIONABLE }], run: power('on') },
  { name: 'off', usage: 'off <target>', summary: 'turn a light or device off', args: [{ kind: 'target', kinds: ACTIONABLE }], run: power('off') },
  { name: 'toggle', aliases: ['t'], usage: 'toggle <target>', summary: 'flip a light or device', args: [{ kind: 'target', kinds: ACTIONABLE }], run: power('toggle') },
  {
    name: 'dim',
    aliases: ['set', 'bri'],
    usage: 'dim <light> <0-100|+n|-n>',
    summary: 'set brightness, absolute or relative',
    args: [{ kind: 'target', kinds: ['light', 'group'] }, { kind: 'number', hint: '0-100 | +10 | -10', presets: [{ v: '10', hint: 'dim' }, { v: '25', hint: 'low' }, { v: '50', hint: 'half' }, { v: '75', hint: 'bright' }, { v: '100', hint: 'full' }, { v: '+10', hint: '10 brighter' }, { v: '-10', hint: '10 dimmer' }] }],
    run: async (ctx) => {
      const t = one(ctx.args[0], ctx, ['light', 'group'])
      if (isResult(t)) return t
      const raw = ctx.args[1]
      if (!raw || !/^[+-]?\d+%?$/.test(raw)) return { ok: false, out: <Err>give a level: 0-100, +10 or -10</Err> }
      const e = ctx.entities[t.entity]
      const cur = e?.state === 'on' ? toPct(e.attributes.brightness ?? 255) : 0
      const n = parseInt(raw, 10)
      const target = Math.min(100, Math.max(0, /^[+-]/.test(raw) ? cur + n : n))
      remember(t, `dim ${t.path} ${target}`)
      const ok = await setLightBrightness(t.entity, t.label, target)
      return {
        ok,
        out: ok ? (
          <Ok>
            <P>{t.path}</P> {cur}% → <span className={T.text}>{target}%</span>
          </Ok>
        ) : (
          <Err>{t.path}: Home Assistant didn’t confirm</Err>
        ),
      }
    },
  },
  {
    name: 'colour',
    aliases: ['color'],
    usage: 'colour <light> <name|#hex>',
    summary: `set a light’s colour: ${Object.keys(COLOURS).join(' ')} or any #hex`,
    args: [{ kind: 'target', kinds: ['light', 'group'] }, { kind: 'enum', values: Object.keys(COLOURS) }],
    run: async (ctx) => {
      const t = one(ctx.args[0], ctx, ['light', 'group'])
      if (isResult(t)) return t
      const word = (ctx.args[1] ?? '').toLowerCase()
      const hs = word.startsWith('#') ? hexToHs(word) : null
      const c: LightColour | undefined = COLOURS[word] ?? (hs ? { name: word, hs } : undefined)
      if (!c) return { ok: false, out: <Err>colours: {Object.keys(COLOURS).join(' ')} · or a #hex like #3b82f6</Err> }
      const modes = (ctx.entities[t.entity]?.attributes.supported_color_modes as string[] | undefined) ?? []
      if (c.kelvin ? !modes.includes('color_temp') : !modes.some((m) => ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'].includes(m))) {
        return { ok: false, out: <Err>{t.path} can’t do {c.name.toLowerCase()}</Err> }
      }
      remember(t, `colour ${t.path} ${word}`)
      const ok = await setLightColour(t.entity, t.label, c)
      return { ok, out: ok ? <Ok><P>{t.path}</P> → {c.name.toLowerCase()}</Ok> : <Err>{t.path}: Home Assistant didn’t confirm</Err> }
    },
  },
  {
    name: 'scene',
    usage: 'scene <name>',
    summary: 'run a scene (or flip Happy / Master)',
    args: [{ kind: 'target', kinds: ['scene', 'toggle', 'group'] }],
    run: async (ctx) => {
      const t = one(ctx.args[0], ctx, ['scene', 'toggle', 'group'])
      return isResult(t) ? t : setPower(t, ctx, 'toggle')
    },
  },
  {
    name: 'fan',
    usage: 'fan [on|off|<button>]',
    summary: 'your fan: on / off, or press one of the buttons beside it on your entities card (e.g. speed, swing)',
    args: [{ kind: 'enum', values: ['on', 'off'], optional: true }],
    run: async (ctx) => {
      // The first fan Home Assistant has; its buttons are whatever you put beside it on an entities card.
      const t = targets.find((x) => x.kind === 'fan') ?? lookupFan(ctx)
      if (!t) return { ok: false, out: <Err>no fan in Home Assistant</Err> }
      const buttons = (useDockExtras.getState().extras[t.entity] ?? []).filter((x) => extraKind(x.entity) === 'press')
      const a = ctx.args[0]
      if (!a) {
        const picks = useHouseSources.getState().picks
        const tid = sourceId('temperature', ctx.entities, picks)
        const hid = sourceId('humidity', ctx.entities, picks)
        const temp = tid ? ctx.entities[tid]?.state : undefined
        const hum = hid ? ctx.entities[hid]?.state : undefined
        return { ok: true, out: <div>fan is <span className={T.text}>{ctx.entities[t.entity]?.state}</span>{temp && <span className={T.muted}> · {formatValue(ctx.entities[tid!]).text}{hum ? ` · ${Math.round(Number(hum))}% humidity` : ''}</span>}</div> }
      }
      if (a === 'on' || a === 'off') return setPower(t, ctx, a)
      // By its name on the card (spd) or in Home Assistant (… Speed).
      const w = a.toLowerCase()
      const b = buttons.find((x) => x.label.toLowerCase().startsWith(w)) ?? buttons.find((x) => String(ctx.entities[x.entity]?.attributes.friendly_name ?? x.entity).toLowerCase().includes(w))
      if (!b) return { ok: false, out: <Err>{buttons.length ? `fan buttons: ${buttons.map((x) => x.label).join(' ')}` : 'no buttons beside the fan yet · add them on its entities card (Beside it)'}</Err> }
      if (!isOn(ctx, t)) return { ok: false, out: <Err>fan is off; turn it on first</Err> }
      const ok = await pressButton(b.entity, `Fan ${b.label}`)
      return { ok, out: ok ? <Ok>fan {b.label} sent</Ok> : <Err>button press failed</Err> }
    },
  },
  {
    name: 'cam',
    usage: 'cam [camera.entity] [hd]',
    summary: 'live camera (WebRTC) right here · the dashboard camera, or any camera entity',
    args: [{ kind: 'enum', values: ['hd'], optional: true }],
    run: (ctx) => {
      const entity = ctx.args.find((a) => a.startsWith('camera.'))
      if (entity && !ctx.entities[entity]) return { ok: false, out: <Err>no camera called {entity}</Err> }
      return { ok: true, out: <Cam hd={ctx.args.includes('hd')} entity={entity} /> }
    },
  },
  {
    name: 'net',
    usage: 'net [hours]',
    summary: 'speed-test history as a chart',
    args: [{ kind: 'number', hint: 'hours, default 24', optional: true, presets: [{ v: '6', hint: '6 hours' }, { v: '12', hint: '12 hours' }, { v: '24', hint: 'a day' }, { v: '48', hint: '2 days' }, { v: '72', hint: '3 days' }] }],
    run: (ctx) => {
      const series = netSeries(ctx.entities)
      if (!series.length) return { ok: false, out: <Err>no internet speed sensors in Home Assistant (e.g. Speedtest) · pick them in Settings → Status bar</Err> }
      const h = Math.min(168, Math.max(1, parseInt(ctx.args[0] ?? '24', 10) || 24))
      return { ok: true, out: <Chart hours={h} series={series} /> }
    },
  },
  {
    name: 'temp',
    usage: 'temp [hours]',
    summary: 'temperature and humidity history',
    args: [{ kind: 'number', hint: 'hours, default 24', optional: true, presets: [{ v: '6', hint: '6 hours' }, { v: '12', hint: '12 hours' }, { v: '24', hint: 'a day' }, { v: '48', hint: '2 days' }, { v: '72', hint: '3 days' }] }],
    run: (ctx) => {
      const h = Math.min(168, Math.max(1, parseInt(ctx.args[0] ?? '24', 10) || 24))
      const series = tempSeries(ctx.entities)
      if (!series.length) return { ok: false, out: <Err>no temperature or humidity sensors in Home Assistant</Err> }
      return { ok: true, out: <Chart hours={h} series={series} /> }
    },
  },
  {
    name: 'chart',
    aliases: ['graph'],
    usage: 'chart <entity…> [hours]',
    summary: 'any numeric sensors as a line chart · e.g. chart sensor.living_temperature sensor.living_humidity 48',
    args: [{ kind: 'target', kinds: ['sensor'] }],
    run: (ctx) => {
      const ids = ctx.args.filter((a) => a.includes('.'))
      const hours = ctx.args.find((a) => /^\d+$/.test(a))
      if (!ids.length) return { ok: false, out: <Err>chart: name one or more sensors · chart sensor.outdoor_temperature 48</Err> }
      const missing = ids.find((id) => !ctx.entities[id])
      if (missing) return { ok: false, out: <Err>chart: no entity {missing}</Err> }
      const h = Math.min(168, Math.max(1, parseInt(hours ?? '24', 10) || 24))
      const series = ids.map((id, i) => ({ entity: id, label: String(ctx.entities[id].attributes.friendly_name ?? id).toLowerCase(), colour: CHART_COLOURS[i % CHART_COLOURS.length], unit: (ctx.entities[id].attributes.unit_of_measurement as string | undefined) ?? '' }))
      return { ok: true, out: <Chart hours={h} series={series} /> }
    },
  },
  {
    name: 'cal',
    usage: 'cal [calendar…] [days]',
    summary: 'upcoming events · every calendar, or the ones you name · e.g. cal calendar.family 14',
    args: [{ kind: 'number', hint: 'days, default 7', optional: true, presets: [{ v: '1', hint: 'today' }, { v: '3', hint: '3 days' }, { v: '7', hint: 'a week' }, { v: '14', hint: '2 weeks' }, { v: '31', hint: 'a month' }] }],
    run: (ctx) => {
      const ids = ctx.args.filter((a) => a.includes('.'))
      const days = ctx.args.find((a) => /^\d+$/.test(a))
      return { ok: true, out: <Cal calendars={ids} days={Math.min(31, Math.max(1, parseInt(days ?? '7', 10) || 7))} /> }
    },
  },
  {
    name: 'space',
    usage: 'space [s|m|l|xl]',
    summary: 'empty room between cards on a view (only shows while editing)',
    args: [{ kind: 'enum', values: ['s', 'm', 'l', 'xl'], optional: true }],
    run: () => ({ ok: true, out: null }),
  },
  {
    name: 'player',
    usage: 'player media_player.x',
    summary: 'a media player with its controls: cover, time bar, play / pause, skip, volume, shuffle, repeat, source',
    args: [{ kind: 'entity', domains: ['media_player'], optional: false }],
    run: (ctx) => ({ ok: true, out: <MediaCard entity={ctx.args.find((a) => a.startsWith('media_player.'))} /> }),
  },
  {
    name: 'weather',
    aliases: ['wx'],
    usage: 'weather [weather.entity]',
    summary: 'now and the week ahead',
    args: [{ kind: 'entity', domains: ['weather'], optional: true }],
    run: (ctx) => ({ ok: true, out: <Weather entity={ctx.args.find((a) => a.startsWith('weather.'))} /> }),
  },
  {
    name: 'glance',
    usage: 'glance <entity…>',
    summary: 'entities at a glance: name, icon and state (options in the card window)',
    args: [{ kind: 'entity', hint: 'entities, any number' }, { kind: 'entity', optional: true }, { kind: 'entity', optional: true }, { kind: 'entity', optional: true }, { kind: 'entity', optional: true }, { kind: 'entity', optional: true }, { kind: 'entity', optional: true }, { kind: 'entity', optional: true }],
    run: (ctx) => ({ ok: true, out: <Glance line={['glance', ...ctx.args].join(' ')} /> }),
  },
  {
    name: 'heading',
    usage: 'heading [text]',
    summary: 'a section heading, for grouping cards on a view · no text: a divider line',
    args: [],
    run: (ctx) => ({ ok: true, out: ctx.args.length ? <div className="text-[1.35em] font-semibold text-[var(--t-text)]">{ctx.args.join(' ')}</div> : <Divider /> }),
  },
  {
    name: 'events',
    usage: 'events [log name]',
    summary: 'a live events log · each log has its own stream, set up in settings → events logs',
    args: [{ kind: 'enum', values: [], optional: true }],
    run: (ctx) => {
      const want = ctx.args.join(' ').toLowerCase()
      const logs = useEvents.getState().logs
      const log = want ? logs.find((l) => l.id === want || l.name.toLowerCase() === want) : logs[0]
      if (!log) return { ok: false, out: <Err>events: no log called “{want}” · logs: {logs.map((l) => l.name).join(', ')}</Err> }
      return { ok: true, out: <div className="h-72 min-h-0"><Tail log={log.id} /></div> }
    },
  },
  {
    name: 'tail',
    usage: 'tail [ours|all]',
    summary: 'first events log: things on your entities cards, or everything · more in settings → events logs',
    args: [{ kind: 'enum', values: ['ours', 'all'] }],
    run: (ctx) => {
      const m = ctx.args[0] === 'all' ? 'all' : 'ours'
      ctx.setTail(m)
      return { ok: true, out: <Hint>events log now shows {m === 'all' ? 'every change in Home Assistant' : 'things on your entities cards'}</Hint> }
    },
  },
  {
    name: 'go',
    aliases: ['open'],
    usage: 'go <dashboard>',
    summary: `switch dashboard: home ${DASHBOARDS.map((d) => d.id).join(' ')}`,
    args: [{ kind: 'enum', values: ['home', ...DASHBOARDS.map((d) => d.id)] }],
    run: (ctx) => {
      const id = ctx.args[0]
      if (id === 'home') {
        window.location.hash = ''
        return { ok: true }
      }
      const d = DASHBOARDS.find((x) => x.id === id)
      if (!d) return { ok: false, out: <Err>dashboards: home {DASHBOARDS.map((x) => x.id).join(' ')}</Err> }
      window.location.hash = d.hash
      return { ok: true }
    },
  },
  {
    name: 'history',
    aliases: ['hist', 'journal'],
    usage: 'history [day] [entity… | group]',
    summary: `the day as an ASCII timeline · day: today yesterday -1…-9 · any entities (history light.kitchen binary_sensor.front_door) or a group: ${GROUP_WORDS.join(' ')} · history cmds = commands you’ve run`,
    args: [{ kind: 'enum', values: ['today', 'yesterday', '-1', '-2', '-3', ...GROUP_WORDS, 'cmds'], optional: true }],
    run: (ctx) => {
      const words = ctx.args.map((w) => w.toLowerCase())
      if (words[0] === 'cmds' || words[0] === 'commands') {
        return {
          ok: true,
          out: (
            <div>
              {ctx.history.map((h, i) => (
                <div key={i} className="whitespace-pre">
                  <span className={T.dim}>{String(i + 1).padStart(4)} </span>
                  {h}
                </div>
              ))}
            </div>
          ),
        }
      }
      let offset = 0
      let groups: LaneGroup[] = []
      const ids: string[] = []
      for (const w of words) {
        const d = parseDay(w)
        if (d !== null) {
          offset = d
          continue
        }
        if (w.includes('.')) {
          if (!ctx.entities[w]) return { ok: false, out: <Err>history: no entity {w}</Err> }
          ids.push(w)
          continue
        }
        const g = findGroup(w)
        if (!g) return { ok: false, out: <Err>history: unknown "{w}" · days: today yesterday -1…-{daylog.maxDaysBack}{GROUP_WORDS.length ? ` · groups: ${GROUP_WORDS.join(' ')}` : ''} · entities like light.kitchen · cmds</Err> }
        groups = [...groups, g]
      }
      if (ids.length) groups = [...groups, ...lanesFor(ids, ctx.entities)]
      // Nothing named: lights, doors and motion from Home Assistant.
      if (!groups.length) groups = everydayLanes(ctx.entities, onYourCards())
      return { ok: true, out: <DayHistory offset={offset} groups={groups} /> }
    },
  },
  {
    name: 'theme',
    aliases: ['skin'],
    usage: 'theme [name] [light|dark]',
    summary: `switch the look: ${THEME_NAMES.join(' ')} · add light or dark`,
    args: [{ kind: 'enum', values: [...THEME_NAMES, 'light', 'dark'], optional: true }],
    run: (ctx) => {
      const words = ctx.args.map((a) => a.toLowerCase())
      const modeWord = words.find((w) => w === 'light' || w === 'dark') as Mode | undefined
      const want = words.find((w) => w !== 'light' && w !== 'dark')
      const current = useTermTheme.getState().name
      if (modeWord || want) {
        if (want && !(want in THEMES)) return { ok: false, out: <Err>themes: {THEME_NAMES.join(' ')} · modes: light dark</Err> }
        const st = useTermTheme.getState()
        if (want) st.set(want as ThemeName)
        if (modeWord) st.setMode(modeWord)
        const name = (want ?? current) as ThemeName
        const m = useTermTheme.getState().mode
        const shown = shownMode(name, m)
        return {
          ok: true,
          out: (
            <>
              <Ok>
                theme → <P>{name}</P> · {shown}
              </Ok>
              {shown !== m && <Hint>{name} is dark-only (the glow is the point) · light comes back with the other themes</Hint>}
            </>
          ),
        }
      }
      {
        return {
          ok: true,
          out: (
            <div>
              {THEME_NAMES.map((n) => (
                <div key={n} className="flex gap-3 whitespace-pre">
                  <span className={n === current ? T.green : T.dim}>{n === current ? '●' : '○'}</span>
                  <span className={T.cyan} style={{ width: '10ch' }}>
                    {n}
                  </span>
                  <span className={T.muted}>{THEMES[n].blurb}</span>
                  <span className={T.dim}>{THEMES[n].light ? 'dark · light' : 'dark only'}</span>
                </div>
              ))}
              <Hint>mode: {useTermTheme.getState().mode} · theme light / theme dark</Hint>
            </div>
          ),
        }
      }
    },
  },
  {
    name: 'settings',
    aliases: ['prefs', 'config'],
    usage: 'settings [section]',
    summary: 'open settings (Ctrl+,) · theme colours text prompt top layout alerts aliases',
    args: [{ kind: 'enum', values: ['theme', 'colours', 'text', 'prompt', 'dock', 'statusbar', 'events', 'layout', 'wall', 'alerts', 'aliases', 'permissions', 'connection', 'backup', 'dashboards'], optional: true }],
    run: (ctx) => {
      const want = ctx.args[0]?.toLowerCase().replace('colors', 'colours')
      const tabs = ['theme', 'colours', 'text', 'prompt', 'dock', 'statusbar', 'events', 'layout', 'wall', 'alerts', 'aliases', 'permissions', 'connection', 'backup', 'dashboards'] as const
      if (want && !tabs.includes(want as (typeof tabs)[number])) return { ok: false, out: <Err>sections: {tabs.join(' ')}</Err> }
      useTermSettings.getState().show(want as (typeof tabs)[number] | undefined)
      return { ok: true, out: <Hint>settings open{want ? ` · ${want}` : ''} · esc to close</Hint> }
    },
  },
  {
    name: 'undo',
    aliases: ['u'],
    usage: 'undo [list]',
    summary: 'put back your last on / off / toggle / dim / colour / scene (this session) · undo list shows the stack',
    args: [{ kind: 'enum', values: ['list'], optional: true }],
    run: async (ctx) => {
      const { stack, pop, push } = useUndo.getState()
      if (ctx.args[0] === 'list') {
        if (!stack.length) return { ok: true, out: <Hint>nothing to undo yet</Hint> }
        return {
          ok: true,
          out: (
            <div>
              {[...stack].reverse().map((u, i) => (
                <div key={u.at + u.what} className="whitespace-pre">
                  <span className={T.dim}>{String(i + 1).padStart(3)} </span>
                  <span className={i === 0 ? T.text : T.muted}>{u.what}</span>
                  <span className={T.dim}> · {new Date(u.at).toLocaleTimeString(undefined, { hour12: false })} · {u.snaps.length} {u.snaps.length === 1 ? 'entity' : 'entities'}</span>
                </div>
              ))}
              <Hint>undo puts back #1</Hint>
            </div>
          ),
        }
      }
      const last = pop()
      if (!last) return { ok: false, out: <Err>nothing to undo · on, off, toggle, dim, colour and scenes can be undone</Err> }
      const results = []
      for (const s of last.snaps) results.push(await restore(s))
      const ok = results.every(Boolean)
      if (!ok) push(last) // keep it so you can try again
      return {
        ok,
        out: ok ? (
          <Ok>
            undid <P>{last.what}</P>
            {last.snaps.length > 1 ? ` · ${last.snaps.length} lights restored` : ''}
          </Ok>
        ) : (
          <Err>couldn’t fully undo {last.what} · run undo again to retry</Err>
        ),
      }
    },
  },
  {
    name: 'power',
    aliases: ['htop', 'watts'],
    usage: 'power [today]',
    summary: 'htop for watts: every power sensor live, with cost per hour · power today: kWh and cost from HA’s Energy settings',
    args: [{ kind: 'enum', values: ['today'], optional: true }],
    run: (ctx) => ({ ok: true, out: <PowerTop by={ctx.args[0] === 'today' ? 'today' : 'now'} /> }),
  },
  {
    name: 'notify',
    aliases: ['alerts'],
    usage: 'notify [rule on|off] · notify test',
    summary: 'list alert rules and switch them on or off · add and edit them in settings → alerts',
    args: [{ kind: 'enum', values: ['test'], optional: true }, { kind: 'enum', values: ['on', 'off'], optional: true }],
    run: (ctx) => {
      const st = useAlertRules.getState()
      const [what, val] = ctx.args.map((a) => a.toLowerCase())
      if (what === 'test') {
        deliver({ id: 'test', kind: 'test', level: 'warn', text: 'test alert · this is how alerts look', at: Date.now(), line: true })
        return { ok: true, out: <Hint>sent a test alert</Hint> }
      }
      if (what) {
        if (val !== 'on' && val !== 'off') return { ok: false, out: <Err>notify {what} on · notify {what} off</Err> }
        const r = st.rules.find((x) => x.id === what)
        const sys = st.system.find((x) => x.id === what)
        if (r) st.patch(r.id, { enabled: val === 'on' })
        else if (sys) st.patchSystem(sys.id, { enabled: val === 'on' })
        else return { ok: false, out: <Err>no rule “{what}” · run notify to list them</Err> }
        return { ok: true, out: <Ok>{what}: {val}</Ok> }
      }
      const ents = ctx.entities
      const ways = (x: { line: boolean; sound: boolean; popup: boolean }) => ['line', 'sound', 'popup'].filter((k) => x[k as 'line']).join('+') || 'nothing'
      return {
        ok: true,
        out: (
          <div>
            {st.rules.map((r) => (
              <div key={r.id} className="whitespace-pre">
                <span className={r.enabled ? T.green : T.dim}>{r.enabled ? '● on ' : '○ off'}</span>
                <span className={T.cyan}>{' ' + r.id.padEnd(12)}</span>
                <span className={T.text}>{String(ents[r.entity]?.attributes.friendly_name ?? r.entity)} {describeTrigger(r, ents[r.entity])}</span>
                <span className={T.dim}> · {ways(r)}</span>
              </div>
            ))}
            {st.system.map((s) => (
              <div key={s.id} className="whitespace-pre">
                <span className={s.enabled ? T.green : T.dim}>{s.enabled ? '● on ' : '○ off'}</span>
                <span className={T.cyan}>{' ' + s.id.padEnd(12)}</span>
                <span className={T.muted}>{s.label}</span>
                <span className={T.dim}> · {ways(s)}</span>
              </div>
            ))}
            <Hint>notify door-open off · notify test · add alerts and choose line / sound / popup in settings → alerts</Hint>
          </div>
        ),
      }
    },
  },
  {
    name: 'tree',
    aliases: ['explorer'],
    usage: 'tree [domain]',
    summary: 'your home as a folder tree, like an editor’s explorer: areas › devices › entities · tree domain groups by kind',
    args: [{ kind: 'enum', values: ['domain'], optional: true }],
    run: (ctx) => ({ ok: true, out: <Explorer opts={ctx.args[0] === 'domain' ? { group: 'domain' } : {}} /> }),
  },
  {
    name: 'hafetch',
    aliases: ['neofetch', 'fetch'],
    usage: 'hafetch',
    summary: 'neofetch for your house: version, integrations, areas, devices, entities, who’s home, lights on…',
    args: [],
    run: () => ({ ok: true, out: <HaFetch /> }),
  },
  {
    name: 'top',
    usage: 'top [rows]',
    summary: 'htop for the event bus: which entities change most since the page loaded, live · e.g. top 30',
    args: [{ kind: 'number', hint: 'rows, default 15', optional: true, presets: [{ v: '5', hint: 'rows' }, { v: '10', hint: 'rows' }, { v: '15', hint: 'rows' }, { v: '25', hint: 'rows' }] }],
    run: (ctx) => ({ ok: true, out: <BusTop rows={Math.min(100, Math.max(1, parseInt(ctx.args[0] ?? '15', 10) || 15))} /> }),
  },
  {
    name: 'feed',
    usage: 'feed',
    summary: 'the recent alerts this session (newest first) · live',
    args: [],
    run: () => ({ ok: true, out: <AlertFeed /> }),
  },
  {
    name: 'ents',
    aliases: ['entities', 'find'],
    usage: 'ents [words|domain.]',
    summary: 'browse every entity: ents (domains) · ents battery · ents sensor. · [+] adds one to your entities card',
    args: [{ kind: 'enum', values: [], optional: true }],
    run: (ctx) => ({ ok: true, out: <EntityBrowser query={ctx.line.replace(/^\s*\S+\s*/, '')} /> }),
  },
  {
    name: 'dock',
    usage: 'dock [add|rm|move|group|reset] …',
    summary: 'arrange your entities card: dock add <entity> [group] · dock rm · dock move <entity> <group> · dock group new|rm|rename · dock reset · easier in settings → entities cards',
    args: [
      { kind: 'enum', values: ['show', 'add', 'rm', 'move', 'group', 'reset'], optional: true },
      { kind: 'target', extra: [], optional: true },
      { kind: 'enum', values: [], optional: true },
    ],
    run: (ctx) => {
      const st = useTopLayout.getState()
      const [sub, a, ...rest] = ctx.args
      const b = rest.join(' ')
      const ent = (w?: string) => (w ? resolveEntity(w, ctx.entities) : null)
      if (!sub) {
        return {
          ok: true,
          out: (
            <div>
              {st.groups.map((g) => (
                <div key={g.id} className="whitespace-pre">
                  <span className={T.violet}>{g.title.padEnd(14)}</span>
                  <span className={T.muted}>{g.items.length ? g.items.join('  ') : '(empty)'}</span>
                </div>
              ))}
              <Hint>dock add sensor.waze_travel_time travel · dock move fan climate · dock group new climate · settings → entities cards to drag things around</Hint>
            </div>
          ),
        }
      }
      if (sub === 'show') {
        const name = [a, ...rest].filter(Boolean).join(' ')
        const d = name ? st.docks.find((x) => x.id === name || x.name === name.toLowerCase()) : st.docks.find((x) => x.id === st.active)
        if (!d) return { ok: false, out: <Err>no dock called {name} · docks: {st.docks.map((x) => x.name).join(', ')}</Err> }
        return { ok: true, out: <Top run={ctx.run ?? (() => undefined)} dock={d.id} /> }
      }
      if (sub === 'reset') {
        st.reset()
        return { ok: true, out: <Ok>entities card back to the default layout</Ok> }
      }
      if (sub === 'add' || sub === 'move') {
        const id = ent(a)
        if (!id) return { ok: false, out: <Err>no entity “{a ?? ''}” · find one with <P>ents</P></Err> }
        const where = st.add(id, b || undefined)
        return {
          ok: true,
          out: (
            <>
              <Ok>
                <P>{id}</P> {sub === 'move' ? 'moved to' : 'added to'} {where}
              </Ok>
              {!approved(id) && /^(light|switch|fan|input_boolean|scene)\./.test(id) && <Hint>shown read-only: controlling it needs your approval first</Hint>}
            </>
          ),
        }
      }
      if (sub === 'rm' || sub === 'remove') {
        const id = ent(a)
        return id && st.remove(id) ? { ok: true, out: <Ok>removed {id} from the entities card</Ok> } : { ok: false, out: <Err>{a ?? 'that'} isn’t on the entities card</Err> }
      }
      if (sub === 'group') {
        const [verb, name, ...more] = [a, ...rest]
        const g = name ? findTopGroup(name) : undefined
        if (verb === 'new' && name) return { ok: true, out: <Ok>group {st.newGroup([name, ...more].join(' '))}</Ok> }
        if (verb === 'rm' && g) {
          st.removeGroup(g.id)
          return { ok: true, out: <Ok>group {g.title} removed{g.items.length ? ` (with ${g.items.length} items)` : ''}</Ok> }
        }
        if (verb === 'rename' && g && more.length) {
          st.renameGroup(g.id, more.join(' '))
          return { ok: true, out: <Ok>group {g.title} → {more.join(' ').toLowerCase()}</Ok> }
        }
        return { ok: false, out: <Err>dock group new &lt;name&gt; · dock group rm &lt;name&gt; · dock group rename &lt;name&gt; &lt;new&gt;</Err> }
      }
      return { ok: false, out: <Err>dock add · rm · move · group · reset</Err> }
    },
  },
  {
    name: 'press',
    usage: 'press <button entity>',
    summary: 'press a button or input_button (e.g. an IR remote button) · allowed ones only',
    args: [{ kind: 'enum', values: [], optional: false }],
    run: async (ctx) => {
      const id = ctx.args[0]
      if (!id || !/^(button|input_button)\./.test(id) || !ctx.entities[id]) return { ok: false, out: <Err>press button.something · find one with <P>ents button.</P></Err> }
      const name = String(ctx.entities[id].attributes.friendly_name ?? id)
      const ok = await pressAny(id, name)
      return { ok, out: ok ? <Ok>pressed <P>{name}</P></Ok> : <Err>{name}: not pressed (allowed in settings → permissions?)</Err> }
    },
  },
  {
    name: 'media',
    usage: 'media <player> [play|next|prev|on|off|vol N]',
    summary: 'media player: what’s playing, or control it · allowed ones only',
    args: [{ kind: 'enum', values: [], optional: false }, { kind: 'enum', values: ['play', 'next', 'prev', 'on', 'off', 'vol'], optional: true }],
    run: async (ctx) => {
      const [id, act, n] = ctx.args
      const e = id ? ctx.entities[id] : undefined
      if (!e || !id.startsWith('media_player.')) return { ok: false, out: <Err>media media_player.something · find one with <P>ents media_player.</P></Err> }
      const name = String(e.attributes.friendly_name ?? id)
      if (!act) {
        const title = [e.attributes.media_title, e.attributes.media_artist].filter(Boolean).join(' · ')
        const vol = typeof e.attributes.volume_level === 'number' ? Math.round((e.attributes.volume_level as number) * 100) : null
        return { ok: true, out: <div><P>{name}</P> <span className={T.text}>{e.state}</span>{title && <span className={T.muted}> · {title}</span>}{vol !== null && <span className={T.dim}> · volume {vol}%</span>}</div> }
      }
      const action = act === 'play' ? 'play_pause' : act === 'prev' ? 'previous' : act === 'vol' ? 'volume' : act
      if (!['play_pause', 'next', 'previous', 'on', 'off', 'volume'].includes(action)) return { ok: false, out: <Err>play next prev on off vol N</Err> }
      if (action === 'volume' && !Number.isFinite(Number(n))) return { ok: false, out: <Err>media {id} vol 30</Err> }
      const ok = await mediaControl(id, name, action as MediaAction, Number(n))
      return { ok, out: ok ? <Ok><P>{name}</P> {act}{action === 'volume' ? ` ${n}%` : ''}</Ok> : <Err>{name}: didn’t work (allowed in settings → permissions?)</Err> }
    },
  },
  {
    name: 'doctor',
    aliases: ['dr', 'health'],
    usage: 'doctor [-q]',
    summary: 'health check: Z-Wave nodes and batteries, backups, updates, devices, network · -q only problems',
    args: [{ kind: 'enum', values: ['-q'], optional: true }],
    run: (ctx) => {
      const sections = diagnose(ctx.entities, useHa.getState().connection?.haVersion)
      const bad = sections.some((s) => s.checks.some((c) => c.level === 'bad'))
      return { ok: !bad, out: <DoctorReport sections={sections} quiet={ctx.args[0] === '-q'} /> }
    },
  },
  {
    name: 'alias',
    usage: 'alias [name[="line"]]',
    summary: 'name a command or a chain: alias movie="off ceiling; dim tv-top 20" · alias lists them',
    args: [{ kind: 'enum', values: [], optional: true }],
    run: (ctx) => {
      const { aliases, set } = useAliases.getState()
      const raw = ctx.line.replace(/^\s*\S+\s*/, '')
      if (!raw) {
        const names = Object.keys(aliases)
        if (!names.length)
          return {
            ok: true,
            out: (
              <div>
                <Hint>no aliases yet · they're saved in this browser</Hint>
                <div className={T.muted}>
                  try <P>alias movie="off ceiling; dim tv-top 20; dim tv-bottom 10"</P>
                </div>
                <div className={T.muted}>
                  or <P>alias bed="off living && on bedroom/ceiling"</P> · chains: ; always · && if it worked · || if it failed
                </div>
              </div>
            ),
          }
        return {
          ok: true,
          out: (
            <div>
              {names.sort().map((n) => (
                <div key={n} className="whitespace-pre">
                  <span className={T.cyan}>{n}</span>
                  <span className={T.dim}>=</span>
                  <span className={T.text}>"{aliases[n]}"</span>
                </div>
              ))}
            </div>
          ),
        }
      }
      const m = /^([^\s=]+)\s*(?:=\s*(.*))?$/.exec(raw)
      if (!m) return { ok: false, out: <Err>usage: alias name="line"</Err> }
      const name = m[1].toLowerCase()
      if (m[2] === undefined) {
        return aliases[name] ? { ok: true, out: <div><span className={T.cyan}>{name}</span><span className={T.dim}>=</span>"{aliases[name]}"</div> } : { ok: false, out: <Err>no alias called {name}</Err> }
      }
      const body = m[2].trim().replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1').trim()
      if (!ALIAS_NAME.test(name)) return { ok: false, out: <Err>alias names: letters, digits, - and _</Err> }
      if (name === 'alias' || name === 'unalias') return { ok: false, out: <Err>{name} can't be an alias</Err> }
      if (!body) return { ok: false, out: <Err>alias {name} needs a line: alias {name}="…"</Err> }
      try {
        expand(body, { ...aliases, [name]: body })
      } catch (e) {
        return { ok: false, out: <Err>{(e as Error).message}</Err> }
      }
      const shadows = find(name)
      set(name, body)
      return {
        ok: true,
        out: (
          <>
            <Ok>
              alias <P>{name}</P> → {body}
            </Ok>
            {shadows && <Hint>this hides the built-in {shadows.name} command until you unalias {name}</Hint>}
          </>
        ),
      }
    },
  },
  {
    name: 'unalias',
    usage: 'unalias <name> | -a',
    summary: 'forget an alias (-a forgets them all)',
    args: [{ kind: 'enum', values: [], optional: false }],
    run: (ctx) => {
      const { remove, clear } = useAliases.getState()
      const name = ctx.args[0]?.toLowerCase()
      if (!name) return { ok: false, out: <Err>usage: unalias name · unalias -a</Err> }
      if (name === '-a') {
        clear()
        return { ok: true, out: <Ok>all aliases removed</Ok> }
      }
      return remove(name) ? { ok: true, out: <Ok>alias {name} removed</Ok> } : { ok: false, out: <Err>no alias called {name}</Err> }
    },
  },
  {
    name: 'sleep',
    aliases: ['wait'],
    usage: 'sleep <30s|5m|1h>',
    summary: 'pause a chain: sleep 10m && off kettle · runs only while this tab is open · Ctrl+C cancels',
    args: [{ kind: 'number', hint: '30s · 5m · 1h', presets: [{ v: '30s', hint: '30 seconds' }, { v: '1m', hint: 'a minute' }, { v: '5m', hint: '5 minutes' }, { v: '10m', hint: '10 minutes' }, { v: '30m', hint: 'half an hour' }, { v: '1h', hint: 'an hour' }] }],
    run: async (ctx) => {
      const ms = parseDuration(ctx.args[0] ?? '')
      if (ms === null || ms <= 0) return { ok: false, out: <Err>sleep 30s · sleep 5m · sleep 1h</Err> }
      if (ms > 12 * 3_600_000) return { ok: false, out: <Err>12h at most</Err> }
      const done = await new Promise<boolean>((resolve) => {
        if (ctx.signal.aborted) return resolve(false)
        const t = setTimeout(() => resolve(true), ms)
        ctx.signal.addEventListener('abort', () => {
          clearTimeout(t)
          resolve(false)
        })
      })
      return done ? { ok: true, out: <Hint>slept {ctx.args[0]}</Hint> } : { ok: false, out: <Err>cancelled (Ctrl+C)</Err> }
    },
  },
  {
    name: 'layout',
    usage: 'layout',
    summary: 'how views are laid out (the same on every screen; change it in View settings)',
    args: [],
    run: () => ({ ok: true, out: <Hint>every view keeps the same layout on any screen · arrange cards, docks and the terminal with the pencil → View settings</Hint> }),
  },
  {
    name: 'fullscreen',
    aliases: ['fs', 'full'],
    usage: 'fullscreen',
    summary: 'toggle full screen (esc also exits)',
    args: [],
    run: async () => {
      const on = await toggleFullscreen()
      return { ok: true, out: <Hint>{on ? 'full screen · fs or esc to exit' : 'windowed · fs for full screen'}</Hint> }
    },
  },
  {
    name: 'pin',
    usage: 'pin <command>',
    summary: 'keep a live view pinned above the session: pin cam, pin watch net',
    args: [{ kind: 'enum', values: [] }],
    run: (ctx) => {
      if (!ctx.args.length) return { ok: false, out: <Err>pin what? e.g. pin cam · pin watch net · pin watch tv-top</Err> }
      return ctx.pin(ctx.args.join(' '))
    },
  },
  {
    name: 'unpin',
    usage: 'unpin [n|all]',
    summary: 'remove a pinned view (default: the newest)',
    args: [{ kind: 'enum', values: ['all', '1', '2', '3'], optional: true }],
    run: (ctx) => ctx.unpin(ctx.args[0]),
  },
  { name: 'clear', aliases: ['cls'], usage: 'clear', summary: 'clear the screen (ctrl+l)', args: [], run: (ctx) => (ctx.clear(), { ok: true }) },
]

/** Every command; `go` (switch dashboard) only when this build has other dashboards (the Terminal-only edition has none). */
export const COMMANDS: Command[] = ALL_COMMANDS.filter((c) => c.name !== 'go' || DASHBOARDS.length > 0)

/** Commands that only show things, so pinning them can never repeat an action. */
export const PINNABLE = ['cam', 'tree', 'top', 'hafetch', 'watch', 'status', 'doctor', 'power', 'feed', 'dock', 'log', 'history', 'chart', 'net', 'temp', 'cal', 'weather', 'player', 'space', 'events', 'heading', 'glance', 'ls', 'help']

/** Line colours for chart series, in order. */
const CHART_COLOURS = ['var(--t-cyan)', 'var(--t-amber)', 'var(--t-violet)', 'var(--t-green)', 'var(--t-red)']

export function find(name: string): Command | undefined {
  const n = name.toLowerCase()
  return COMMANDS.find((c) => c.name === n || c.aliases?.includes(n))
}

/** Split a line into words, keeping "quoted words" together. */
export function tokenize(line: string): string[] {
  return (line.match(/"[^"]*"|\S+/g) ?? []).map((w) => w.replace(/^"|"$/g, ''))
}
