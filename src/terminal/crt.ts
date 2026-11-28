// CRT screen (user 2026-11-20, IDE idea 16): an optional old-monitor look over the whole dashboard, with any theme.
// Off, subtle or strong, and each part can be switched on its own. Saved in this browser (and synced).
import { create } from 'zustand'
import { currentSlot, useTermTheme } from './theme'

export type CrtLevel = 'off' | 'subtle' | 'strong'
export type CrtParts = { bloom: boolean; lines: boolean; glass: boolean; flicker: boolean }
/** Scanlines, dialled (user 2026-11-20: "dial up scanlines even more"): darkness 0–100, line period and thickness in px, a rolling beam. */
export type CrtLines = { strength: number; gap: number; thick: number; roll: boolean }
type Crt = { level: CrtLevel; parts: CrtParts; lines: CrtLines }

const KEY = 'ha-terminal-crt'
const DEFAULT: Crt = { level: 'off', parts: { bloom: true, lines: true, glass: true, flicker: true }, lines: { strength: 25, gap: 3, thick: 1, roll: false } }
export const LINE_RANGES = { strength: { min: 0, max: 100, step: 5 }, gap: { min: 2, max: 8, step: 1 }, thick: { min: 1, max: 4, step: 1 } } as const

const full = (v: Partial<Crt> | undefined): Crt => ({ level: v?.level ?? DEFAULT.level, parts: { ...DEFAULT.parts, ...v?.parts }, lines: { ...DEFAULT.lines, ...v?.lines } })

/**
 * Every theme has its own CRT settings (user 2026-11-20: resetting a theme didn't reset its CRT), kept by the theme's
 * slot (theme.ts slotKey: a built-in theme + mode, or one of your saved themes). An older save held one setting for
 * everything: it becomes the setting of whichever theme was showing.
 */
const loadMap = (): Record<string, Crt> => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (v && typeof v === 'object' && 'level' in v) return { [currentSlot()]: full(v as Partial<Crt>) }
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
let map = loadMap()
const storeMap = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(map))
  } catch {
    /* this browser only */
  }
}

/** A theme slot's CRT settings (off unless that theme has some). */
export const crtFor = (slot: string): Crt => full(map[slot])
export const hasCrt = (slot: string) => !!map[slot]

export type CrtState = Crt
export const useCrt = create<
  Crt & {
    setLevel: (l: CrtLevel) => void
    flip: (k: keyof CrtParts) => void
    setLines: (l: Partial<CrtLines>) => void
    /** Set the showing theme's CRT all at once. */
    load: (c: Partial<Crt> & { level: CrtLevel }) => void
    /** Copy settings into another theme's slot (saving a theme of your own). */
    copyTo: (slot: string, c: Crt) => void
    /** Forget a slot's settings (reset, or deleting one of your themes). */
    clear: (slot: string) => void
  }
>((set, get) => {
  const save = (c: Crt) => {
    map = { ...map, [currentSlot()]: c }
    storeMap()
    set(c)
  }
  return {
    ...crtFor(currentSlot()),
    setLevel: (level) => save({ level, parts: get().parts, lines: get().lines }),
    flip: (k) => save({ level: get().level, parts: { ...get().parts, [k]: !get().parts[k] }, lines: get().lines }),
    setLines: (l) => {
      const lines = { ...get().lines, ...l }
      // A line can't be thicker than its spacing (there'd be no gap left).
      lines.thick = Math.min(lines.thick, lines.gap - 1)
      save({ level: get().level, parts: get().parts, lines })
    },
    load: (c) => save(full(c)),
    copyTo: (slot, c) => {
      map = { ...map, [slot]: full(c) }
      storeMap()
      if (slot === currentSlot()) set(full(c))
    },
    clear: (slot) => {
      const next = { ...map }
      delete next[slot]
      map = next
      storeMap()
      if (slot === currentSlot()) set(full(undefined))
    },
  }
})

// Showing another theme shows its CRT settings.
useTermTheme.subscribe((s, prev) => {
  const now = currentSlot(s)
  if (now !== currentSlot(prev)) useCrt.setState(crtFor(now))
})

/** What each part is, for the settings. */
export const CRT_PARTS: { k: keyof CrtParts; label: string; about: string }[] = [
  { k: 'bloom', label: 'Glow', about: 'Bright text, lights and video bleed a soft halo, like phosphor.' },
  { k: 'lines', label: 'Scanlines', about: 'Fine horizontal lines and a faint red-green-blue mask.' },
  { k: 'glass', label: 'Curved glass', about: 'Rounded screen corners, darker edges and a soft glare. Only drawn on: taps still land where you aim.' },
  { k: 'flicker', label: 'Flicker', about: 'A tiny brightness shimmer. Off when your system asks for less motion.' },
]
