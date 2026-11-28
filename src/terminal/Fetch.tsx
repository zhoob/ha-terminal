// `hafetch` (user 2026-11-19: neofetch for your house): a house drawn in block characters next to facts about
// your Home Assistant, all read from it: version, location, time zone, units, integrations, areas, devices,
// entities, automations, people home, lights on, the weather, and this dashboard's theme. Read-only.
import { useEffect, useState } from 'react'
import { useHa, useHaSelect } from '@/ha/store'
import { useNow } from '@/ha/useData'
import { busStart } from './busStats'
import { readRegistries } from './areaNames'
import { countsAsLight, lightsOn, useLightRules, useSource } from './houseSources'
import { T, useTermTheme } from './theme'

const HOUSE = [
  '          ▄▄██▄▄          ',
  '       ▄██▀▀  ▀▀██▄       ',
  '    ▄██▀    ▄▄    ▀██▄    ',
  '  ▄█▀     ▄█▀▀█▄     ▀█▄  ',
  ' ██       █▄  ▄█       ██ ',
  ' ██        ▀██▀        ██ ',
  ' ██    ▄▄   ██   ▄▄    ██ ',
  ' ██   █▀▀█▄▄██▄▄█▀▀█   ██ ',
  ' ██   ▀▄▄▀  ██  ▀▄▄▀   ██ ',
  ' ██         ██         ██ ',
  ' ▀█▄▄▄▄▄▄▄▄▄██▄▄▄▄▄▄▄▄▄█▀ ',
]

type Config = { version?: string; location_name?: string; time_zone?: string; unit_system?: { temperature?: string; length?: string }; components?: string[] }

const ago = (ms: number) => {
  const m = Math.floor(ms / 60_000)
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`
}

export function HaFetch() {
  const conn = useHa((s) => s.connection)
  useLightRules((s) => s)
  const nums = useHaSelect((entities) => {
    const all = Object.values(entities)
    const perDomain: Record<string, number> = {}
    for (const e of all) {
      const d = e.entity_id.split('.')[0]
      perDomain[d] = (perDomain[d] ?? 0) + 1
    }
    const people = all.filter((e) => e.entity_id.startsWith('person.'))
    const autos = all.filter((e) => e.entity_id.startsWith('automation.'))
    return {
      total: all.length,
      perDomain,
      on: lightsOn(entities),
      lightTotal: all.filter(countsAsLight).length,
      people: people.length,
      home: people.filter((p) => p.state === 'home').length,
      updates: all.filter((e) => e.entity_id.startsWith('update.') && e.state === 'on').length,
      autos: autos.length,
      autosOn: autos.filter((a) => a.state === 'on').length,
    }
  })
  const [user, setUser] = useState<string | null>(null)
  const theme = useTermTheme((s) => s.name)
  const mode = useTermTheme((s) => s.mode)
  const weather = useSource('weather')
  const now = useNow(60_000)
  const [cfg, setCfg] = useState<Config | null>(null)
  const [reg, setReg] = useState<{ areas: number; devices: number } | null>(null)
  useEffect(() => {
    if (!conn) return
    conn.sendMessagePromise<Config>({ type: 'get_config' }).then(setCfg).catch(() => setCfg({}))
    conn.sendMessagePromise<{ name?: string }>({ type: 'auth/current_user' }).then((u) => setUser(u?.name ?? null)).catch(() => setUser(null))
    readRegistries(conn)
      .then((r) => setReg({ areas: r.areas.length, devices: r.devices.length }))
      .catch(() => setReg(null))
  }, [conn])

  const count = (d: string) => nums.perDomain[d] ?? 0
  const domains = Object.keys(nums.perDomain).length
  // The same count as the status bar (your counter, or the lights that count: see Settings → Your home).
  const { on, lightTotal, home, updates } = nums
  const integrations = new Set((cfg?.components ?? []).map((c) => c.split('.').pop())).size
  const name = (user ?? 'you').toLowerCase().replace(/\s+/g, '')
  const host = (cfg?.location_name ?? 'home').toLowerCase().replace(/\s+/g, '-')

  const rows: [string, string][] = [
    ['OS', `Home Assistant ${cfg?.version ?? conn?.haVersion ?? ''}`.trim()],
    ['Host', cfg?.location_name ?? '…'],
    ['Time zone', cfg?.time_zone ?? '…'],
    ['Units', cfg?.unit_system ? `${cfg.unit_system.temperature ?? ''} · ${cfg.unit_system.length ?? ''}` : '…'],
    ['Integrations', cfg ? String(integrations) : '…'],
    ['Areas', reg ? String(reg.areas) : '—'],
    ['Devices', reg ? String(reg.devices) : '—'],
    ['Entities', `${nums.total} in ${domains} domains`],
    ['Automations', `${nums.autos} (${nums.autosOn} on)`],
    ['Scripts / scenes', `${count('script')} / ${count('scene')}`],
    ['People home', nums.people ? `${home} of ${nums.people}` : '—'],
    ['Lights on', useLightRules.getState().counter ? `${on}` : `${on} of ${lightTotal}`],
    ['Updates', updates ? `${updates} waiting` : 'up to date'],
    ['Weather', weather ? `${Math.round(Number(weather.attributes.temperature))}° ${weather.state}` : '—'],
    ['Shell', `ha-terminal · up ${ago(now - busStart)}`],
    ['Theme', `${theme} (${mode})`],
  ]
  const label = Math.max(...rows.map(([k]) => k.length))
  const swatch = ['--t-red', '--t-amber', '--t-green', '--t-cyan', '--t-violet', '--t-pink', '--t-text', '--t-muted']

  return (
    <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
      <pre className="leading-[1.15] text-[var(--t-cyan)]" aria-hidden>
        {HOUSE.join('\n')}
      </pre>
      <div className="min-w-0 whitespace-pre">
        <div>
          <span className={T.cyan}>{name}</span>
          <span className={T.dim}>@</span>
          <span className={T.cyan}>{host}</span>
        </div>
        <div className={T.dim}>{'─'.repeat(name.length + host.length + 1)}</div>
        {rows.map(([k, v]) => (
          <div key={k}>
            <span className={T.violet}>{k.padEnd(label)}</span>
            <span className={T.dim}> : </span>
            <span className={T.text}>{v}</span>
          </div>
        ))}
        <div className="mt-2 flex">
          {swatch.map((c) => (
            <span key={c} className="inline-block h-[1.1em] w-[3ch]" style={{ background: `var(${c})` }} aria-hidden />
          ))}
        </div>
      </div>
    </div>
  )
}
