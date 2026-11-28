// Checks behind `doctor` (read-only). The view is in Doctor.tsx.
// Everything is found in Home Assistant itself (user 2026-11-18: nothing set up for one house), so it works with
// anyone's setup: updates from the update domain, disk from System Monitor, backups from HA's backup sensors,
// Z-Wave from its node status sensors, devices from what's on your cards, the internet from your picked speed
// sensors and any WAN / connectivity sensors. A section only shows when its sensors exist.
import type { HassEntities, HassEntity } from 'home-assistant-js-websocket'
import { isPhoneBattery, onYourCards } from './alerts'
import { sourceId, useHouseSources } from './houseSources'

export type Level = 'ok' | 'warn' | 'bad' | 'info'
/** entity: tap the line for its more-info window. items: the things behind a count ("25 updates"), each tappable. */
export type Check = { level: Level; text: string; hint?: string; entity?: string; items?: { text: string; entity?: string }[] }
export type Section = { title: string; checks: Check[] }

/** When to warn: the same for everyone, unless a health check card sets its own (opts.doctor). */
const DEFAULT_LIMITS = { minDiskGiB: 10, backupMaxAgeHours: 48, minDownMbps: 20, batteryBad: 15, batteryWarn: 30 }
export type Limits = typeof DEFAULT_LIMITS
export { DEFAULT_LIMITS as LIMITS }

/** Every section a health check can have, in order (each only shows when its sensors exist). */
export const SECTIONS = ['home assistant', 'backups', 'z-wave', 'batteries', 'your devices', 'network'] as const

const ago = (iso: string) => {
  const ms = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(ms)) return '?'
  const h = ms / 3_600_000
  return h < 1 ? `${Math.round(h * 60)}m ago` : h < 48 ? `${Math.round(h)}h ago` : `${Math.round(h / 24)}d ago`
}
const until = (iso: string) => {
  const ms = new Date(iso).getTime() - Date.now()
  if (!Number.isFinite(ms)) return '?'
  const h = ms / 3_600_000
  return ms < 0 ? 'overdue' : h < 1 ? `in ${Math.round(h * 60)}m` : `in ${Math.round(h)}h`
}
const num = (e: HassEntities, id?: string) => (id ? Number(e[id]?.state) : NaN)
const there = (e: HassEntities, id?: string) => !!id && !!e[id] && e[id].state !== 'unavailable' && e[id].state !== 'unknown'
const name = (x?: HassEntity, id = '') => String(x?.attributes.friendly_name ?? id)
const find = (e: HassEntities, test: (x: HassEntity) => boolean) => Object.values(e).find(test)?.entity_id

/** Run every check against a state snapshot. */
export function diagnose(e: HassEntities, haVersion?: string, own: Partial<Limits> = {}): Section[] {
  const LIMITS = { ...DEFAULT_LIMITS, ...own }
  LIMITS.batteryBad = Math.min(LIMITS.batteryBad, LIMITS.batteryWarn)
  const out: Section[] = []
  const all = Object.values(e)

  // Home Assistant itself
  const core: Check[] = [{ level: 'ok', text: `connected to Home Assistant ${haVersion ?? ''}`.trim() }]
  const updates = all.filter((s) => s.entity_id.startsWith('update.') && s.state === 'on')
  const coreUpd = updates.filter((u) => /home_assistant_(core|operating_system|supervisor)/.test(u.entity_id))
  core.push(
    coreUpd.length
      ? { level: 'warn', text: `${coreUpd.length} system update${coreUpd.length > 1 ? 's' : ''}: ${coreUpd.map((u) => `${u.attributes.title ?? u.entity_id} ${u.attributes.latest_version}`).join(', ')}`, hint: 'Settings → System → Updates', entity: coreUpd.length === 1 ? coreUpd[0].entity_id : undefined, items: coreUpd.length > 1 ? coreUpd.map((u) => ({ text: `${u.attributes.title ?? u.entity_id} ${u.attributes.latest_version}`, entity: u.entity_id })) : undefined }
      : { level: 'ok', text: 'Core, OS and Supervisor up to date' },
  )
  const other = updates.filter((u) => !coreUpd.includes(u))
  if (other.length) {
    const names = other.map((u) => `${String(u.attributes.title ?? u.attributes.friendly_name ?? u.entity_id).replace(/ update$/i, '')} ${u.attributes.installed_version}→${u.attributes.latest_version}`)
    core.push({ level: 'warn', text: `${other.length} add-on / integration updates`, hint: names.slice(0, 6).join(' · ') + (names.length > 6 ? ` · +${names.length - 6} more` : ''), items: other.map((u, i) => ({ text: names[i], entity: u.entity_id })) })
  }
  // Free disk, from System Monitor (sensor …disk_free…), if it's set up.
  const diskId = find(e, (x) => x.entity_id.startsWith('sensor.') && /disk_free/.test(x.entity_id) && there(e, x.entity_id))
  const disk = num(e, diskId)
  if (Number.isFinite(disk)) core.push(disk < LIMITS.minDiskGiB ? { level: 'warn', text: `${disk.toFixed(1)} GiB disk free`, hint: `under ${LIMITS.minDiskGiB} GiB`, entity: diskId } : { level: 'ok', text: `${disk.toFixed(1)} GiB disk free`, entity: diskId })
  out.push({ title: 'home assistant', checks: core })

  // Backups, from Home Assistant's own backup sensors.
  const last = find(e, (x) => /^sensor\..*last_successful_automatic_backup$/.test(x.entity_id))
  const next = find(e, (x) => /^sensor\..*next_scheduled_automatic_backup$/.test(x.entity_id))
  const size = find(e, (x) => /^sensor\..*last_successful_automatic_backup_size$/.test(x.entity_id))
  const state = find(e, (x) => /^sensor\..*backup_manager_state$/.test(x.entity_id))
  if (last || next || state) {
    const bk: Check[] = []
    if (there(e, last)) {
      const hours = (Date.now() - new Date(e[last!].state).getTime()) / 3_600_000
      const gb = num(e, size)
      bk.push({ level: hours > LIMITS.backupMaxAgeHours ? 'bad' : 'ok', text: `last good backup ${ago(e[last!].state)}${Number.isFinite(gb) ? ` · ${(gb / 1024).toFixed(2)} GiB` : ''}`, hint: hours > LIMITS.backupMaxAgeHours ? `older than ${LIMITS.backupMaxAgeHours}h · check Settings → System → Backups` : undefined, entity: last })
    } else bk.push({ level: 'bad', text: 'no successful automatic backup found', hint: 'set up automatic backups in Settings → System → Backups' })
    if (there(e, next)) bk.push({ level: 'info', text: `next scheduled ${until(e[next!].state)}` })
    if (there(e, state) && e[state!].state !== 'idle') bk.push({ level: 'info', text: `backup manager: ${e[state!].state}` })
    out.push({ title: 'backups', checks: bk })
  }

  // Z-Wave, from Z-Wave JS's node status sensors (and its controller's, when there is one).
  const nodes = all.filter((s) => s.entity_id.startsWith('sensor.') && s.entity_id.endsWith('_node_status'))
  if (nodes.length) {
    const zw: Check[] = []
    const ctrl = find(e, (x) => /^sensor\..*controller_status$/.test(x.entity_id))
    if (ctrl) zw.push(e[ctrl].state === 'ready' ? { level: 'ok', text: 'controller ready', entity: ctrl } : { level: 'bad', text: `controller ${e[ctrl].state}`, entity: ctrl })
    const dead = nodes.filter((n) => n.state === 'dead')
    const prefix = (id: string) => id.replace(/^sensor\./, '').replace(/_node_status$/, '')
    const pretty = (p: string) => p.replace(/_/g, ' ')
    zw.push(dead.length ? { level: 'bad', text: `${dead.length} of ${nodes.length} nodes dead`, hint: dead.map((n) => { const p = prefix(n.entity_id); const seen = e[`sensor.${p}_last_seen`]?.state; return `${pretty(p)}${seen ? ` (last seen ${ago(seen)})` : ''}` }).join(' · ') + ' · re-plug or re-interview it, or remove it in Z-Wave JS', items: dead.map((n) => ({ text: pretty(prefix(n.entity_id)), entity: n.entity_id })) } : { level: 'ok', text: `all ${nodes.length} nodes alive or asleep` })
    out.push({ title: 'z-wave', checks: zw })
  }

  // Batteries: every battery sensor Home Assistant has, lowest first (only the low ones are listed).
  const batteries = all
    .filter((s) => s.entity_id.startsWith('sensor.') && s.attributes.device_class === 'battery' && Number.isFinite(Number(s.state)) && !isPhoneBattery(s.entity_id, e))
    .sort((a, b) => Number(a.state) - Number(b.state))
  if (batteries.length) {
    const low = batteries.filter((b) => Number(b.state) < LIMITS.batteryWarn)
    const bat: Check[] = low.length
      ? low.map((b) => ({ level: Number(b.state) < LIMITS.batteryBad ? ('bad' as const) : ('warn' as const), text: `${name(b, b.entity_id).replace(/ battery( level)?$/i, '')} battery ${Math.round(Number(b.state))}%`, hint: Number(b.state) < LIMITS.batteryBad ? 'replace or charge it soon' : undefined, entity: b.entity_id }))
      : [{ level: 'ok', text: `all ${batteries.length} batteries above ${LIMITS.batteryWarn}%` }]
    out.push({ title: 'batteries', checks: bat })
  }

  // Your devices: everything on your cards that can go offline (cameras included).
  const mine = [...onYourCards()].filter((id) => e[id] && !id.startsWith('sensor.') && !id.startsWith('binary_sensor.'))
  if (mine.length) {
    const down = mine.filter((id) => !there(e, id))
    out.push({ title: 'your devices', checks: [down.length ? { level: 'bad', text: `${down.length} unavailable: ${down.map((id) => name(e[id], id)).join(', ')}`, hint: 'check power and the integration', items: down.map((id) => ({ text: name(e[id], id), entity: id })) } : { level: 'ok', text: `all ${mine.length} things on your cards responding` }] })
  }

  // Network: your picked speed sensors, and any WAN / internet connectivity sensors or Tailscale.
  const picks = useHouseSources.getState().picks
  const dlId = sourceId('download', e, picks)
  const ulId = sourceId('upload', e, picks)
  const ping = find(e, (x) => x.entity_id.startsWith('sensor.') && /ping/.test(x.entity_id) && /ms/.test(String(x.attributes.unit_of_measurement ?? '')))
  const wans = all.filter((s) => s.entity_id.startsWith('binary_sensor.') && s.attributes.device_class === 'connectivity' && /wan|internet/i.test(`${s.entity_id} ${name(s)}`))
  const vpn = all.filter((s) => s.entity_id.startsWith('binary_sensor.') && /tailscale|wireguard|vpn/i.test(s.entity_id))
  const net: Check[] = []
  for (const w of wans) net.push(w.state === 'on' ? { level: 'ok', text: `${name(w)}: up`, entity: w.entity_id } : { level: 'bad', text: `${name(w)}: down`, entity: w.entity_id })
  const dl = num(e, dlId)
  const ul = num(e, ulId)
  const ms = num(e, ping)
  if (Number.isFinite(dl)) net.push({ level: dl < LIMITS.minDownMbps ? 'warn' : 'ok', text: `last speed test ↓${Math.round(dl)}${Number.isFinite(ul) ? ` ↑${Math.round(ul)}` : ''} Mbps${Number.isFinite(ms) ? ` · ${Math.round(ms)} ms` : ''}`, hint: dl < LIMITS.minDownMbps ? `download under ${LIMITS.minDownMbps} Mbps · run a new test, or check the router` : undefined, entity: dlId })
  for (const v of vpn) net.push(v.state === 'on' ? { level: 'ok', text: `${name(v)}: on`, entity: v.entity_id } : { level: 'warn', text: `${name(v)}: off`, entity: v.entity_id })
  if (net.length) out.push({ title: 'network', checks: net })

  return out
}
