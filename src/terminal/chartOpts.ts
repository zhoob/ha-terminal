// The chart card's options (user 2026-11-18), set in its card window and saved on the card (opts.chart).
// The sensors and time range stay in the command line (chart sensor.a sensor.b 48), so typing still works.
import type { RowColour } from './glanceIcons'

export type ChartStyle = 'line' | 'bars' | 'spark'

export type SeriesOpts = { name?: string; colour?: RowColour }

export type ChartOpts = {
  /** Line (default), filled bars, or one compact sparkline row per sensor. */
  style?: ChartStyle
  /** Height in text lines for line and bars (default: fits the width). */
  height?: number
  /** The min · max · now line under each name (default shown). */
  stats?: boolean
  /** Each sensor's own name and colour. */
  rows?: Record<string, SeriesOpts>
}

export const CHART_STYLES: { v: ChartStyle; label: string; about: string }[] = [
  { v: 'line', label: 'Line', about: 'A line chart with a scale, one per sensor.' },
  { v: 'bars', label: 'Bars', about: 'Filled columns, easy to read from across the room.' },
  { v: 'spark', label: 'Sparkline', about: 'One slim row per sensor with its value. Good for docks.' },
]

export const CHART_RANGES: { h: number; label: string }[] = [
  { h: 1, label: '1h' },
  { h: 6, label: '6h' },
  { h: 12, label: '12h' },
  { h: 24, label: '24h' },
  { h: 48, label: '2d' },
  { h: 168, label: '7d' },
]

/** Line colours for chart series, in order, when you haven't picked one. */
export const CHART_COLOURS = ['cyan', 'amber', 'violet', 'green', 'red'] as const

export const seriesColour = (c: RowColour | undefined, i: number) => `var(--t-${c && c !== 'state' && c !== 'plain' ? c : CHART_COLOURS[i % CHART_COLOURS.length]})`

/** The sensors and hours in a chart line. */
export function chartLine(line: string) {
  const args = line.trim().split(/\s+/).slice(1)
  const ids = args.filter((a) => a.includes('.'))
  const hours = Math.min(168, Math.max(1, parseInt(args.find((a) => /^\d+$/.test(a)) ?? '24', 10) || 24))
  return { ids, hours }
}

export const makeChartLine = (ids: string[], hours: number) => ['chart', ...ids, ...(hours === 24 ? [] : [String(hours)])].join(' ')
