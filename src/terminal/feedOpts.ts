// The alert feed card's options (user 2026-11-18), set in its card window and saved on the card (opts.feed).
import type { Alert } from './alerts'

export type FeedLevel = Alert['level']

export type FeedOpts = {
  /** At most this many alerts (default: all this session). */
  max?: number
  /** Only these kinds (default all): problems, warnings, info, good news. */
  levels?: FeedLevel[]
  /** Alerts from these rules are left out (rule ids, or 'offline' / 'zwave'); new rules show by default. */
  hide?: string[]
  /** The time beside each: clock (default), how long ago, or none. */
  time?: 'clock' | 'ago' | 'none'
  oldestFirst?: boolean
  /** The ! · ✗ ✓ marks (default shown). */
  marks?: boolean
  /** What it says when there's nothing (default "No alerts yet"). */
  empty?: string
}

export const FEED_LEVELS: { v: FeedLevel; label: string }[] = [
  { v: 'bad', label: 'Problems ✗' },
  { v: 'warn', label: 'Warnings !' },
  { v: 'info', label: 'Info ·' },
  { v: 'ok', label: 'Good news ✓' },
]

export const FEED_MAX = [5, 10, 20]
