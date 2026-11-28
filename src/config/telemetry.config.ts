// "Telemetry" dashboard: what it shows. Same entities as the HA "sleek" dashboard,
// laid out as a three-column console (readouts | camera + manifest | controls).
// Edit this file to change the layout. Controls must also be approved in src/ha/services.ts.
import type { EntityRef, SceneRef } from './types'

export type TeleCell =
  | { kind: 'weather'; label: string; entity: string }
  | { kind: 'sun'; label: string; entity: string }
  | { kind: 'binary'; label: string; entity: string; on: string; off: string; alertWhen?: 'on' | 'off' }
  | {
      kind: 'counts'
      label: string
      /** Binary sensor that turns the numbers orange while active. */
      alert?: string
      counts: { entity: string; one: string; many: string }[]
      /** Opens the live camera when tapped. */
      opensCamera?: boolean
    }
  | { kind: 'network'; label: string; down: string; up: string }
  | { kind: 'fuel'; label: string; price: string; place: string }
  | { kind: 'percent'; label: string; entity: string; lowBelow?: number; highAbove?: number }

export type TeleItem =
  | (EntityRef & { kind: 'light' })
  | (EntityRef & { kind: 'fan'; buttons?: EntityRef[] })
  | (EntityRef & { kind: 'toggle'; timer?: string })
  | (EntityRef & { kind: 'switch' })

export type TeleGroup = {
  id: string
  title: string
  icon: EntityRef['icon']
  /** Room in dashboard.config.ts whose colour drawer this group opens. */
  room?: string
  /** Small readings in the group header (temperature, humidity). */
  readings?: { entity: string; icon: EntityRef['icon']; decimals?: number }[]
  scenes?: SceneRef[]
  items: TeleItem[]
}

export type TelemetryConfig = {
  cells: TeleCell[]
  stage: {
    /** WebRTC camera for the big stage. */
    stream: string
    /** Still-image fallback. */
    fallback: string
    label: string
    motion?: string
    counts: { entity: string; label: string }[]
  }
  location: { zone: string; label: string; sun: string }
  calendar: { calendars: EntityRef[]; days: number; forecast?: string }
  /** Control groups, top to bottom in the control column. */
  groups: TeleGroup[]
}

export const telemetry: TelemetryConfig = {
  cells: [],
  stage: { stream: '', fallback: '', label: '', counts: [] },
  location: { zone: 'zone.home', label: 'Home', sun: 'sun.sun' },
  calendar: { calendars: [], days: 5 },
  groups: [],
}
