// Wall screen: kiosk mode (only the cards), auto-rotating views, and dimming when nobody's using the
// screen. "Active" = any mouse, touch, scroll or key in this window, or (optionally) a motion sensor
// reporting motion. Settings are saved in this browser; kiosk mode and the dimmed state are not.
import { useEffect } from 'react'
import { create } from 'zustand'
import { useHa } from '@/ha/store'
import { useTabs } from './tabs'
import { useTermSettings } from './theme'

export type WallPrefs = {
  rotate: boolean
  /** The views to cycle through, in order (ids). */
  rotateViews: string[]
  rotateSeconds: number
  /** After someone touches the screen, rotating waits until nobody has for this many seconds (user 2026-11-20). */
  rotatePause: number
  /** Kiosk mode keeps the views bar so people can still switch views (nothing else in it: no settings, search or edit). */
  kioskBar: boolean
  dim: boolean
  /** Minutes without activity before dimming. */
  dimAfter: number
  /** How dark, 10–95 (% black over the screen). */
  dimLevel: number
  /** A motion sensor that also counts as activity, or null. */
  motion: string | null
}

const KEY = 'ha-terminal-wall'
const DEFAULT: WallPrefs = { rotate: false, rotateViews: [], rotateSeconds: 30, rotatePause: 20, kioskBar: false, dim: false, dimAfter: 5, dimLevel: 70, motion: null }
const load = (): WallPrefs => {
  try {
    return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULT
  }
}

type WallState = WallPrefs & {
  kiosk: boolean
  dimmed: boolean
  update: (p: Partial<WallPrefs>) => void
  setKiosk: (on: boolean) => void
  setDimmed: (on: boolean) => void
}

export const useWall = create<WallState>((set, get) => ({
  ...load(),
  kiosk: false,
  dimmed: false,
  update: (p) => {
    const next = { ...get(), ...p }
    const prefs: WallPrefs = { rotate: next.rotate, rotateViews: next.rotateViews, rotateSeconds: next.rotateSeconds, rotatePause: next.rotatePause, kioskBar: next.kioskBar, dim: next.dim, dimAfter: next.dimAfter, dimLevel: next.dimLevel, motion: next.motion }
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs))
    } catch {
      /* per-viewer preference only */
    }
    set(prefs)
  },
  setKiosk: (kiosk) => {
    // Kiosk mode is for using the screen, not building it: leave edit mode.
    if (kiosk) useTabs.getState().setEditing(null)
    set({ kiosk })
  },
  setDimmed: (dimmed) => set({ dimmed }),
}))

/** Slider ranges for the wall settings (also used by the "Screen" items on entities cards). */
export const WALL_RANGES = {
  rotateSeconds: { min: 10, max: 300, step: 5 },
  rotatePause: { min: 5, max: 600, step: 5 },
  dimAfter: { min: 1, max: 60, step: 1 },
  dimLevel: { min: 10, max: 95, step: 5 },
} as const

let lastActive = Date.now()
let lastRotate = Date.now()

/** Mark the screen as in use now (and wake it). */
export function markActive() {
  lastActive = Date.now()
  if (useWall.getState().dimmed) useWall.getState().setDimmed(false)
}

/** Runs in the terminal: watches activity, dims when idle, and rotates views. */
export function useWallScreen() {
  useEffect(() => {
    const on = () => markActive()
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    for (const e of events) window.addEventListener(e, on, { passive: true })
    const tick = setInterval(() => {
      const w = useWall.getState()
      const now = Date.now()
      // A motion sensor reporting motion counts as someone being there.
      if (w.motion && useHa.getState().entities[w.motion]?.state === 'on') markActive()
      const idle = now - lastActive
      if (w.dim && !w.dimmed && idle >= w.dimAfter * 60_000) w.setDimmed(true)
      if (!w.rotate || idle < w.rotatePause * 1000 || now - lastRotate < w.rotateSeconds * 1000) return
      // Never while something is open on top (a card's window, more info, an enlarged camera).
      if (document.querySelector('[role=dialog]')) return
      const tabs = useTabs.getState()
      if (tabs.editing || useTermSettings.getState().open) return
      const list = w.rotateViews.filter((id) => tabs.tabs.some((t) => t.id === id))
      if (list.length < 2) return
      const i = list.indexOf(tabs.active)
      tabs.setActive(list[(i + 1) % list.length])
      lastRotate = now
    }, 1000)
    return () => {
      for (const e of events) window.removeEventListener(e, on)
      clearInterval(tick)
    }
  }, [])
}

/** The wall settings that can sit on an entities card as "Screen" items (ids start with app.). */
export const APP_ITEMS = [
  { id: 'app.kiosk', name: 'tablet mode (kiosk)', kind: 'toggle' },
  { id: 'app.fullscreen', name: 'full screen', kind: 'toggle' },
  { id: 'app.rotate', name: 'rotate views', kind: 'toggle' },
  { id: 'app.rotate_seconds', name: 'rotate every', kind: 'slider' },
  { id: 'app.dim', name: 'dim when idle', kind: 'toggle' },
  { id: 'app.dim_after', name: 'dim after', kind: 'slider' },
  { id: 'app.dim_level', name: 'dim level', kind: 'slider' },
] as const
export type AppItemId = (typeof APP_ITEMS)[number]['id']
export const isAppItem = (id: string) => id.startsWith('app.')
