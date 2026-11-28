// Where an events log is shown, in words ("“terminal” right dock", "view “security”"): for Settings → Events logs and an
// events log card's own options.
import { paneKind } from './sidePanes'
import { useTabs } from './tabs'
import type { EventLog } from './eventsStore'

/** Where a log is shown, in words: "right dock", "view security". */
export function useShownIn(log: EventLog, isFirst: boolean) {
  const tabs = useTabs((s) => s.tabs)
  const where: string[] = []
  for (const t of tabs) {
    for (const p of t.panes) {
      const k = paneKind(p)
      if (k.kind === 'events' && (k.log === log.id || (isFirst && !k.log))) where.push(`“${t.name}” ${p.side} dock`)
    }
  }
  for (const t of tabs) {
    for (const v of t.views) {
      const arg = v.line.trim().split(/\s+/).slice(1).join(' ')
      if (v.line.startsWith('events') && (arg === log.id || arg.toLowerCase() === log.name.toLowerCase() || (isFirst && !arg))) where.push(`view “${t.name}”`)
    }
  }
  return where
}
