// A page opened inside a card's options (an entity's or a section's editor). While one is open, the card
// window's footer and Escape step back to the card's options instead of closing the whole window.
import { create } from 'zustand'

export const useSubPage = create<{ page: { title: string; back: () => void } | null; set: (page: { title: string; back: () => void } | null) => void }>((set) => ({
  page: null,
  set: (page) => set({ page }),
}))
