import type { RowOpts } from './glanceIcons'
// The camera card's options (user 2026-11-17), set in its card window and saved on the card (opts.camera).

export type CameraOpts = {
  /** The info line above the picture: stream · webrtc · main/sub · ratio (default shown). */
  caption?: boolean
  /** The LIVE / Still / Connecting badge on the picture (default shown). */
  badge?: boolean
  /** What tapping the picture does: enlarge it (default), run a command, or nothing. */
  tap?: 'enlarge' | 'command' | 'none'
  command?: string
  /** HUD style (like the Telemetry stage): brackets, label, clock, readouts over the picture. */
  hud?: boolean
  /** The HUD's label top left (default: the camera's name). */
  hudLabel?: string
  /** HUD parts (default shown). */
  clock?: boolean
  crosshair?: boolean
  resolution?: boolean
  /** Entities shown along the bottom of the HUD, in order, each with its row settings. */
  readouts?: string[]
  rows?: Record<string, RowOpts>
}

export const CAM_TAPS: { v: NonNullable<CameraOpts['tap']>; label: string; about: string }[] = [
  { v: 'enlarge', label: 'Enlarge (default)', about: 'Opens the camera full size in the middle of the screen.' },
  { v: 'command', label: 'Run a command', about: 'Runs any terminal command, e.g. scene relax or on driveway-light.' },
  { v: 'none', label: 'Nothing', about: 'Tapping does nothing.' },
]
