// A card in a page's side column (user 2026-11-16: "any card, so it all becomes the same"). It's the same
// as a card in the grid (a look-only command line plus title / look / height) with the side it's docked
// to. Entities cards ("dock show <id>", or bare "dock" = the switchable one) and events logs
// ("events <id>") keep their live views; anything else runs like a grid card. Each page keeps its own
// list (tabs.ts → Tab.panes). On a tall screen they all sit under the page in list order.
import type { TabView } from './tabs'

/**
 * Which dock a card is in: the left or right edge, or the full-width top or bottom dock. A view can have all four
 * (user 2026-11-20: "make it possible to do a top dock" as well as the bottom one).
 */
export type DockSide = 'left' | 'right' | 'top' | 'bottom'
export const DOCK_SIDES: DockSide[] = ['left', 'right', 'top', 'bottom']
/** The top and bottom docks run across the page; left and right run down it. */
export const across = (side: DockSide) => side === 'top' || side === 'bottom'
export type SidePane = TabView & {
  side: DockSide
  /** A tabs card: several cards in one box, one showing at a time (line is 'tabs'). */
  tabs?: TabView[]
  /** Older saves only (before side columns took any card): converted by upgradePane. */
  kind?: 'dock' | 'events'
  dock?: string
  log?: string
}

/**
 * Old saves: { kind, dock, log } side cards become card lines, and the one full-width 'strip' dock (top or bottom by
 * the view's old `strip` setting) becomes the top or bottom dock it was showing as.
 */
export function upgradePane(p: SidePane, strip?: 'top' | 'bottom'): SidePane {
  const side: DockSide = (p.side as string) === 'strip' ? (strip ?? 'bottom') : (p.side ?? 'right')
  if (p.line) return side === p.side ? p : { ...p, side }
  const line = p.kind === 'events' ? `events ${p.log ?? ''}`.trim() : p.dock ? `dock show ${p.dock}` : 'dock'
  return { id: p.id, line, size: 'full', side }
}

/** What a side card is: an entities card (dock id, or '' for the switchable one), an events log, or any other card. */
export function paneKind(p: { line: string; tabs?: TabView[] }): { kind: 'dock'; dock: string } | { kind: 'events'; log?: string } | { kind: 'tabs' } | { kind: 'card' } {
  if (p.tabs) return { kind: 'tabs' }
  const [cmd, a, b] = p.line.trim().split(/\s+/)
  if (cmd === 'dock' && (!a || a === 'show')) return { kind: 'dock', dock: a === 'show' ? (b ?? '') : '' }
  if (cmd === 'events') return { kind: 'events', log: a }
  return { kind: 'card' }
}
