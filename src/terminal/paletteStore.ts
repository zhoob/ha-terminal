// Whether the command palette is open, and what it opens with ('>' = actions). Each show() bumps n, so the
// palette window starts fresh every time it opens.
import { create } from 'zustand'

export const usePalette = create<{ open: boolean; text: string; n: number; show: (text?: string) => void; hide: () => void }>((set, get) => ({
  open: false,
  text: '',
  n: 0,
  show: (text = '') => set({ open: true, text, n: get().n + 1 }),
  hide: () => set({ open: false }),
}))

/** The Problems panel above the status bar (IDE idea 4): the status bar's ✗ / ⚠ count or Ctrl+Shift+M toggles it. */
export const useProblemsPanel = create<{ open: boolean; toggle: () => void; close: () => void }>((set, get) => ({
  open: false,
  toggle: () => set({ open: !get().open }),
  close: () => set({ open: false }),
}))
