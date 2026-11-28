// Glance card pieces shared by the card and its settings: options, and ASCII icons by entity and state.
import type { HassEntity } from 'home-assistant-js-websocket'

export type GlanceOpts = {
  /** Fixed number of columns; unset = as many as fit. */
  columns?: number
  showName?: boolean
  showIcon?: boolean
  showState?: boolean
  /** state = icons coloured by state (a light's own colour when on); plain = text colour. */
  colour?: 'state' | 'plain'
  /** Each entity's own settings (the entity row editor). */
  rows?: Record<string, RowOpts>
  /** Older saves: names / icons per entity (read when a row has none). */
  names?: Record<string, string>
  icons?: Record<string, string>
}

/** Colours a row can use: its state's colour, plain text, or one fixed accent. */
export type RowColour = 'state' | 'plain' | 'cyan' | 'violet' | 'green' | 'amber' | 'red' | 'pink'
export const ROW_COLOURS: { v: RowColour; label: string }[] = [
  { v: 'state', label: 'By state' },
  { v: 'plain', label: 'Plain' },
  { v: 'cyan', label: 'Blue' },
  { v: 'violet', label: 'Violet' },
  { v: 'green', label: 'Green' },
  { v: 'amber', label: 'Amber' },
  { v: 'red', label: 'Red' },
  { v: 'pink', label: 'Pink' },
]

/** One entity's settings in a card (Home Assistant's "entity row"): name, icon, colour, what it shows. */
export type RowOpts = {
  name?: string
  icon?: string
  colour?: RowColour
  /** Show its state (default on). */
  state?: boolean
  /** Show how long ago it last changed. */
  changed?: boolean
  /** What tapping it does: more info (default), toggle / run / press, a terminal command, or nothing. */
  tap?: TapKind
  /** The command for tap 'command' (anything you'd type in the terminal). */
  command?: string
}

export type TapKind = 'info' | 'toggle' | 'command' | 'none'
export const TAP_KINDS: { v: TapKind; label: string; about: string }[] = [
  { v: 'info', label: 'More info (default)', about: 'Opens a window with its live value and recent history.' },
  { v: 'toggle', label: 'Toggle', about: 'Turns it on or off; a scene or script runs, a button is pressed. Only things you allowed in Settings → Permissions.' },
  { v: 'command', label: 'Run a command', about: 'Runs any terminal command, e.g. scene relax or dim ceiling 40.' },
  { v: 'none', label: 'Nothing', about: 'Tapping does nothing.' },
]

/** A row's settings, falling back to older names / icons maps. */
export const rowOf = (g: GlanceOpts | undefined, id: string): RowOpts => ({ ...(g?.names?.[id] ? { name: g.names[id] } : {}), ...(g?.icons?.[id] ? { icon: g.icons[id] } : {}), ...(g?.rows?.[id] ?? {}) })

export const isOn = (e?: HassEntity) => !!e && ['on', 'open', 'home', 'playing', 'unlocked', 'detected'].includes(e.state)

/** A short ASCII icon for an entity, by what it is and its state. */
export function asciiIcon(id: string, e?: HassEntity): string {
  const domain = id.split('.')[0]
  const dc = String(e?.attributes.device_class ?? '')
  const lit = isOn(e)
  switch (domain) {
    case 'light':
      return lit ? '(*)' : '( )'
    case 'switch':
    case 'input_boolean':
      return lit ? '[I]' : '[O]'
    case 'fan':
      return lit ? '-x-' : '-+-'
    case 'binary_sensor':
      if (['door', 'garage_door', 'opening', 'window'].includes(dc)) return lit ? '[/]' : '[|]'
      if (['motion', 'occupancy', 'presence'].includes(dc)) return lit ? '<o>' : '<->'
      return lit ? '(!)' : '(.)'
    case 'sensor':
      if (dc === 'temperature') return '°'
      if (dc === 'humidity') return '%'
      if (dc === 'battery') return '[=]'
      if (dc === 'power' || dc === 'energy') return '~W'
      return '#'
    case 'update':
      return e?.state === 'on' ? '^' : '='
    case 'camera':
      return '[o]'
    case 'media_player':
      return e?.state === 'playing' ? '|>' : '||'
    case 'scene':
      return '*>'
    case 'script':
      return '>_'
    case 'lock':
      return e?.state === 'locked' ? '[L]' : '[U]'
    case 'climate':
      return '~~'
    case 'weather':
      return '~'
    case 'person':
    case 'device_tracker':
      return e?.state === 'home' ? ':)' : ':|'
    case 'sun':
      return '(o)'
    default:
      return '.'
  }
}

/** Icons to pick from in the card window (any short text works too). */
export const ICON_PRESETS = ['(*)', '( )', '[I]', '[O]', '-x-', '[/]', '[|]', '<o>', '(!)', '#', '°', '%', '[=]', '~W', '^', '[o]', '|>', '*>', '>_', '[L]', '~~', ':)', '@', '<3', '!', '?']

