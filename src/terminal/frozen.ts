// Frozen layout: on a locked view and in kiosk mode the dividers between docks and cards can't be dragged, so
// nothing gets resized by accident (user 2026-11-20).
import { useTabs } from './tabs'
import { useWall } from './wallStore'

export function useFrozen() {
  const kiosk = useWall((s) => s.kiosk)
  const locked = useTabs((s) => !!s.tabs.find((t) => t.id === s.active)?.locked)
  return kiosk || locked
}
