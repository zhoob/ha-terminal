// A docked card's name in lists (Docks editor, card window): your title, or what it shows.
import { cardLabel } from './cardLabel'
import { useEvents } from './eventsStore'
import { paneKind, type DockSide, type SidePane } from './sidePanes'
import { useTopLayout } from './topLayout'

/** A docked card's name in lists: your title, or what it shows. */
export function useDockedName() {
  const docks = useTopLayout((s) => s.docks)
  const logs = useEvents((s) => s.logs)
  return (p: { line: string; title?: string; tabs?: unknown[] }) => {
    if (p.title?.trim()) return p.title.trim()
    const k = paneKind(p as SidePane)
    if (k.kind === 'tabs') return `Tabs · ${p.tabs?.length ?? 0} cards`
    if (k.kind === 'events') return `Events log · ${logs.find((l) => l.id === k.log)?.name ?? logs[0]?.name ?? ''}`
    if (k.kind === 'dock') return k.dock ? `Entities card · ${docks.find((d) => d.id === k.dock)?.name ?? k.dock}` : 'Entities card'
    return cardLabel(p.line)
  }
}

/** A dock in plain words (user 2026-11-19: say which, and call them all docks): "left dock", "right dock", "top dock" / "bottom dock". */
export const dockWords = (side: DockSide) => `${side} dock`
