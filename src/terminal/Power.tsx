// `power`: an htop-style live view of where the watts are going, from Home Assistant only (user 2026-11-18:
// nothing set up for one house). "now" lists every power sensor HA has (device_class power), live, with what it
// costs per hour at your price. "today" lists the grid and the devices in HA's Energy settings with today's kWh
// and cost. The price and currency come from Energy settings and HA's own config. Read-only.
import type { Connection, HassEntity } from 'home-assistant-js-websocket'
import { useEffect, useState } from 'react'
import { isUnavailable, useHa, useHaSelect } from '@/ha/store'
import { cn } from '@/lib/utils'
import { Fill } from './Out'
import { targets } from './registry'
import { T, bar } from './theme'
import type { PowerOpts } from './powerOpts'

type Source = { type: string; stat_energy_from?: string; number_energy_price?: number | null; entity_energy_price?: string | null; flow_from?: { stat_energy_from: string; number_energy_price?: number | null; entity_energy_price?: string | null }[] }
type Prefs = { energy_sources: Source[]; device_consumption: { stat_consumption: string; name?: string }[] }
type Energy = { grid: string[]; devices: { id: string; name?: string }[]; price: number | null; priceEntity: string | null; currency: string; today: Record<string, number> }

const fmtW = (w: number) => (w >= 1000 ? `${(w / 1000).toFixed(2)} kW` : `${w < 10 ? w.toFixed(1) : Math.round(w)} W`)

/** Today's change of one statistic (kWh), from the recorder. */
async function todayKwh(conn: Connection, id: string) {
  const r = await conn.sendMessagePromise<{ change?: number | null }>({ type: 'recorder/statistic_during_period', statistic_id: id, calendar: { period: 'day' }, types: ['change'] })
  return Number(r?.change ?? 0)
}

/** Energy settings (grid, devices, price), HA's currency, and today's kWh for each. Refreshed every 2 minutes. */
function useEnergy(): Energy | null | 'none' {
  const conn = useHa((s) => s.connection)
  const [energy, setEnergy] = useState<Energy | null | 'none'>(null)
  useEffect(() => {
    if (!conn) return
    let alive = true
    const load = async () => {
      try {
        const [prefs, cfg] = await Promise.all([conn.sendMessagePromise<Prefs | null>({ type: 'energy/get_prefs' }), conn.sendMessagePromise<{ currency?: string }>({ type: 'get_config' })])
        if (!prefs) return alive && setEnergy('none')
        const grids = prefs.energy_sources.filter((s) => s.type === 'grid')
        // Newer HA has one grid entry per meter; older HA lists them under flow_from.
        const flows = grids.flatMap((g) => (g.flow_from?.length ? g.flow_from : g.stat_energy_from ? [g as Required<Pick<Source, 'stat_energy_from'>> & Source] : []))
        const grid = flows.map((f) => f.stat_energy_from!).filter(Boolean)
        const price = flows.find((f) => typeof f.number_energy_price === 'number')?.number_energy_price ?? null
        const priceEntity = flows.find((f) => f.entity_energy_price)?.entity_energy_price ?? null
        const devices = prefs.device_consumption.map((d) => ({ id: d.stat_consumption, name: d.name }))
        const ids = [...grid, ...devices.map((d) => d.id)]
        const kwh = await Promise.all(ids.map((id) => todayKwh(conn, id).catch(() => NaN)))
        if (alive) setEnergy({ grid, devices, price, priceEntity, currency: cfg?.currency ?? 'USD', today: Object.fromEntries(ids.map((id, i) => [id, kwh[i]])) })
      } catch {
        if (alive) setEnergy('none')
      }
    }
    void load()
    const t = setInterval(load, 120_000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [conn])
  return energy
}

/** opts: the power use card's options (which ones, at most how many, idle / offline / cost, notes); the command uses the defaults. */
export function PowerTop({ by = 'now', opts = {} }: { by?: 'now' | 'today'; opts?: PowerOpts }) {
  const energy = useEnergy()
  const en = energy && energy !== 'none' ? energy : null
  // Only the power sensors, the price entity and Energy's devices: not every update in the house.
  const entities = useHaSelect((all) => {
    const out: Record<string, HassEntity> = {}
    for (const id in all) if (id.startsWith('sensor.') && all[id].attributes.device_class === 'power') out[id] = all[id]
    if (en?.priceEntity && all[en.priceEntity]) out[en.priceEntity] = all[en.priceEntity]
    for (const d of en?.devices ?? []) if (all[d.id]) out[d.id] = all[d.id]
    return out
  })
  // The price: a fixed one, or a price entity's current value, from Energy settings.
  const price = en ? (en.price ?? (en.priceEntity ? Number(entities[en.priceEntity]?.state) : NaN)) : NaN
  const hasPrice = Number.isFinite(price) && opts.cost !== false
  const notes = opts.notes !== false
  const hidden = (id: string) => !!opts.hide?.includes(id)
  const money = (n: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency: en?.currency ?? 'USD', maximumFractionDigits: 2 }).format(n)
  const perHour = (c: number) => (c >= 0.01 ? `${money(c)}/h` : `<${money(0.01)}/h`)
  const nameOf = (id: string, given?: string) => (given ?? String(entities[id]?.attributes.friendly_name ?? id)).toLowerCase()
  const pathOf = (id: string) => targets.find((x) => x.entity === id)?.path
  const W = 14

  const head = notes && (
    <div className="whitespace-normal">
      <span className={T.violet}>power</span>
      <span className={T.dim}>
        {' '}
        · {by === 'today' ? 'today, from Energy settings' : 'live, from power sensors'}
        {hasPrice ? ` · ${money(price)}/kWh` : en ? ' · no price in Energy settings' : ''} · power {by === 'today' ? 'now' : 'today'} for the other view
      </span>
    </div>
  )

  if (by === 'today') {
    if (energy === null) return <div>{head}<div className={T.dim}>reading Energy settings…</div></div>
    if (!en || (!en.grid.length && !en.devices.length)) return <div>{head}<div className={T.dim}>Nothing in Home Assistant’s Energy settings yet. Add your grid meter and devices in Settings → Dashboards → Energy.</div></div>
    const rows = en.devices.map((d) => ({ id: d.id, label: nameOf(d.id, d.name), kwh: en.today[d.id] })).filter((r) => !hidden(r.id))
      .sort((a, b) => (b.kwh || 0) - (a.kwh || 0))
      .slice(0, opts.max ?? Infinity)
    const grid = en.grid.reduce((s, id) => s + (Number.isFinite(en.today[id]) ? en.today[id] : 0), 0)
    const peak = Math.max(...rows.map((r) => r.kwh || 0), grid, 0.001)
    const line = (label: string, kwh: number, tone: string, key: string, path?: string) => (
      <div key={key}>
        <span>{'  '}</span>
        {path ? <Fill path={path} className={tone}>{label.slice(0, 28).padEnd(29)}</Fill> : <span className={tone}>{label.slice(0, 28).padEnd(29)}</span>}
        <span className={T.amber}>{bar(Number.isFinite(kwh) ? Math.max(4, (kwh / peak) * 100) : 0, W)}</span>
        <span className={T.text}>{(Number.isFinite(kwh) ? `${kwh.toFixed(2)} kWh` : '—').padStart(11)}</span>
        <span className={T.muted}>{(hasPrice && Number.isFinite(kwh) ? money(kwh * price) : '').padStart(9)}</span>
      </div>
    )
    return (
      <div className="whitespace-pre">
        {head}
        {en.grid.length > 0 && <div className="mt-1">{line('from the grid', grid, T.text, 'grid')}</div>}
        {rows.length > 0 && <div className={cn(T.dim, 'mt-1 border-b border-[var(--t-border-soft)]')}>{'  device'.padEnd(31)}{''.padEnd(W)}{'today'.padStart(11)}{(hasPrice ? 'cost' : '').padStart(9)}</div>}
        {rows.map((r) => line(r.label, r.kwh, T.text, r.id, pathOf(r.id)))}
        {notes && <div className={cn(T.dim, 'mt-1 whitespace-normal')}>refreshes every 2 min · devices and price come from Settings → Dashboards → Energy</div>}
      </div>
    )
  }

  // Now: every power sensor, biggest first.
  const sensors = Object.values(entities)
    .filter((e) => e.entity_id.startsWith('sensor.') && e.attributes.device_class === 'power')
    .map((e) => {
      const unit = String(e.attributes.unit_of_measurement ?? 'W')
      const v = Number(e.state)
      const watts = Number.isFinite(v) ? (unit === 'kW' ? v * 1000 : unit === 'mW' ? v / 1000 : v) : 0
      return { id: e.entity_id, label: nameOf(e.entity_id), watts, off: isUnavailable(e) }
    })
    .filter((r) => !hidden(r.id) && (opts.idle !== true || r.watts > 0 || r.off) && (opts.offline !== true || !r.off))
    .sort((a, b) => b.watts - a.watts)
    .slice(0, opts.max ?? Infinity)
  // Two names that look the same in 28 characters (two channels of one device): show their ends instead.
  const clash = sensors.filter((r) => sensors.some((o) => o !== r && o.label.slice(0, 28) === r.label.slice(0, 28)))
  for (const r of clash) r.label = r.label.length > 28 ? '…' + r.label.slice(-27) : r.label + ' · ' + r.id.split('.')[1].slice(-8)
  if (!sensors.length) return <div>{head}<div className={T.dim}>{opts.idle || opts.hide?.length ? 'Nothing using power right now.' : 'No power sensors in Home Assistant (sensors measuring watts). Smart plugs and energy meters usually add them.'}</div></div>
  const peak = Math.max(...sensors.map((r) => r.watts), 1)
  return (
    <div className="whitespace-pre">
      {head}
      <div className={cn(T.dim, 'mt-1 border-b border-[var(--t-border-soft)]')}>
        {'  sensor'.padEnd(31)}
        {''.padEnd(W)}
        {'now'.padStart(11)}
        {(hasPrice ? 'per hr' : '').padStart(10)}
      </div>
      {sensors.map((r) => {
        const tone = r.off ? T.red : r.watts > 0 ? T.text : T.dim
        const path = pathOf(r.id)
        return (
          <div key={r.id}>
            <span>{'  '}</span>
            {path ? <Fill path={path} className={tone}>{r.label.slice(0, 28).padEnd(29)}</Fill> : <span className={tone}>{r.label.slice(0, 28).padEnd(29)}</span>}
            <span className={r.watts >= 1000 ? T.red : r.watts >= 40 ? T.amber : T.green} style={{ opacity: r.watts > 0 ? 1 : 0.35 }}>
              {bar(r.watts > 0 ? Math.max(4, (r.watts / peak) * 100) : 0, W)}
            </span>
            <span className={tone}>{(r.off ? 'offline' : fmtW(r.watts)).padStart(11)}</span>
            <span className={T.muted}>{(hasPrice && r.watts > 0 ? perHour((r.watts / 1000) * price) : '').padStart(10)}</span>
          </div>
        )
      })}
      {notes && <div className={cn(T.dim, 'mt-1 whitespace-normal')}>live · {sensors.length} power sensors from Home Assistant · power today for kWh and cost · pin power keeps it on top</div>}
    </div>
  )
}
