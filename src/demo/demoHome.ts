// A pretend Home Assistant for trying HA Terminal and for its screenshots (user 2026-11-28: "add screenshots from
// demo setup"). Open the app with ?demo: a made-up flat answers like a real Home Assistant would (states, rooms,
// history, forecast, calendars), a few readings move every few seconds, and switching things works within the demo.
// Nothing here talks to a real Home Assistant.
import type { Connection, HassEntity } from 'home-assistant-js-websocket'

type Attrs = Record<string, unknown>
type Def = { id: string; state: string; area?: string; attrs: Attrs }

const MIN = 60_000
const now = () => Date.now()
const sec = (ms: number) => ms / 1000

// ---- the flat ------------------------------------------------------------------------------------------------------
const AREAS = [
  ['living_room', 'Living Room'],
  ['kitchen', 'Kitchen'],
  ['bedroom', 'Bedroom'],
  ['office', 'Office'],
  ['entrance', 'Entrance'],
] as const

const MEDIA_ALL = 1 | 2 | 4 | 8 | 16 | 32 | 128 | 256 | 2048 | 16384 | 32768 | 262144
const light = (id: string, name: string, area: string, on: boolean, extra: Attrs = {}): Def => ({
  id: `light.${id}`,
  state: on ? 'on' : 'off',
  area,
  attrs: { friendly_name: name, supported_color_modes: ['color_temp', 'hs'], color_mode: on ? 'color_temp' : null, brightness: on ? 180 : null, color_temp_kelvin: on ? 2900 : null, min_color_temp_kelvin: 2200, max_color_temp_kelvin: 6500, ...extra },
})
const sensor = (id: string, name: string, area: string | undefined, state: string, unit: string, device_class?: string, extra: Attrs = {}): Def => ({
  id: `sensor.${id}`,
  state,
  area,
  attrs: { friendly_name: name, unit_of_measurement: unit, ...(device_class ? { device_class, state_class: 'measurement' } : {}), ...extra },
})

const DEFS: Def[] = [
  light('living_room_ceiling', 'Living Room Ceiling', 'living_room', true, { brightness: 190 }),
  light('floor_lamp', 'Floor Lamp', 'living_room', true, { color_mode: 'hs', hs_color: [32, 70], brightness: 150 }),
  light('tv_backlight', 'TV Backlight', 'living_room', true, { color_mode: 'hs', hs_color: [268, 72], brightness: 120 }),
  light('kitchen_pendants', 'Kitchen Pendants', 'kitchen', false),
  light('bedside_lamp', 'Bedside Lamp', 'bedroom', false),
  light('bedroom_ceiling', 'Bedroom Ceiling', 'bedroom', false),
  light('desk_lamp', 'Desk Lamp', 'office', true, { brightness: 230, color_temp_kelvin: 4200 }),
  light('porch_light', 'Porch Light', 'entrance', false),
  { id: 'switch.fairy_lights', state: 'on', area: 'living_room', attrs: { friendly_name: 'Fairy Lights' } },
  { id: 'switch.coffee_machine', state: 'off', area: 'kitchen', attrs: { friendly_name: 'Coffee Machine' } },
  { id: 'fan.bedroom_fan', state: 'off', area: 'bedroom', attrs: { friendly_name: 'Bedroom Fan', percentage: 0, supported_features: 1 } },
  { id: 'input_boolean.guest_mode', state: 'off', attrs: { friendly_name: 'Guest Mode' } },
  { id: 'scene.movie_night', state: '2026-11-27T19:30:00+00:00', attrs: { friendly_name: 'Movie Night' } },
  { id: 'scene.good_morning', state: '2026-11-28T07:00:00+00:00', attrs: { friendly_name: 'Good Morning' } },
  { id: 'scene.all_off', state: '2026-11-27T23:10:00+00:00', attrs: { friendly_name: 'All Off' } },
  sensor('living_room_temperature', 'Living Room Temperature', 'living_room', '21.6', '°C', 'temperature'),
  sensor('living_room_humidity', 'Living Room Humidity', 'living_room', '47', '%', 'humidity'),
  sensor('bedroom_temperature', 'Bedroom Temperature', 'bedroom', '19.8', '°C', 'temperature'),
  sensor('office_co2', 'Office CO2', 'office', '612', 'ppm', 'carbon_dioxide'),
  sensor('fridge_power', 'Fridge Power', 'kitchen', '86', 'W', 'power'),
  sensor('desk_power', 'Desk Power', 'office', '142', 'W', 'power'),
  sensor('tv_power', 'TV Power', 'living_room', '96', 'W', 'power'),
  sensor('home_power', 'Home Power', undefined, '1240', 'W', 'power'),
  sensor('solar_power', 'Solar Power', undefined, '2380', 'W', 'power'),
  sensor('download_speed', 'Download Speed', undefined, '412.6', 'Mbit/s', 'data_rate'),
  sensor('upload_speed', 'Upload Speed', undefined, '38.2', 'Mbit/s', 'data_rate'),
  sensor('outdoor_temperature', 'Outdoor Temperature', 'entrance', '24.1', '°C', 'temperature'),
  sensor('phone_battery', 'Phone Battery', undefined, '76', '%', 'battery'),
  sensor('door_lock_battery', 'Door Lock Battery', 'entrance', '12', '%', 'battery'),
  sensor('disk_free', 'Disk Free', undefined, '41.2', 'GiB', 'data_size'),
  { id: 'binary_sensor.front_door', state: 'off', area: 'entrance', attrs: { friendly_name: 'Front Door', device_class: 'door' } },
  { id: 'binary_sensor.kitchen_motion', state: 'off', area: 'kitchen', attrs: { friendly_name: 'Kitchen Motion', device_class: 'motion' } },
  { id: 'binary_sensor.driveway_person', state: 'off', area: 'entrance', attrs: { friendly_name: 'Driveway Person', device_class: 'occupancy' } },
  { id: 'binary_sensor.bedroom_window', state: 'on', area: 'bedroom', attrs: { friendly_name: 'Bedroom Window', device_class: 'window' } },
  { id: 'lock.front_door', state: 'locked', area: 'entrance', attrs: { friendly_name: 'Front Door Lock' } },
  { id: 'camera.front_door', state: 'idle', area: 'entrance', attrs: { friendly_name: 'Front Door', entity_picture: '/demo/front-door.svg?token=demo', supported_features: 0 } },
  {
    id: 'media_player.living_room_speaker',
    state: 'playing',
    area: 'living_room',
    attrs: {
      friendly_name: 'Living Room Speaker',
      supported_features: MEDIA_ALL,
      volume_level: 0.42,
      is_volume_muted: false,
      media_title: 'Midnight Drive',
      media_artist: 'Neon Avenue',
      media_album_name: 'City Lights',
      media_duration: 245,
      media_position: 61,
      media_position_updated_at: new Date().toISOString(),
      app_name: 'Music',
      source: 'Music',
      source_list: ['Music', 'Radio', 'TV', 'Bluetooth'],
      shuffle: false,
      repeat: 'off',
      entity_picture: '/demo/cover.svg?token=demo',
    },
  },
  {
    id: 'weather.home',
    state: 'sunny',
    attrs: { friendly_name: 'Home', temperature: 24, apparent_temperature: 25, humidity: 52, pressure: 1016, wind_speed: 12, wind_speed_unit: 'km/h', pressure_unit: 'hPa', temperature_unit: '°C', uv_index: 6, supported_features: 3 },
  },
  { id: 'calendar.family', state: 'off', attrs: { friendly_name: 'Family' } },
  { id: 'calendar.bin_day', state: 'off', attrs: { friendly_name: 'Bin Day' } },
  { id: 'person.alex', state: 'home', attrs: { friendly_name: 'Alex' } },
  { id: 'person.sam', state: 'not_home', attrs: { friendly_name: 'Sam' } },
  { id: 'sun.sun', state: 'above_horizon', attrs: { friendly_name: 'Sun', elevation: 38, azimuth: 290 } },
  { id: 'update.home_assistant_core_update', state: 'on', attrs: { friendly_name: 'Home Assistant Core Update', installed_version: '2026.11.1', latest_version: '2026.11.3', title: 'Home Assistant Core' } },
  { id: 'update.zigbee_firmware', state: 'off', attrs: { friendly_name: 'Zigbee Firmware', installed_version: '7.4.2', latest_version: '7.4.2' } },
  { id: 'automation.porch_light_at_sunset', state: 'on', attrs: { friendly_name: 'Porch light at sunset' } },
  { id: 'automation.coffee_on_weekdays', state: 'on', attrs: { friendly_name: 'Coffee on weekdays' } },
]

/** The demo's devices the browser may control from the start (so its controls show). */
export const DEMO_CONTROLLABLE = DEFS.filter((d) => /^(light|switch|fan|input_boolean|scene|media_player)\./.test(d.id)).map((d) => d.id)

// ---- live state ------------------------------------------------------------------------------------------------------
type Row = { s: string; a: Attrs; c: string; lc: number; lu: number }
const state: Record<string, Row> = {}
const started = now()
for (const d of DEFS) state[d.id] = { s: d.state, a: d.attrs, c: `demo-${d.id}`, lc: sec(started - (5 + DEFS.indexOf(d) * 7) * MIN), lu: sec(started - 2 * MIN) }

type EntitiesCb = (msg: unknown) => void
const entitySubs = new Set<EntitiesCb>()
const eventSubs = new Set<(ev: unknown) => void>()

function change(id: string, s: string | undefined, a?: Attrs) {
  const row = state[id]
  if (!row) return
  const old: HassEntity = toEntity(id, row)
  const t = sec(now())
  const next: Row = { ...row, s: s ?? row.s, a: a ? { ...row.a, ...a } : row.a, lu: t, lc: s !== undefined && s !== row.s ? t : row.lc }
  state[id] = next
  const plus: Record<string, unknown> = { lu: t }
  if (s !== undefined && s !== row.s) Object.assign(plus, { s, lc: t })
  if (a) plus.a = a
  for (const cb of entitySubs) cb({ c: { [id]: { '+': plus } } })
  for (const cb of eventSubs) cb({ event_type: 'state_changed', data: { entity_id: id, old_state: old, new_state: toEntity(id, next) } })
}
const toEntity = (id: string, r: Row): HassEntity =>
  ({ entity_id: id, state: r.s, attributes: r.a, last_changed: new Date(r.lc * 1000).toISOString(), last_updated: new Date(r.lu * 1000).toISOString(), context: { id: r.c, parent_id: null, user_id: null } }) as HassEntity

// A few things move by themselves, like a lived-in home.
let ticker: ReturnType<typeof setInterval> | undefined
function startTicking() {
  if (ticker) return
  let n = 0
  ticker = setInterval(() => {
    n++
    const wobble = (base: number, by: number) => (base + (Math.random() - 0.5) * by).toFixed(0)
    change('sensor.home_power', wobble(1240, 260))
    change('sensor.desk_power', wobble(142, 30))
    if (n % 2) change('sensor.fridge_power', wobble(n % 6 < 3 ? 86 : 4, 6))
    if (n % 3 === 0) change('sensor.download_speed', (380 + Math.random() * 60).toFixed(1))
    if (n % 5 === 0) change('sensor.office_co2', wobble(620, 40))
    if (n % 7 === 0) change('binary_sensor.kitchen_motion', state['binary_sensor.kitchen_motion'].s === 'on' ? 'off' : 'on')
  }, 3000)
}

// ---- history ----------------------------------------------------------------------------------------------------------
/** A believable day: readings that drift with the hour, lights on in the evening, doors and motion now and then. */
function historyFor(id: string, from: number, to: number, attrs: boolean) {
  const row = state[id]
  if (!row) return []
  const out: { s: string; lu: number; a?: Attrs }[] = []
  const num = Number(row.s)
  const domain = id.split('.')[0]
  const hourOf = (t: number) => new Date(t).getHours() + new Date(t).getMinutes() / 60
  if (id === 'sun.sun') {
    for (let t = from; t < to; t += 15 * MIN) out.push({ s: hourOf(t) > 6.4 && hourOf(t) < 19.8 ? 'above_horizon' : 'below_horizon', lu: sec(t) })
  } else if (Number.isFinite(num) && domain === 'sensor') {
    for (let t = from; t <= to; t += 10 * MIN) {
      const h = hourOf(t)
      const day = id.includes('solar') ? Math.max(0, Math.sin(((h - 6.5) / 13) * Math.PI)) * 2 - 1 : Math.sin(((h - 9) / 24) * Math.PI * 2)
      const swing = id.includes('temperature') ? 2.2 : id.includes('power') ? num * 0.35 : id.includes('humidity') ? 6 : id.includes('co2') ? 120 : num * 0.08
      const v = id.includes('solar') ? Math.max(0, ((day + 1) / 2) * num * 1.15 + (day > -1 ? (Math.random() - 0.5) * 120 : 0)) : num + day * swing + (Math.random() - 0.5) * swing * 0.25
      out.push({ s: v.toFixed(id.includes('temperature') || id.includes('speed') ? 1 : 0), lu: sec(t) })
    }
  } else if (domain === 'light' || domain === 'switch' || domain === 'fan') {
    const seed = id.length
    const spans: [number, number][] = [[7 + (seed % 3) * 0.3, 8.2 + (seed % 2) * 0.4], [17.5 + (seed % 4) * 0.4, 23 - (seed % 3) * 0.5]]
    for (let t = from; t < to; t += 5 * MIN) {
      const h = hourOf(t)
      const on = spans.some(([a, b]) => h >= a && h < b)
      const s = on ? 'on' : 'off'
      if (!out.length || out[out.length - 1].s !== s) out.push({ s, lu: sec(t) })
    }
  } else if (domain === 'binary_sensor') {
    out.push({ s: 'off', lu: sec(from) })
    for (let t = from + 40 * MIN; t < to; t += (55 + (id.length % 5) * 23) * MIN) {
      out.push({ s: 'on', lu: sec(t) })
      out.push({ s: 'off', lu: sec(t + 3 * MIN) })
    }
  } else out.push({ s: row.s, lu: sec(from) })
  if (attrs) for (const p of out) p.a = row.a
  return out
}

// ---- forecast and calendars -----------------------------------------------------------------------------------------
const CONDITIONS = ['sunny', 'partlycloudy', 'rainy', 'cloudy', 'sunny', 'partlycloudy', 'sunny', 'lightning-rainy']
const forecast = (hourly: boolean) =>
  Array.from({ length: hourly ? 24 : 7 }, (_, i) => {
    const t = new Date()
    if (hourly) t.setHours(t.getHours() + i + 1, 0, 0, 0)
    else t.setDate(t.getDate() + i + 1)
    return { datetime: t.toISOString(), condition: CONDITIONS[(i + (hourly ? 3 : 0)) % CONDITIONS.length], temperature: hourly ? 24 - Math.abs(12 - i) * 0.6 : 22 + ((i * 3) % 7), templow: hourly ? undefined : 13 + (i % 4), precipitation_probability: [5, 20, 70, 40, 10, 25, 0, 80][i % 8] }
  })

function calendar(id: string) {
  const day = (offset: number, h?: number, m = 0) => {
    const d = new Date()
    d.setDate(d.getDate() + offset)
    if (h === undefined) return { date: d.toISOString().slice(0, 10) }
    d.setHours(h, m, 0, 0)
    return { dateTime: d.toISOString() }
  }
  if (id === 'calendar.bin_day') return [{ summary: 'Recycling bin out', start: day(2), end: day(3) }, { summary: 'Green waste bin out', start: day(9), end: day(10) }]
  return [
    { summary: 'Dentist', start: day(0, 15, 30), end: day(0, 16, 15), location: 'High Street' },
    { summary: 'Football practice', start: day(1, 17), end: day(1, 18, 30) },
    { summary: 'Dinner with Jo & Kim', start: day(2, 19), end: day(2, 22) },
    { summary: 'School holidays', start: day(4), end: day(6) },
    { summary: 'Car service', start: day(5, 9), end: day(5, 10) },
  ]
}

// ---- registries -----------------------------------------------------------------------------------------------------
const registries = {
  'config/area_registry/list': AREAS.map(([area_id, name]) => ({ area_id, name, aliases: [], floor_id: null, icon: null, labels: [], picture: null })),
  'config/device_registry/list': DEFS.filter((d) => d.area).map((d) => ({ id: `dev-${d.id}`, name: String(d.attrs.friendly_name), name_by_user: null, area_id: d.area, disabled_by: null, entry_type: null, manufacturer: 'Demo', model: 'Demo device' })),
  'config/entity_registry/list': DEFS.map((d) => ({ entity_id: d.id, area_id: null, device_id: d.area ? `dev-${d.id}` : null, platform: 'demo', unique_id: d.id, hidden_by: null, disabled_by: null, entity_category: null, name: null })),
}

// ---- actions --------------------------------------------------------------------------------------------------------
function callService(domain: string, service: string, id: string, data: Attrs) {
  const row = state[id]
  if (!row) return
  if (domain === 'light') {
    if (service === 'turn_off') return change(id, 'off', { brightness: null, color_mode: null })
    const b = typeof data.brightness_pct === 'number' ? Math.round((data.brightness_pct / 100) * 255) : typeof data.brightness === 'number' ? data.brightness : ((row.a.brightness as number) ?? 200)
    return change(id, 'on', { brightness: b, color_mode: data.hs_color ? 'hs' : ((row.a.color_mode as string) ?? 'color_temp'), ...(data.hs_color ? { hs_color: data.hs_color } : {}), ...(data.color_temp_kelvin ? { color_temp_kelvin: data.color_temp_kelvin, color_mode: 'color_temp' } : {}) })
  }
  if (service === 'turn_on') return change(id, domain === 'media_player' ? 'idle' : 'on')
  if (service === 'turn_off') return change(id, 'off')
  if (service === 'toggle') return change(id, row.s === 'on' ? 'off' : 'on')
  if (domain === 'media_player') {
    const pos = Number(row.a.media_position) + (row.s === 'playing' ? sec(now()) - sec(Date.parse(String(row.a.media_position_updated_at))) : 0)
    if (service === 'media_play_pause') return change(id, row.s === 'playing' ? 'paused' : 'playing', { media_position: Math.round(pos), media_position_updated_at: new Date().toISOString() })
    if (service === 'media_next_track' || service === 'media_previous_track') return change(id, undefined, { media_position: 0, media_position_updated_at: new Date().toISOString() })
    if (service === 'volume_set') return change(id, undefined, { volume_level: data.volume_level })
    if (service === 'volume_mute') return change(id, undefined, { is_volume_muted: data.is_volume_muted })
    if (service === 'media_seek') return change(id, undefined, { media_position: data.seek_position, media_position_updated_at: new Date().toISOString() })
    if (service === 'shuffle_set') return change(id, undefined, { shuffle: data.shuffle })
    if (service === 'repeat_set') return change(id, undefined, { repeat: data.repeat })
    if (service === 'select_source') return change(id, undefined, { source: data.source })
  }
}

// ---- the connection -----------------------------------------------------------------------------------------------
type Listener = () => void
const listeners: Record<string, Set<Listener>> = {}

export function demoConnection(): Connection {
  const conn = {
    haVersion: '2026.11.3',
    connected: true,
    addEventListener(ev: string, fn: Listener) {
      ;(listeners[ev] ??= new Set()).add(fn)
    },
    removeEventListener(ev: string, fn: Listener) {
      listeners[ev]?.delete(fn)
    },
    async ping() {
      return
    },
    async subscribeEvents(cb: (ev: unknown) => void) {
      eventSubs.add(cb)
      return async () => void eventSubs.delete(cb)
    },
    async subscribeMessage(cb: (msg: unknown) => void, msg: { type: string; forecast_type?: string }) {
      if (msg.type === 'subscribe_entities') {
        entitySubs.add(cb)
        setTimeout(() => cb({ a: Object.fromEntries(Object.entries(state).map(([id, r]) => [id, { s: r.s, a: r.a, c: r.c, lc: r.lc, lu: r.lu }])) }), 0)
        startTicking()
        return async () => void entitySubs.delete(cb)
      }
      if (msg.type === 'weather/subscribe_forecast') setTimeout(() => cb({ type: msg.forecast_type, forecast: forecast(msg.forecast_type === 'hourly') }), 0)
      // No video in the demo: the camera shows its still picture.
      if (msg.type === 'camera/webrtc/offer') setTimeout(() => cb({ type: 'error', code: 'demo', message: 'No video in the demo' }), 0)
      if (msg.type === 'frontend/subscribe_user_data') setTimeout(() => cb({ value: null }), 0)
      if (msg.type === 'subscribe_events') {
        eventSubs.add(cb)
        return async () => void eventSubs.delete(cb)
      }
      return async () => undefined
    },
    async sendMessagePromise(msg: Record<string, unknown>) {
      const type = String(msg.type)
      if (type in registries) return registries[type as keyof typeof registries]
      if (type === 'get_config') return { location_name: 'Demo Home', version: '2026.11.3', time_zone: 'Europe/London', unit_system: { temperature: '°C', length: 'km' }, currency: 'EUR', components: ['light', 'switch', 'sensor', 'camera', 'media_player', 'weather', 'calendar', 'automation', 'scene', 'zha', 'mqtt', 'met', 'energy'] }
      if (type === 'auth/current_user') return { name: 'Alex', is_admin: true }
      if (type === 'frontend/get_user_data') return { value: null }
      if (type === 'frontend/set_user_data') return null
      if (type === 'call_service') {
        const target = (msg.target as { entity_id?: string | string[] } | undefined)?.entity_id
        for (const id of [target ?? []].flat()) callService(String(msg.domain), String(msg.service), id, (msg.service_data as Attrs) ?? {})
        return { context: { id: 'demo' } }
      }
      if (type === 'history/history_during_period') {
        const from = Date.parse(String(msg.start_time))
        const to = msg.end_time ? Date.parse(String(msg.end_time)) : now()
        return Object.fromEntries(((msg.entity_ids as string[]) ?? []).map((id) => [id, historyFor(id, from, to, msg.no_attributes === false)]))
      }
      if (type === 'energy/get_prefs') return { energy_sources: [], device_consumption: [] }
      if (type === 'recorder/statistic_during_period') return {}
      throw { code: 'not_supported', message: 'Not in the demo home' }
    },
    close() {
      if (ticker) clearInterval(ticker)
    },
  }
  return conn as unknown as Connection
}

/** Plain /api requests the app makes (calendars). */
export async function demoRest(path: string) {
  const m = /^\/api\/calendars\/([^?]+)/.exec(path)
  return m ? calendar(decodeURIComponent(m[1])) : []
}

// ---- the demo's starting setup ----------------------------------------------------------------------------------------
const rid = () => Math.random().toString(36).slice(2, 8)
const card = (line: string, size: string, extra: Record<string, unknown> = {}) => ({ id: `v${rid()}`, line, size, ...extra })
const docked = (line: string, side: string, extra: Record<string, unknown> = {}) => ({ id: `p-${rid()}`, line, size: 'medium', side, ...extra })

/** Three views that show the demo home off. */
function demoViews() {
  const speaker = 'media_player.living_room_speaker'
  return [
    {
      id: 'home',
      name: 'home',
      icon: 'home',
      terminal: 'none',
      views: [
        card('weather weather.home', 'half', { opts: { weather: { look: 'modern' } } }),
        card(`player ${speaker}`, 'half', { opts: { media: { look: 'modern' } } }),
        card('glance sensor.living_room_temperature sensor.living_room_humidity sensor.bedroom_temperature sensor.office_co2 binary_sensor.front_door lock.front_door person.alex person.sam', 'full'),
        card('chart sensor.home_power sensor.solar_power 24', 'half', { title: 'power today' }),
        card('cal calendar.family calendar.bin_day 7', 'half', { title: 'coming up' }),
      ],
      panes: [docked('dock', 'left', { opts: { entities: { tree: true } } }), docked('cam camera.front_door', 'right', { opts: { camera: { caption: false, badge: false } } }), docked('doctor -q', 'right', { title: 'needs a look' })],
    },
    {
      id: 'terminal',
      name: 'terminal',
      terminal: 'right',
      views: [],
      panes: [docked('dock', 'left'), docked('events', 'right')],
    },
    {
      // A clean one: the terminal, and a dock of nice cards beside it. No breadcrumbs or minimap.
      id: 'focus',
      name: 'focus',
      icon: 'terminal',
      terminal: 'right',
      noCrumbs: true,
      noMinimap: true,
      views: [],
      panes: [
        docked(`player ${speaker}`, 'right', { id: 'p-focus-player', opts: { media: { look: 'modern' } }, noHeader: true, valign: 'center' }),
        docked('weather weather.home', 'right', { id: 'p-focus-weather', opts: { weather: { look: 'modern', count: 5 } }, noHeader: true, valign: 'center' }),
        docked('glance sensor.living_room_temperature sensor.office_co2 lock.front_door person.alex', 'right', { id: 'p-focus-glance', noHeader: true, valign: 'center' }),
      ],
    },
    {
      id: 'retro',
      name: 'retro',
      icon: 'terminal',
      terminal: 'none',
      views: [
        card('weather weather.home', 'half'),
        card(`player ${speaker}`, 'half', { opts: { media: { look: 'ascii' } } }),
        card('watch sensor.home_power', 'half', { opts: { watch: { style: 'big' } } }),
        card('watch sensor.download_speed', 'half', { opts: { watch: { style: 'big' } } }),
        card('history today light.living_room_ceiling light.floor_lamp binary_sensor.front_door binary_sensor.kitchen_motion sensor.living_room_temperature', 'full'),
      ],
      panes: [docked('tree', 'right', { title: 'explorer' })],
    },
  ]
}

/**
 * On a browser that hasn't used the demo yet, save the demo's views (and keep Sync off: there's nothing to sync with).
 * `?demo=<view>` opens that view. Returns true when something changed and the page should load again.
 */
export function seedDemo(view: string | null): boolean {
  try {
    let changed = false
    if (!localStorage.getItem('ha-terminal-demo-seeded')) {
      localStorage.setItem('ha-terminal-tabs', JSON.stringify({ tabs: demoViews(), active: 'home' }))
      localStorage.setItem('ha-terminal-sync', JSON.stringify({ on: false, device: 'demo', synced: 0 }))
      // Sizes that suit the demo's cards (the left dock's tree, and the focus view's dock).
      const split = (id: string, sizes: Record<string, number>) => localStorage.setItem(`react-resizable-panels:ha-term-split-${id}`, JSON.stringify(sizes))
      split('page-home-wide:left:center:side', { left: 22, center: 56, side: 22 })
      split('page-focus-wide:center:side', { center: 64, side: 36 })
      split('focus-right-p-focus-player-p-focus-weather-p-focus-glance', { 'p-focus-player': 34, 'p-focus-weather': 42, 'p-focus-glance': 24 })
      localStorage.setItem('ha-terminal-demo-seeded', '1')
      changed = true
    }
    if (view) {
      const s = JSON.parse(localStorage.getItem('ha-terminal-tabs') ?? 'null')
      if (s?.tabs?.some((t: { id: string }) => t.id === view) && s.active !== view) {
        s.active = view
        localStorage.setItem('ha-terminal-tabs', JSON.stringify(s))
        changed = true
      }
    }
    return changed
  } catch {
    return false
  }
}
