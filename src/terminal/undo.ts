// `undo`: before a command changes something, it records how the affected entities were
// (on/off, brightness, colour). `undo` puts the most recent change back, through the same
// approved actions (so every restore gets its toast). Session-only: cleared on reload.
import type { HassEntity } from 'home-assistant-js-websocket'
import { create } from 'zustand'
import { toPct, toggleBoolean, toggleFan, toggleSwitch } from '@/ha/actions'
import { callApproved } from '@/ha/services'
import { useHa } from '@/ha/store'
import { targets, type Target } from './registry'

export type Snap = {
  entity: string
  label: string
  kind: 'light' | 'fan' | 'switch' | 'toggle'
  on: boolean
  pct?: number
  hs?: [number, number]
  kelvin?: number
}
export type UndoEntry = { what: string; at: number; snaps: Snap[] }

const MAX = 25

export const useUndo = create<{ stack: UndoEntry[]; push: (e: UndoEntry) => void; pop: () => UndoEntry | undefined }>((set, get) => ({
  stack: [],
  push: (e) => set({ stack: [...get().stack.slice(-(MAX - 1)), e] }),
  pop: () => {
    const s = get().stack
    const last = s[s.length - 1]
    if (last) set({ stack: s.slice(0, -1) })
    return last
  },
}))

function snapOf(entity: string, label: string, kind: Snap['kind'], e: HassEntity | undefined): Snap | null {
  if (!e || e.state === 'unavailable' || e.state === 'unknown') return null
  const on = e.state === 'on'
  if (kind !== 'light' || !on) return { entity, label, kind, on }
  const mode = e.attributes.color_mode as string | undefined
  const hs = e.attributes.hs_color as [number, number] | null | undefined
  const kelvin = e.attributes.color_temp_kelvin as number | null | undefined
  return {
    entity,
    label,
    kind,
    on,
    pct: toPct(e.attributes.brightness ?? 255),
    ...(mode === 'color_temp' && kelvin ? { kelvin } : hs && mode !== 'brightness' && mode !== 'onoff' ? { hs } : {}),
  }
}

const LIGHT_TARGETS = () => targets.filter((t) => t.kind === 'light')

/** Record the current state of whatever this target will change. Call just before acting. */
export function remember(t: Target, what: string) {
  const ents = useHa.getState().entities
  let snaps: (Snap | null)[] = []
  if (t.kind === 'scene') {
    // A scene can touch any light: keep them all.
    snaps = LIGHT_TARGETS().map((l) => snapOf(l.entity, l.label, 'light', ents[l.entity]))
  } else if (t.kind === 'group') {
    const members = (ents[t.entity]?.attributes.entity_id as string[] | undefined) ?? []
    snaps = LIGHT_TARGETS()
      .filter((l) => members.includes(l.entity))
      .map((l) => snapOf(l.entity, l.label, 'light', ents[l.entity]))
  } else if (t.kind === 'light' || t.kind === 'fan' || t.kind === 'switch' || t.kind === 'toggle') {
    snaps = [snapOf(t.entity, t.label, t.kind, ents[t.entity])]
  }
  const clean = snaps.filter((s): s is Snap => !!s)
  if (clean.length) useUndo.getState().push({ what, at: Date.now(), snaps: clean })
}

const same = (s: Snap, e: HassEntity | undefined) => {
  if (!e) return true
  if (s.on !== (e.state === 'on')) return false
  if (!s.on || s.kind !== 'light') return true
  const pctOk = s.pct === undefined || Math.abs(toPct(e.attributes.brightness ?? 255) - s.pct) <= 2
  const hs = e.attributes.hs_color as [number, number] | null | undefined
  const hsOk = !s.hs || (!!hs && Math.abs(hs[0] - s.hs[0]) <= 3 && Math.abs(hs[1] - s.hs[1]) <= 3)
  const kOk = !s.kelvin || Math.abs(((e.attributes.color_temp_kelvin as number) ?? 0) - s.kelvin) <= 60
  return pctOk && hsOk && kOk
}

/** Put one entity back. Resolves true when HA confirmed (or it was already there). */
export async function restore(s: Snap): Promise<boolean> {
  const e = useHa.getState().entities[s.entity]
  if (same(s, e)) return true
  if (s.kind === 'light') {
    if (!s.on) return callApproved({ domain: 'light', service: 'turn_off', entityId: s.entity, label: s.label, successText: 'off (undo)', expect: (x) => x?.state === 'off' })
    const data: Record<string, unknown> = {}
    if (s.pct !== undefined) data.brightness_pct = Math.max(1, s.pct)
    if (s.kelvin) data.color_temp_kelvin = s.kelvin
    else if (s.hs) data.hs_color = s.hs
    return callApproved({ domain: 'light', service: 'turn_on', entityId: s.entity, data, label: s.label, successText: `${s.pct ?? 100}% (undo)`, expect: (x) => x?.state === 'on' })
  }
  if ((e?.state === 'on') === s.on) return true
  if (s.kind === 'fan') return toggleFan(s.entity, s.label)
  if (s.kind === 'switch') return toggleSwitch(s.entity, s.label)
  return toggleBoolean(s.entity, s.label)
}
