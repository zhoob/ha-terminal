// Your own themes (user 2026-11-20: "any theme can choose any colour and text and crt… saved as custom themes").
// A saved theme has its own slot (theme.ts slotKey "my:<id>:<mode>") holding its colours, font, size, corners,
// frame, screen effect and CRT, so it never overwrites a built-in theme: picking ha-shell shows ha-shell, picking
// yours shows yours. While one of yours is showing, changes you make go straight into it. Saved in this browser
// (and synced).
import { create } from 'zustand'
import { useCrt } from './crt'
import { currentSlot, shownMode, useTermTheme, type Mode, type ThemeName, type ThemeParts, type Vars } from './theme'

export type MyTheme = {
  id: string
  name: string
  /** The built-in theme it started from (its base colours and dark / light). */
  base: ThemeName
  mode: Mode
  saved: number
  /** Older saves kept their settings here; they're moved into the theme's own slot on load. */
  vars?: Partial<Vars>
  parts?: ThemeParts
  crt?: Parameters<ReturnType<typeof useCrt.getState>['load']>[0]
}

const KEY = 'ha-terminal-my-themes'
const store = (list: MyTheme[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* this browser only */
  }
}
const slotOf = (m: MyTheme) => `my:${m.id}:${shownMode(m.base, m.mode)}`

/** Saved themes, with older ones' settings moved into their own slots (once). */
const load = (): MyTheme[] => {
  let list: MyTheme[] = []
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    list = Array.isArray(v) ? v : []
  } catch {
    return []
  }
  if (!list.some((m) => m.vars || m.parts || m.crt)) return list
  const t = useTermTheme.getState()
  let custom = t.custom
  let parts = t.parts
  for (const m of list) {
    const slot = slotOf(m)
    if (m.vars && !custom[slot]) custom = { ...custom, [slot]: m.vars }
    if (m.parts && !parts[slot]) parts = { ...parts, [slot]: m.parts }
    if (m.crt) useCrt.getState().copyTo(slot, { level: m.crt.level, parts: { bloom: true, lines: true, glass: true, flicker: true, ...m.crt.parts }, lines: { strength: 25, gap: 3, thick: 1, roll: false, ...m.crt.lines } })
  }
  t.restore({ name: t.name, mode: t.mode, mine: t.mine, custom, parts })
  const clean = list.map(({ id, name, base, mode, saved }) => ({ id, name, base, mode, saved }))
  store(clean)
  return clean
}

export const useMyThemes = create<{
  list: MyTheme[]
  /** Save what's showing now as a new theme of yours, or into one of yours with the same name. */
  save: (name: string) => MyTheme
  remove: (id: string) => void
  restore: (list: MyTheme[]) => void
}>((set, get) => ({
  list: load(),
  save: (name) => {
    const t = useTermTheme.getState()
    const from = currentSlot(t)
    const old = get().list.find((x) => x.name.toLowerCase() === name.toLowerCase())
    const theme: MyTheme = { id: old?.id ?? `my-${Date.now().toString(36)}`, name, base: t.name, mode: t.mode, saved: Date.now() }
    const to = slotOf(theme)
    // Copy everything showing now into the theme's own slot, then show it.
    if (from !== to) {
      const crt = useCrt.getState()
      useCrt.getState().copyTo(to, { level: crt.level, parts: crt.parts, lines: crt.lines })
      t.restore({ name: t.name, mode: t.mode, mine: theme.id, custom: { ...t.custom, [to]: { ...t.custom[from] } }, parts: { ...t.parts, [to]: { ...t.parts[from] } } })
    }
    const list = old ? get().list.map((x) => (x.id === old.id ? theme : x)) : [...get().list, theme]
    store(list)
    set({ list })
    return theme
  },
  remove: (id) => {
    const m = get().list.find((x) => x.id === id)
    const list = get().list.filter((x) => x.id !== id)
    store(list)
    set({ list })
    // Showing it: back to the built-in it came from.
    const t = useTermTheme.getState()
    if (m && t.mine === id) t.restore({ name: t.name, mode: t.mode, mine: null, custom: t.custom, parts: t.parts })
  },
  /** Put a whole list back (undo). */
  restore: (list) => {
    store(list)
    set({ list })
  },
}))

/** Show one of your themes. Returns an undo that goes back to what was showing. */
export function applyMyTheme(m: MyTheme): () => void {
  const t = useTermTheme.getState()
  const before = { name: t.name, mode: t.mode, mine: t.mine, custom: t.custom, parts: t.parts }
  t.restore({ name: m.base, mode: m.mode, mine: m.id, custom: t.custom, parts: t.parts })
  return () => useTermTheme.getState().restore(before)
}
