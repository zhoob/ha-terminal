// What a docked card can do while the page is edited (design pass, user 2026-11-23): shared by a docked card's
// header tools and the chips on docked headings, dividers and spaces.
import { cardLabel } from './cardLabel'
import { usePageCards } from './pageCards'
import type { SidePane } from './sidePanes'
import { dockNeighbour, useTabs } from './tabs'
import { removeWithUndo } from './viewUndo'

/**
 * What a docked card can do while the page is edited: its name, move within its dock (left / right in a top or bottom
 * dock, up / down at the sides), edit and remove. Shared by the header tools and the chips on headings and spaces.
 */
export function useDockEdit(pane: SidePane, nested?: boolean) {
  const tab = useTabs((s) => s.active)
  const panes = useTabs((s) => s.tabs.find((t) => t.id === s.active)?.panes ?? [])
  const name = pane.title?.trim() || cardLabel(pane.line)
  const across = pane.side === 'top' || pane.side === 'bottom'
  const before = !nested && dockNeighbour(panes, pane.id, -1) >= 0
  const after = !nested && dockNeighbour(panes, pane.id, 1) >= 0
  return {
    name,
    across,
    prev: before ? () => useTabs.getState().movePaneInDock(tab, pane.id, -1) : undefined,
    next: after ? () => useTabs.getState().movePaneInDock(tab, pane.id, 1) : undefined,
    edit: () => usePageCards.getState().show({ kind: 'card', tab, view: pane.id }),
    remove: () => removeWithUndo(name, () => useTabs.getState().removeView(tab, pane.id)),
  }
}

