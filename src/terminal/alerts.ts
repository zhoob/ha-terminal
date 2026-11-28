// Live alerts: rules (any entity, a trigger, and how it reaches you: line / sound / popup) checked
// against every HA update, plus built-in ones read from Home Assistant itself (something on your cards going
// offline, HA notifications, updates, low batteries, Z-Wave). Rules are yours, made in Settings → Alerts and
// saved in this browser; nothing is set up for one house. Nothing here changes Home Assistant.
import type { HassEntities, HassEntity } from 'home-assistant-js-websocket'
import { create } from 'zustand'
import type { Connection } from 'home-assistant-js-websocket'
import { alerts, projectRules, type AlertRule, type AlertTrigger, type SystemAlert } from '@/config/alerts.config'
import { useTabs } from './tabs'
import { formatValue, useTopLayout } from './topLayout'

export type Alert = { id: string; kind: string; level: 'warn' | 'info' | 'bad' | 'ok'; text: string; at: number; line?: boolean; sound?: boolean; popup?: boolean }
export type { AlertRule, AlertTrigger, SystemAlert }

// ---------------------------------------------------------------- rules store

const RULES_KEY = 'ha-terminal-alert-rules'
const SYSTEM_KEY = 'ha-terminal-alert-system'
const loadJson = <T,>(key: string, fallback: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null')
    return v ?? fallback
  } catch {
    return fallback
  }
}
const saveJson = (key: string, v: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(v))
  } catch {
    /* per-viewer preference only */
  }
}

type RulesState = {
  rules: AlertRule[]
  system: SystemAlert[]
  upsert: (r: AlertRule) => void
  patch: (id: string, p: Partial<AlertRule>) => void
  remove: (id: string) => void
  patchSystem: (id: SystemAlert['id'], p: Partial<SystemAlert>) => void
  reset: () => void
}

/** Your rules. An install that ran before rules stopped being built in keeps the project's ones, saved once as its own. */
function loadRules(): AlertRule[] {
  const saved = loadJson<AlertRule[] | null>(RULES_KEY, null)
  if (saved) return saved
  const FLAG = 'ha-terminal-alert-rules-kept'
  try {
    // Used before = anything of ours saved already (one-time flags like this one don't count).
    const usedBefore = Object.keys(localStorage).some((k) => k.startsWith('ha-terminal-') && !k.endsWith('-kept'))
    if (!localStorage.getItem(FLAG) && usedBefore) {
      localStorage.setItem(FLAG, '1')
      saveJson(RULES_KEY, projectRules)
      return projectRules
    }
    localStorage.setItem(FLAG, '1')
  } catch {
    /* per-viewer preference only */
  }
  return alerts.rules
}

/** The built-in alerts, with your on/off and delivery choices kept (labels and new ones come from the code). */
function loadSystem(): SystemAlert[] {
  const saved = loadJson<SystemAlert[]>(SYSTEM_KEY, [])
  return alerts.system.map((d) => {
    const mine = saved.find((x) => x.id === d.id)
    return mine ? { ...d, enabled: mine.enabled, line: mine.line, sound: mine.sound, popup: mine.popup } : d
  })
}

export const useAlertRules = create<RulesState>((set, get) => ({
  rules: loadRules(),
  system: loadSystem(),
  upsert: (r) => {
    const rules = get().rules.some((x) => x.id === r.id) ? get().rules.map((x) => (x.id === r.id ? r : x)) : [...get().rules, r]
    saveJson(RULES_KEY, rules)
    set({ rules })
  },
  patch: (id, p) => {
    const rules = get().rules.map((x) => (x.id === id ? { ...x, ...p } : x))
    saveJson(RULES_KEY, rules)
    set({ rules })
  },
  remove: (id) => {
    const rules = get().rules.filter((x) => x.id !== id)
    saveJson(RULES_KEY, rules)
    set({ rules })
  },
  patchSystem: (id, p) => {
    const system = get().system.map((x) => (x.id === id ? { ...x, ...p } : x))
    saveJson(SYSTEM_KEY, system)
    set({ system })
  },
  /** Built-in alerts back to how they start (your own rules are kept). */
  reset: () => {
    saveJson(SYSTEM_KEY, alerts.system)
    set({ system: alerts.system })
  },
}))

export const newRuleId = () => `r${Date.now().toString(36)}`

// ---------------------------------------------------------------- describing rules

const name = (e?: HassEntity, fallback = '') => String(e?.attributes.friendly_name ?? fallback)
const unitOf = (e?: HassEntity) => String(e?.attributes.unit_of_measurement ?? '')
const isNumeric = (e?: HassEntity) => !!e && e.state !== '' && Number.isFinite(Number(e.state))

/** Which triggers make sense for an entity. */
export function triggersFor(e?: HassEntity): AlertTrigger[] {
  if (!e) return ['change']
  if (isNumeric(e)) return ['above', 'below', 'change']
  if (e.state === 'on' || e.state === 'off') return ['on', 'off', 'change']
  return ['change']
}

/** "turns on", "goes above 70%"… for the rule list. */
export function describeTrigger(r: AlertRule, e?: HassEntity) {
  const u = unitOf(e)
  if (r.trigger === 'above') return `goes above ${r.value ?? '?'}${u}`
  if (r.trigger === 'below') return `goes below ${r.value ?? '?'}${u}`
  if (r.trigger === 'change') return 'changes'
  const v = formatValue({ ...(e ?? ({ entity_id: r.entity, attributes: {} } as HassEntity)), state: r.trigger } as HassEntity).text
  // Binary sensors read by their device class ("becomes open", "becomes detected"); switches "turn on".
  return r.entity.startsWith('binary_sensor.') ? `becomes ${v}` : `turns ${r.trigger}`
}

const dur = (ms: number) => {
  const m = Math.round(ms / 60000)
  return m < 1 ? `${Math.max(1, Math.round(ms / 1000))}s` : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

function textFor(r: AlertRule, a: HassEntity, b: HassEntity) {
  const n = name(b, r.entity)
  const base =
    r.message?.trim() ||
    (r.trigger === 'above' || r.trigger === 'below'
      ? `${n} ${r.trigger} ${r.value}${unitOf(b)}`
      : r.trigger === 'change'
        ? `${n}: ${formatValue(a).text} → ${formatValue(b).text}`
        : `${n} ${formatValue(b).text}`)
  const extra = r.trigger === 'above' || r.trigger === 'below' ? ` (${formatValue(b).text})` : r.trigger === 'off' && a.state === 'on' ? ` · after ${dur(Date.now() - new Date(a.last_changed).getTime())}` : ''
  return base + extra
}

function fires(r: AlertRule, a: HassEntity, b: HassEntity) {
  if (a.state === b.state) return false
  if (r.trigger === 'on') return a.state !== 'on' && b.state === 'on'
  if (r.trigger === 'off') return a.state === 'on' && b.state === 'off'
  if (r.trigger === 'change') return !['unavailable', 'unknown'].includes(b.state)
  const x = Number(a.state)
  const y = Number(b.state)
  if (!Number.isFinite(x) || !Number.isFinite(y) || r.value === undefined) return false
  return r.trigger === 'above' ? x <= r.value && y > r.value : x >= r.value && y < r.value
}

// ---------------------------------------------------------------- detection

const gone = (s?: string) => !s || s === 'unavailable' || s === 'unknown'
const lastSent = new Map<string, number>()

/** Alerts caused by going from `prev` to `next` (disabled rules and quick repeats dropped). */
export function detect(prev: HassEntities, next: HassEntities): Alert[] {
  if (!Object.keys(prev).length) return [] // first load: nothing has "happened"
  const { rules, system } = useAlertRules.getState()
  const at = Date.now()
  const out: Alert[] = []
  const push = (a: Omit<Alert, 'at'>) => {
    const key = `${a.id}:${a.text.replace(/\s\(.*\)$/, '')}`
    if ((lastSent.get(key) ?? 0) > at - alerts.quietSeconds * 1000) return
    lastSent.set(key, at)
    out.push({ ...a, at })
  }

  for (const r of rules) {
    if (!r.enabled) continue
    const a = prev[r.entity]
    const b = next[r.entity]
    if (!a || !b || !fires(r, a, b)) continue
    const level = r.trigger === 'on' || r.trigger === 'above' || r.trigger === 'below' ? 'warn' : 'info'
    push({ id: r.id, kind: r.id, level, text: textFor(r, a, b), line: r.line, sound: r.sound, popup: r.popup })
  }

  const off = system.find((s) => s.id === 'offline')
  if (off?.enabled) {
    for (const id of onYourCards()) {
      const a = prev[id]?.state
      const b = next[id]?.state
      if (a === b) continue
      const n = name(next[id] ?? prev[id], id)
      if (!gone(a) && gone(b)) push({ id: `off-${id}`, kind: 'offline', level: 'bad', text: `${n} went offline`, line: off.line, sound: off.sound, popup: off.popup })
      if (gone(a) && !gone(b) && a !== undefined) push({ id: `off-${id}`, kind: 'offline', level: 'ok', text: `${n} is back`, line: off.line, sound: false, popup: false })
    }
  }

  // Updates: Home Assistant's update entities turn on when there's something new to install.
  const up = system.find((s) => s.id === 'update')
  if (up?.enabled) {
    for (const id in next) {
      if (!id.startsWith('update.')) continue
      const a = prev[id]?.state
      const b = next[id]
      if (a !== 'off' || b.state !== 'on') continue
      const v = b.attributes.latest_version ? ` (${String(b.attributes.latest_version)})` : ''
      push({ id, kind: 'update', level: 'info', text: `update available: ${name(b, id)}${v}`, line: up.line, sound: up.sound, popup: up.popup })
    }
  }

  // Batteries: any battery sensor crossing 15% on its way down.
  const bat = system.find((s) => s.id === 'battery')
  if (bat?.enabled) {
    for (const id in next) {
      const b = next[id]
      if (!id.startsWith('sensor.') || b.attributes.device_class !== 'battery' || isPhoneBattery(id, next)) continue
      const x = Number(prev[id]?.state)
      const y = Number(b.state)
      if (Number.isFinite(x) && Number.isFinite(y) && x >= 15 && y < 15) push({ id, kind: 'battery', level: 'warn', text: `${name(b, id)} battery low (${Math.round(y)}%)`, line: bat.line, sound: bat.sound, popup: bat.popup })
    }
  }

  const zw = system.find((s) => s.id === 'zwave')
  if (zw?.enabled) {
    for (const id in next) {
      if (!id.endsWith('_node_status') || !id.startsWith('sensor.')) continue
      const a = prev[id]?.state
      const b = next[id]?.state
      const node = id.slice(7, -12).replace(/_/g, ' ')
      if (a && b === 'dead' && a !== 'dead') push({ id, kind: 'zwave', level: 'bad', text: `z-wave node ${node} is dead`, line: zw.line, sound: zw.sound, popup: zw.popup })
      if (a === 'dead' && b && b !== 'dead') push({ id, kind: 'zwave', level: 'ok', text: `z-wave node ${node} is back (${b})`, line: zw.line, sound: false, popup: false })
    }
  }
  return out
}

/** Phones and tablets (the HA app adds a battery state sensor beside the level): they run flat all the time, so
 *  low-battery checks leave them out. */
export function isPhoneBattery(id: string, entities: HassEntities) {
  const base = id.replace(/_battery(_level)?$/, '')
  return base !== id && !!entities[`${base}_battery_state`]
}

/** Everything on your cards: entities card items and what's beside them, and any entity named in a card's line.
 *  Stateless things (buttons, scenes, scripts, events) are left out: they're "unknown" most of the time. */
export function onYourCards(): Set<string> {
  const lay = useTopLayout.getState()
  const ids = new Set<string>([...lay.groups, ...lay.docks.flatMap((d) => d.groups)].flatMap((g) => g.items))
  for (const t of useTabs.getState().tabs)
    for (const v of [...t.views, ...t.panes, ...t.panes.flatMap((p) => p.tabs ?? [])]) for (const m of v.line.matchAll(/\b[a-z_]+\.[a-z0-9_]+\b/g)) ids.add(m[0])
  for (const id of [...ids]) if (/^(button|input_button|scene|script|event|app)\./.test(id)) ids.delete(id)
  return ids
}

/** Home Assistant's own notifications (persistent notifications) as alerts when they appear. Returns a stop function. */
export function watchNotifications(conn: Connection) {
  let stop: (() => void) | undefined
  let cancelled = false
  conn
    .subscribeMessage<{ type: 'current' | 'added' | 'removed' | 'updated'; notifications: Record<string, { notification_id: string; title?: string | null; message: string }> }>(
      (msg) => {
        if (msg.type !== 'added') return
        const s = useAlertRules.getState().system.find((x) => x.id === 'notify')
        if (!s?.enabled) return
        for (const n of Object.values(msg.notifications)) {
          const text = [n.title?.trim(), n.message.trim().split('\n')[0]].filter(Boolean).join(': ')
          deliver({ id: `notify-${n.notification_id}`, kind: 'notify', level: 'info', text: text.length > 160 ? text.slice(0, 157) + '…' : text, at: Date.now(), line: s.line, sound: s.sound, popup: s.popup })
        }
      },
      { type: 'persistent_notification/subscribe' },
    )
    .then((u) => {
      if (cancelled) void u()
      else stop = () => void u()
    })
    .catch(() => {
      /* older Home Assistant: no notification feed */
    })
  return () => {
    cancelled = true
    stop?.()
  }
}

// ---------------------------------------------------------------- delivery

/** Alerts on their way into the session, plus the recent ones (for the Output tab and `feed`). */
export const useAlertFeed = create<{ last: Alert | null; n: number; recent: Alert[]; push: (a: Alert) => void }>((set, get) => ({
  last: null,
  n: 0,
  recent: [],
  push: (a) => set({ last: a, n: get().n + 1, recent: [...get().recent.slice(-199), a] }),
}))

/** Send an alert the ways its rule asks for: a session line, a beep, a desktop popup. */
export function deliver(a: Alert) {
  if (a.line !== false) useAlertFeed.getState().push(a)
  else useAlertFeed.setState((s) => ({ recent: [...s.recent.slice(-199), a] }))
  if (a.sound) beep()
  if (a.popup && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification('Home', { body: a.text, tag: a.id, silent: !!a.sound })
    } catch {
      /* some browsers only allow notifications from a service worker */
    }
  }
}

/** Ask the browser for desktop popups (must come from a click). */
export async function allowPopups() {
  if (typeof Notification === 'undefined') return 'unsupported'
  if (Notification.permission === 'default') return Notification.requestPermission()
  return Notification.permission
}

/** A short two-tone beep (Web Audio, no file). Browsers allow it after any click or key press on the page. */
let ctx: AudioContext | null = null
export function beep() {
  try {
    ctx ??= new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(880, ctx.currentTime)
    o.frequency.setValueAtTime(660, ctx.currentTime + 0.09)
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.24)
  } catch {
    /* no audio: the line still shows */
  }
}
