// The calendar card's options (user 2026-11-18), set in its card window and saved on the card (opts.cal).
// Which calendars and how many days stay in the line (cal calendar.family calendar.work 14), so typing works.
import type { SeriesOpts } from './chartOpts'

export type CalOpts = {
  /** A plain list (default), or an agenda grouped under Today / Tomorrow / each day. */
  layout?: 'list' | 'agenda'
  /** At most this many events (default: all in the range). */
  max?: number
  /** Parts: end times and locations (default hidden), calendar names (default shown with more than one calendar), all-day events (default shown). */
  end?: boolean
  location?: boolean
  calName?: boolean
  allDay?: boolean
  /** Hide today's events that have already finished (default: shown, faded). */
  hidePast?: boolean
  /** Each calendar's short name and colour. */
  rows?: Record<string, SeriesOpts>
}

export const CAL_RANGES: { d: number; label: string }[] = [
  { d: 1, label: 'Today' },
  { d: 3, label: '3 days' },
  { d: 7, label: 'Week' },
  { d: 14, label: '2 weeks' },
  { d: 31, label: 'Month' },
]

export const CAL_MAX = [3, 5, 10, 20]

/** Calendar colours in order, when you haven't picked one. */
export const CAL_COLOURS = ['cyan', 'amber', 'violet', 'green', 'pink', 'red'] as const

/** The calendars and days in a cal line. */
export function calLine(line: string) {
  const args = line.trim().split(/\s+/).slice(1)
  return { ids: args.filter((a) => a.includes('.')), days: Math.min(31, Math.max(1, parseInt(args.find((a) => /^\d+$/.test(a)) ?? '7', 10) || 7)) }
}

export const makeCalLine = (ids: string[], days: number) => ['cal', ...ids, ...(days === 7 ? [] : [String(days)])].join(' ')
