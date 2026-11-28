// How every menu and window looks (Settings, card and view windows, popups, the palette, the edit toolbar):
// 'light' (user 2026-11-21: light sheets with near-black text over the dark dashboard; the default) or 'soft'
// (the dark greys from before). An experimental black "contrast" style was tried the same day and dropped
// ("less contrast now, do the opposite"); a saved 'contrast' becomes 'light'. Saved in this browser (and synced).
import { useEffect } from 'react'
import { create } from 'zustand'

/** 'flat' (2026-11-21, experimental): the dark style without boxes inside boxes. */
export type MenuStyle = 'light' | 'soft' | 'flat'
const KEY = 'ha-terminal-menu-style'
const load = (): MenuStyle => {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'soft' || v === 'flat' ? v : 'light'
  } catch {
    return 'light'
  }
}

export const useMenuStyle = create<{ style: MenuStyle; set: (s: MenuStyle) => void }>((set) => ({
  style: load(),
  set: (style) => {
    try {
      localStorage.setItem(KEY, style)
    } catch {
      /* this browser only */
    }
    set({ style })
  },
}))

/** Put the style on <html> (index.css reads :root[data-menu-style]), so portals and popups follow too. */
export function useApplyMenuStyle() {
  const style = useMenuStyle((s) => s.style)
  useEffect(() => {
    const root = document.documentElement
    root.dataset.menuStyle = style
    return () => {
      delete root.dataset.menuStyle
    }
  }, [style])
}
