// Removing a card, side column card or view always offers Undo: a toast that puts the views back as
// they were a moment ago. Nothing set up in a view disappears for good from one click.
import { toast } from 'sonner'
import { useTabs } from './tabs'

export function removeWithUndo(what: string, remove: () => void) {
  const before = useTabs.getState().tabs
  remove()
  toast(`Removed ${what}`, {
    duration: 8000,
    action: { label: 'Undo', onClick: () => useTabs.getState().restoreTabs(before) },
  })
}
