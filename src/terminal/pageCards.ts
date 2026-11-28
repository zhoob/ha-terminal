// Which card window is open on the page (edit mode): adding a card to a view, one card's settings, or the
// view's settings. Windows opened from inside another (a card from View settings, a tab from a tabs card)
// stack, so closing one steps back to the window you came from.
import { create } from 'zustand'
import { useTabs } from './tabs'
import type { DockSide } from './sidePanes'

export type PageCardDialog = { kind: 'add'; tab: string; side?: DockSide; into?: string } | { kind: 'card'; tab: string; view: string; isNew?: boolean } | { kind: 'view'; tab: string } | null
type Open = Exclude<PageCardDialog, null>

export const usePageCards = create<{
  open: PageCardDialog
  back: Open[]
  /** Open a window on its own (from the page). */
  show: (d: PageCardDialog) => void
  /** Open a window from inside the current one; closing it comes back here. */
  push: (d: Open) => void
  /** Swap the current window for another, keeping where it was opened from. */
  replace: (d: Open) => void
  /** Close the current window, back to the one it was opened from (if any). */
  close: () => void
}>((set, get) => ({
  open: null,
  back: [],
  show: (open) => set({ open, back: [] }),
  push: (d) => {
    const cur = get().open
    set({ open: d, back: cur ? [...get().back, cur] : get().back })
  },
  replace: (d) => set({ open: d }),
  close: () => {
    const back = [...get().back]
    set({ open: back.pop() ?? null, back })
  },
}))

/** A card being dragged on the page (edit mode), so the grid and the docks can take it from each other. */
/** pin: a pin from the strip above the session (line = what it runs, take = unpin it once it lands, autoEdit = edit mode was switched on for this drag). */
export type CardDrag = { from: 'grid' | 'dock' | 'pin'; id: string; line?: string; take?: () => void; autoEdit?: boolean }
export const useCardDrag = create<{ drag: CardDrag | null; set: (d: CardDrag | null) => void }>((set) => ({
  drag: null,
  set: (drag) => set({ drag }),
}))

/** Is the page that's showing being edited? */
export const useEditingPage = () => useTabs((s) => s.editing !== null && s.editing === s.active)

/** The dock the toolbar's Add menu is pointing at, so that dock lights up on the page (user 2026-11-20). */
export const useDockHot = create<{ side: DockSide | null; set: (side: DockSide | null) => void }>((set) => ({
  side: null,
  set: (side) => set({ side }),
}))
