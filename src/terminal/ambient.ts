// Ambient accent: the Terminal's accent colours (prompt and headings, the status segment, selection,
// focus borders) slowly take on the colour the lights are showing right now. With every light off it
// falls back to the theme's own accent. Saved in this browser; read-only (it only looks at state).
import type { HassEntities } from 'home-assistant-js-websocket'
import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { toPct } from '@/ha/actions'
import { useHa } from '@/ha/store'
import { lightColour } from '@/lib/lightColour'
import { targets } from './registry'
import { lamp, useCurrentSlot, useTermTheme, varsFor } from './theme'

export type AmbientLevel = 'off' | 'subtle' | 'medium' | 'strong'
/** How much of the light colour goes into each accent (the rest is the theme's own value). */
const MIX: Record<Exclude<AmbientLevel, 'off'>, number> = { subtle: 35, medium: 60, strong: 85 }

const KEY = 'ha-terminal-ambient'
const load = (): AmbientLevel => {
  try {
    const v = localStorage.getItem(KEY) as AmbientLevel | null
    return v && ['off', 'subtle', 'medium', 'strong'].includes(v) ? v : 'subtle'
  } catch {
    return 'subtle'
  }
}
export const useAmbient = create<{ level: AmbientLevel; set: (l: AmbientLevel) => void }>((set) => ({
  level: load(),
  set: (level) => {
    try {
      localStorage.setItem(KEY, level)
    } catch {
      /* per-viewer preference only */
    }
    set({ level })
  },
}))

/** The lights' combined colour (brightness-weighted average of the lights that are on), or null. */
export function ambientColour(entities: HassEntities): { css: string; rgb: [number, number, number]; sources: string[] } | null {
  let r = 0
  let g = 0
  let b = 0
  let w = 0
  const sources: string[] = []
  for (const t of targets) {
    if (t.kind !== 'light') continue
    const e = entities[t.entity]
    if (e?.state !== 'on') continue
    const weight = Math.max(0.15, toPct(e.attributes.brightness ?? 255) / 100)
    const [lr, lg, lb] = lightColour(e)
    r += lr * weight
    g += lg * weight
    b += lb * weight
    w += weight
    sources.push(t.path)
  }
  if (!w) return null
  const to = (v: number) => Math.round((v / w) * 255)
  const rgb: [number, number, number] = [to(r), to(g), to(b)]
  return { css: `rgb(${rgb.join(' ')})`, rgb, sources }
}

/** The accents that follow the lights, and how much of the mix each one takes. */
const VARS: { name: string; key: 'violet' | 'seg' | 'sel' | 'borderHover'; share: number }[] = [
  { name: '--t-violet', key: 'violet', share: 1 },
  { name: '--t-seg', key: 'seg', share: 1 },
  { name: '--t-border-hover', key: 'borderHover', share: 1 },
  { name: '--t-sel', key: 'sel', share: 0.35 },
]
const FADE_MS = 2500

type Mix = { rgb: [number, number, number]; pct: number }

/**
 * Applies the ambient tint on <html> after the theme. Call once in TerminalView, after applyTheme.
 * The fade is done in JS (not a CSS transition on registered properties): every frame writes a real
 * colour, and a hidden tab jumps straight to the end, so the accents can never be left transparent.
 */
export function useAmbientAccent() {
  const level = useAmbient((s) => s.level)
  const name = useTermTheme((s) => s.name)
  const mode = useTermTheme((s) => s.mode)
  const custom = useTermTheme((s) => s.custom)
  const slot = useCurrentSlot()
  const colour = useHa((s) => ambientColour(s.entities)?.css ?? null)
  const shown = useRef<Mix | null>(null)
  // What the last fade was for: only a new light colour or a new level fades. A theme change just repaints once
  // (user 2026-11-20: switching themes lagged, because every switch re-ran the 2.5 s fade, restyling the whole page
  // on every frame even when nothing needed to move).
  const last = useRef<{ colour: string | null; level: string } | null>(null)

  useEffect(() => {
    const root = document.documentElement
    const base = varsFor(name, mode, custom, slot)
    const rgb = colour ? (colour.match(/\d+/g)!.map(Number) as [number, number, number]) : (shown.current?.rgb ?? [0, 0, 0])
    const target: Mix = { rgb, pct: level === 'off' || !colour ? 0 : MIX[level] }
    const paint = (m: Mix) => {
      for (const v of VARS) {
        const pct = Math.round(m.pct * v.share)
        // Light mode: lamp() pulls near-white bulbs toward ink so the accent stays readable.
        root.style.setProperty(v.name, pct > 0 ? `color-mix(in oklab, ${lamp(`rgb(${m.rgb.map(Math.round).join(' ')})`)} ${pct}%, ${base[v.key]})` : base[v.key])
      }
      shown.current = m
    }
    const from = shown.current ?? { rgb: target.rgb, pct: 0 }
    const lightsChanged = !last.current || last.current.colour !== colour || last.current.level !== level
    last.current = { colour, level }
    const same = from.pct === target.pct && from.rgb.every((c, i) => Math.round(c) === Math.round(target.rgb[i]))
    // Theme change, nothing to move, hidden tab or reduced motion: one step straight there.
    if (!lightsChanged || same || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      paint(target)
      return
    }
    const t0 = performance.now()
    let raf = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / FADE_MS)
      const e = k * k * (3 - 2 * k) // smoothstep
      paint({ rgb: from.rgb.map((c, i) => c + (target.rgb[i] - c) * e) as [number, number, number], pct: from.pct + (target.pct - from.pct) * e })
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    // If frames are throttled (background), still land on the target.
    const done = setTimeout(() => paint(target), FADE_MS + 200)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(done)
    }
  }, [level, colour, name, mode, custom, slot])
}
