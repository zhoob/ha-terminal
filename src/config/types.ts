// Shape of the dashboard config. Components render only from this.
// Always entity IDs, never device IDs.
import type { IconName } from '@/lib/icons'

export type EntityRef = {
  entity: string
  /** Short label. Falls back to the entity's friendly name. */
  label?: string
  icon?: IconName
}

// ── Header ────────────────────────────────────────────────

export type BadgeConfig =
  | (EntityRef & {
      type: 'binary'
      onLabel?: string
      offLabel?: string
      onIcon?: IconName
      /** State that colours the badge amber. */
      alertWhen?: 'on' | 'off'
    })
  | (EntityRef & { type: 'sensor'; decimals?: number })
  /** A count, e.g. lights on. */
  | (EntityRef & { type: 'count' })

/** Shows an amber alert chip when a numeric sensor is below a threshold. */
export type AlertConfig = EntityRef & { below: number; unit?: string }

// ── Panels ────────────────────────────────────────────────

export type LightRef = EntityRef

/** A chip in a room's scene row. */
export type SceneRef = EntityRef & {
  /** scene: runs a scene. toggle: input_boolean. light: a light or light group. */
  kind: 'scene' | 'toggle' | 'light'
}

/** An appliance row in a room. */
export type DeviceRef = EntityRef & {
  /** switch: switch.turn_on/off. toggle: input_boolean.toggle. */
  kind: 'switch' | 'toggle'
  /** Optional timer shown as a progress ring while it runs. */
  timer?: string
}

export type RoomPanel = {
  type: 'room'
  id: string
  title: string
  icon: IconName
  /** Temperature sensor shown next to the title. */
  temperature?: string
  /** The big slider at the top of the room. */
  primary: LightRef
  /** Smaller light tiles. */
  lights?: LightRef[]
  scenes?: SceneRef[]
  devices?: DeviceRef[]
}

export type FanPanel = {
  type: 'fan'
  id: string
  title: string
  fan: EntityRef
  temperature?: string
  humidity?: string
  /** Buttons shown while the fan is on (button.press). */
  buttons?: EntityRef[]
}

export type SecurityPanel = {
  type: 'security'
  id: string
  title: string
  /** Still-image camera, used when the live stream isn't available. */
  camera: string
  /** Camera with WebRTC support for the live tile (low-res substream is best). */
  stream?: string
  /** Camera with WebRTC support for the full-size view in the drawer. */
  streamHd?: string
  /** Motion / occupancy binary sensor. */
  motion?: EntityRef
  /** Count sensors shown under the camera. */
  stats?: EntityRef[]
}

export type CalendarPanel = {
  type: 'calendar'
  id: string
  title: string
  calendars: EntityRef[]
  days: number
  /** Weather entity for the daily forecast next to each day. */
  forecast?: string
}

export type PanelConfig = RoomPanel | FanPanel | SecurityPanel | CalendarPanel

export type DashboardConfig = {
  greetingName?: string
  weather?: string
  /** Hide anything whose entity is unavailable or missing. */
  hideUnavailable: boolean
  badges: BadgeConfig[]
  alerts: AlertConfig[]
  panels: PanelConfig[]
  /**
   * Panel IDs per column on wide screens. On narrow screens the panels
   * stack in this order, left column first.
   */
  columns: string[][]
}

// ---- 3D Blueprint ------------------------------------------------------------
// Coordinates are pixels on the floor-plan image (x right, y down), so the config
// can be checked against the plan. The view converts them with pxPerMetre.

/** [x0, y0, x1, y1] in plan pixels. */
export type PlanRect = [number, number, number, number]
/** [x, y] in plan pixels. */
export type PlanPoint = [number, number]

export type BlueprintRoom = {
  id: string
  label: string
  /** Size as printed on the plan, e.g. "3.7 × 4.9". */
  size?: string
  rects: PlanRect[]
  /** Dashboard room panel whose lights this room shows. */
  panel?: string
  temperature?: string
  humidity?: string
}

export type BlueprintLight = {
  entity: string
  label: string
  room: string
  /** ceiling: flush disk · lamp: a bulb · screen: a glowing panel · strip: under-bed glow */
  kind: 'ceiling' | 'lamp' | 'screen' | 'strip'
  at: PlanPoint
  /** Height in metres. */
  h: number
  /** How far the light reaches, metres. */
  reach?: number
  /** Bulb or globe radius, metres. */
  size?: number
  /** Draw a floor stand up to the bulb (floor lamps). */
  stand?: boolean
  /** Strip footprint [width, depth] in metres. */
  area?: [number, number]
}

export type BlueprintFurniture = { label: string; rect: PlanRect; h: number; round?: boolean }

export type BlueprintConfig = {
  pxPerMetre: number
  wallHeight: number
  /** Which way north points on the plan image. */
  north: 'up' | 'down' | 'left' | 'right'
  rooms: BlueprintRoom[]
  /** Wall segments; exterior ones are drawn thicker. */
  walls: { seg: PlanRect; exterior?: boolean }[]
  /** Windows sit on a wall line. */
  windows: PlanRect[]
  lights: BlueprintLight[]
  furniture: BlueprintFurniture[]
  /** A string of lights along the ceiling line. */
  twinkle?: { entity: string; label: string; path: PlanPoint[]; h: number }
  fan?: { entity: string; label: string; at: PlanPoint }
  kettle?: { entity: string; label: string; at: PlanPoint; h: number }
  door?: { entity: string; label: string; hinge: PlanPoint; closedTo: PlanPoint; opensTo: PlanPoint }
  camera?: { panel: string; at: PlanPoint; h: number; facing: PlanPoint; motion?: string; people?: string; cars?: string }
  sun?: string
}
