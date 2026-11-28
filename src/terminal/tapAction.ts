// What happens when you tap an entity on a card (user 2026-11-17, like HA's tap action). Toggles and
// commands run exactly as if typed in the terminal (useViewRunner.act): approved services only, with a
// toast, and a block in the session. More info opens the more-info window. Nothing happens while the
// view is being edited, where taps are for arranging.
import { create } from 'zustand'
import type { RowOpts } from './glanceIcons'
import { useTabs } from './tabs'
import { useViewRunner } from './viewRunner'

/** The entity whose more-info window is open. */
export const useMoreInfo = create<{ entity: string | null; open: (id: string) => void; close: () => void }>((set) => ({
  entity: null,
  open: (entity) => set({ entity }),
  close: () => set({ entity: null }),
}))

/** The command a toggle tap runs for this kind of entity. */
export function toggleLine(id: string) {
  const domain = id.split('.')[0]
  if (domain === 'scene' || domain === 'script') return `scene ${id}`
  if (domain === 'button' || domain === 'input_button') return `press ${id}`
  return `toggle ${id}`
}

export function tap(id: string, row: RowOpts) {
  const t = useTabs.getState()
  if (t.editing !== null && t.editing === t.active) return
  const kind = row.tap ?? 'info'
  if (kind === 'none') return
  if (kind === 'info') return useMoreInfo.getState().open(id)
  const line = kind === 'toggle' ? toggleLine(id) : (row.command ?? '').trim()
  if (line) useViewRunner.getState().act?.(line)
}
