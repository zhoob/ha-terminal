// The live value card's options (user 2026-11-18), set in its card window and saved on the card (opts.watch).
// The entity stays in the line (watch sensor.outdoor_temp); its name, icon, colour and tap are a RowOpts.
import type { RowOpts } from './glanceIcons'

export type WatchOpts = {
  /** ASCII (default: the terminal row or big number) or Modern (sans, a big number and a smooth trend line). */
  look?: 'modern'
  /** A terminal row (default) or one big number, like a gauge on a wall panel. */
  style?: 'row' | 'big'
  /** The trend under the value (default shown). */
  trend?: boolean
  /** How far back the trend starts before it goes live (default 6). */
  hours?: number
  /** Corner brackets around the big number, like the camera HUD. */
  brackets?: boolean
  /** The "last 6h, then live…" line (default shown in the row style, hidden in big). */
  footer?: boolean
  /** Its name, icon, colour, show-last-changed and tap. */
  row?: RowOpts
}

export const WATCH_HOURS = [1, 3, 6, 12, 24]

/** The entity in a live value line (watch sensor.x), or null for watch net / temp / a name. */
export const watchEntity = (line: string) => {
  const [cmd, a] = line.trim().split(/\s+/)
  return cmd === 'watch' && a && /^[a-z_]+\.[a-z0-9_]+$/.test(a) ? a : null
}
