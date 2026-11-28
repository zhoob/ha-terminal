// Optional starting values for this install. Everything works without them: the Terminal reads what it needs
// from Home Assistant. Your own values can live in src/config.local/dashboard.config.ts (gitignored).
import type { DashboardConfig } from './types'

export const dashboard: DashboardConfig = {
  hideUnavailable: true,
  badges: [],
  alerts: [],
  panels: [],
  columns: [],
}

/** Views to start a browser with, as [card line, width]. Empty: the Terminal's own defaults. */
export const projectViews: { id: string; name: string; views: [string, 'small' | 'medium' | 'half' | 'wide' | 'full'][] }[] = []
