// Terminal themes. Every colour in the terminal (and its drawer, palette, toasts)
// reads a CSS variable; a theme is just a set of values for those variables.
// Classes below are written out in full so Tailwind generates them.
import { create } from 'zustand'

export type ThemeName = 'shell' | 'pop' | 'phosphor' | 'vapor' | 'vscode' | 'macos'

export type Vars = {
  bg: string // page
  surface: string // session pane
  pane: string // side panes
  raised: string // input
  popup: string // suggestion list
  hover: string
  sel: string // selected row
  borderSoft: string
  border: string
  borderStrong: string
  borderHover: string
  dot: string // window dots, scrollbars
  status: string // status line background
  seg: string // status line first segment background
  segText: string
  text: string
  text2: string
  muted: string
  dim: string
  cyan: string
  violet: string
  green: string
  amber: string
  red: string
  pink: string
  font: string
  size: string
  /** Corner radius for panes and inputs. */
  radius: string
}

/** Window chrome around the whole terminal. */
export type Frame = 'none' | 'vscode' | 'macos'
/** Screen effect: phosphor = glow in the text colour + scanlines; vapor = late-90s CRT (fringing, grille, curvature, rolling band). */
export type Fx = 'none' | 'phosphor' | 'vapor'
/**
 * Any theme can take any frame and any screen effect (user 2026-11-20: "make all themes interoperable"), as well
 * as its own colours, font, size and corners (Custom). Kept per theme + mode like the colours.
 */
/** bezel: the vapor effect's curved screen in a monitor bezel (on unless turned off; user 2026-11-21). */
export type ThemeParts = { frame?: Frame; fx?: Fx; bezel?: boolean }

export type Theme = {
  name: ThemeName
  label: string
  blurb: string
  vars: Vars
  /** Light-mode values. Themes without one (phosphor) stay dark. */
  light?: Vars
  /** Its own window chrome (any theme can choose another: ThemeParts). */
  frame: Frame
  /** Its own screen effect (any theme can choose another: ThemeParts). */
  fx?: Exclude<Fx, 'none'>
}

const shell: Theme = {
  name: 'shell',
  label: 'ha-shell',
  blurb: 'modern charcoal, soft accents',
  frame: 'none',
  vars: {
    bg: '#0d0e12', surface: '#0f1014', pane: '#111217', raised: '#121318', popup: '#15161c', hover: '#1a1b22', sel: '#1f2129',
    borderSoft: '#1d1f26', border: '#23252d', borderStrong: '#2c2f39', borderHover: '#3b3f4c', dot: '#2a2d38',
    status: '#0b0c0f', seg: '#c4b5fd', segText: '#0d0e12',
    text: '#e6e7eb', text2: '#c9cbd6', muted: '#8b8fa3', dim: '#5b5f70',
    cyan: '#7dd3fc', violet: '#c4b5fd', green: '#86efac', amber: '#fcd34d', red: '#fda4af', pink: '#f9a8d4',
    font: "'Geist Mono Variable', ui-monospace, monospace", size: '13px', radius: '12px',
  },
  light: {
    bg: '#f4f4f7', surface: '#ffffff', pane: '#fafafc', raised: '#ffffff', popup: '#ffffff', hover: '#f1f0f6', sel: '#e7e3fc',
    borderSoft: '#ebebf0', border: '#e1e1e8', borderStrong: '#d0d0d9', borderHover: '#a5a6b6', dot: '#cdced8',
    status: '#ececf1', seg: '#6d5bd0', segText: '#ffffff',
    text: '#1c1d23', text2: '#393b46', muted: '#646879', dim: '#9599a9',
    cyan: '#0369a1', violet: '#6d4fd6', green: '#15803d', amber: '#b45309', red: '#be123c', pink: '#be185d',
    font: "'Geist Mono Variable', ui-monospace, monospace", size: '13px', radius: '12px',
  },
}

const phosphor: Theme = {
  name: 'phosphor',
  label: 'phosphor',
  blurb: 'OG green CRT, glow + scanlines',
  frame: 'none',
  fx: 'phosphor',
  vars: {
    bg: '#020803', surface: '#030a04', pane: '#041006', raised: '#051307', popup: '#06180a', hover: '#0a2410', sel: '#0f3317',
    borderSoft: '#0b2611', border: '#0f3a18', borderStrong: '#155222', borderHover: '#1f7a33', dot: '#155222',
    status: '#020803', seg: '#33ff66', segText: '#020803',
    text: '#5dff85', text2: '#3fdc68', muted: '#2aa84a', dim: '#1b6b30',
    // Kept from ha-shell on purpose: accents that read as meaning (warnings, highlights).
    cyan: '#9dffb8', violet: '#b8ffa0', green: '#33ff66', amber: '#ffcc33', red: '#ff5f56', pink: '#ffb3c7',
    font: "'VT323', ui-monospace, monospace", size: '17px', radius: '3px',
  },
}

const vapor: Theme = {
  name: 'vapor',
  label: 'vapor',
  blurb: 'late-90s CRT, a hint of vaporwave',
  frame: 'none',
  fx: 'vapor',
  vars: {
    bg: '#0d0820', surface: '#100a24', pane: '#130c2a', raised: '#170f31', popup: '#1b1238', hover: '#211643', sel: '#2c1d55',
    borderSoft: '#1f1540', border: '#291c4e', borderStrong: '#382766', borderHover: '#5a3d9a', dot: '#382766',
    status: '#0a0619', seg: '#ff71ce', segText: '#0d0820',
    text: '#e8ecff', text2: '#c9cdf2', muted: '#9a93c9', dim: '#5f5791',
    cyan: '#01cdfe', violet: '#b967ff', green: '#05ffa1', amber: '#fffb96', red: '#ff6b8b', pink: '#ff71ce',
    font: "'Space Mono', ui-monospace, monospace", size: '13px', radius: '6px',
  },
  // Daytime vapor: a pastel screen in a beige 1998 monitor.
  light: {
    bg: '#f4eafd', surface: '#fbf6ff', pane: '#f7effe', raised: '#fffbff', popup: '#fffbff', hover: '#efe3fc', sel: '#e3cffa',
    borderSoft: '#ead9f8', border: '#dfcbf3', borderStrong: '#ccb3ea', borderHover: '#a27ad9', dot: '#cfb8ec',
    status: '#ecdcfb', seg: '#d6338f', segText: '#ffffff',
    text: '#29164a', text2: '#43306b', muted: '#76639b', dim: '#a493c4',
    cyan: '#0083a8', violet: '#7b2cbf', green: '#00895a', amber: '#9a6200', red: '#cf3350', pink: '#c2257f',
    font: "'Space Mono', ui-monospace, monospace", size: '13px', radius: '6px',
  },
}

const vscode: Theme = {
  name: 'vscode',
  label: 'vs code',
  blurb: 'Dark Modern, terminal panel',
  frame: 'vscode',
  vars: {
    bg: '#1f1f1f', surface: '#181818', pane: '#181818', raised: '#1f1f1f', popup: '#202020', hover: '#2a2d2e', sel: '#04395e',
    borderSoft: '#2b2b2b', border: '#2b2b2b', borderStrong: '#3c3c3c', borderHover: '#0078d4', dot: '#424242',
    status: '#181818', seg: '#0078d4', segText: '#ffffff',
    text: '#cccccc', text2: '#bbbbbb', muted: '#9d9d9d', dim: '#6e7681',
    cyan: '#4fc1ff', violet: '#c586c0', green: '#4ec9b0', amber: '#dcdcaa', red: '#f14c4c', pink: '#ce9178',
    font: "'Cascadia Code Variable', Consolas, ui-monospace, monospace", size: '13px', radius: '0px',
  },
  // Light Modern.
  light: {
    bg: '#f8f8f8', surface: '#ffffff', pane: '#f8f8f8', raised: '#ffffff', popup: '#f8f8f8', hover: '#f2f2f2', sel: '#cce4ff',
    borderSoft: '#e5e5e5', border: '#e5e5e5', borderStrong: '#cecece', borderHover: '#005fb8', dot: '#c4c4c4',
    status: '#f8f8f8', seg: '#005fb8', segText: '#ffffff',
    text: '#3b3b3b', text2: '#333333', muted: '#616161', dim: '#8b8b8b',
    cyan: '#0070c1', violet: '#af00db', green: '#098658', amber: '#795e26', red: '#cd3131', pink: '#a31515',
    font: "'Cascadia Code Variable', Consolas, ui-monospace, monospace", size: '13px', radius: '0px',
  },
}

const macos: Theme = {
  name: 'macos',
  label: 'macOS',
  blurb: 'Terminal.app window, frosted',
  frame: 'macos',
  vars: {
    bg: '#0b0b10', surface: 'rgba(30,30,32,0.78)', pane: 'rgba(36,36,38,0.72)', raised: 'rgba(44,44,46,0.8)', popup: 'rgba(40,40,42,0.96)', hover: 'rgba(255,255,255,0.06)', sel: 'rgba(10,132,255,0.28)',
    borderSoft: 'rgba(255,255,255,0.06)', border: 'rgba(255,255,255,0.09)', borderStrong: 'rgba(255,255,255,0.14)', borderHover: 'rgba(255,255,255,0.28)', dot: 'rgba(255,255,255,0.16)',
    status: 'rgba(28,28,30,0.85)', seg: '#0a84ff', segText: '#ffffff',
    text: '#f2f2f7', text2: '#d1d1d6', muted: '#98989f', dim: '#636366',
    cyan: '#64d2ff', violet: '#bf5af2', green: '#30d158', amber: '#ffd60a', red: '#ff453a', pink: '#ff6482',
    font: "ui-monospace, 'SF Mono', Menlo, 'JetBrains Mono Variable', monospace", size: '13px', radius: '8px',
  },
  light: {
    bg: '#eef0f5', surface: 'rgba(255,255,255,0.74)', pane: 'rgba(250,250,252,0.7)', raised: 'rgba(255,255,255,0.86)', popup: 'rgba(252,252,253,0.97)', hover: 'rgba(0,0,0,0.045)', sel: 'rgba(0,122,255,0.16)',
    borderSoft: 'rgba(0,0,0,0.06)', border: 'rgba(0,0,0,0.09)', borderStrong: 'rgba(0,0,0,0.14)', borderHover: 'rgba(0,0,0,0.26)', dot: 'rgba(0,0,0,0.16)',
    status: 'rgba(246,246,248,0.85)', seg: '#007aff', segText: '#ffffff',
    text: '#1d1d1f', text2: '#3a3a3c', muted: '#6e6e73', dim: '#a1a1a6',
    cyan: '#0071a4', violet: '#8944ab', green: '#248a3d', amber: '#b25000', red: '#d70015', pink: '#d30f45',
    font: "ui-monospace, 'SF Mono', Menlo, 'JetBrains Mono Variable', monospace", size: '13px', radius: '8px',
  },
}

/** Pop (user 2026-11-16): modern near-black and greys everywhere (no coloured frames); only the text,
 * sliders and accents are loud, primary-style colours: blue names, yellow prompt and headings, magenta
 * scenes, green on, orange warnings, red errors. */
const pop: Theme = {
  name: 'pop',
  label: 'pop',
  blurb: 'near-black greys with loud primary colours on text and controls',
  frame: 'none',
  vars: {
    bg: '#08080a', surface: '#0d0d10', pane: '#111114', raised: '#17171b', popup: '#1a1a1f', hover: '#222228', sel: '#1c2a52',
    borderSoft: '#1b1b20', border: '#26262d', borderStrong: '#35353e', borderHover: '#4c4c58', dot: '#2f2f38',
    status: '#060607', seg: '#ffd400', segText: '#08080a',
    text: '#f5f5f7', text2: '#d6d6dc', muted: '#9c9ca8', dim: '#6b6b78',
    cyan: '#2f7bff', violet: '#ffd400', green: '#00e05a', amber: '#ff9500', red: '#ff2a3d', pink: '#ff2bd6',
    font: "'Geist Mono Variable', ui-monospace, monospace", size: '13px', radius: '12px',
  },
}

export const THEMES: Record<ThemeName, Theme> = { shell, pop, phosphor, vapor, vscode, macos }
export const THEME_NAMES = Object.keys(THEMES) as ThemeName[]

const CSS_VAR: Record<keyof Vars, string> = {
  bg: '--t-bg', surface: '--t-surface', pane: '--t-pane', raised: '--t-raised', popup: '--t-popup', hover: '--t-hover', sel: '--t-sel',
  borderSoft: '--t-border-soft', border: '--t-border', borderStrong: '--t-border-strong', borderHover: '--t-border-hover', dot: '--t-dot',
  status: '--t-status', seg: '--t-seg', segText: '--t-seg-text',
  text: '--t-text', text2: '--t-text2', muted: '--t-muted', dim: '--t-dim',
  cyan: '--t-cyan', violet: '--t-violet', green: '--t-green', amber: '--t-amber', red: '--t-red', pink: '--t-pink',
  font: '--t-font', size: '--t-size', radius: '--t-radius',
}

export type Mode = 'dark' | 'light'

/** The mode actually showing (phosphor is dark-only). */
export const shownMode = (name: ThemeName, mode: Mode): Mode => (mode === 'light' && THEMES[name].light ? 'light' : 'dark')

/** Theme values before the user's own colours are applied. */
export function baseVars(name: ThemeName, mode: Mode): Vars {
  const t = THEMES[name]
  return shownMode(name, mode) === 'light' ? t.light! : t.vars
}

/** Key for the user's overrides: each theme keeps its own, separately for dark and light. */
export const customKey = (name: ThemeName, mode: Mode) => `${name}:${shownMode(name, mode)}`

/**
 * Where the settings of the theme showing now live (user 2026-11-20): a built-in theme's own slot, or, while one of
 * your saved themes is showing, that theme's own slot ("my:<id>:<mode>"), so your themes never overwrite a built-in.
 */
export const slotKey = (name: ThemeName, mode: Mode, mine: string | null) => (mine ? `my:${mine}:${shownMode(name, mode)}` : customKey(name, mode))
/** The slot showing now, live (a string, so it only re-renders when it changes). */
export const useCurrentSlot = () => useTermTheme((s) => currentSlot(s))
/** The slot showing now. */
export const currentSlot = (s: { name: ThemeName; mode: Mode; mine: string | null } = useTermTheme.getState()) => slotKey(s.name, s.mode, s.mine)

/** The colours actually in use: the theme (light values when asked for and it has them) plus that slot's overrides. */
export function varsFor(name: ThemeName, mode: Mode, custom: Custom = useTermTheme.getState().custom, slot = customKey(name, mode)): Vars {
  return { ...baseVars(name, mode), ...custom[slot] }
}

/** Put a theme's variables on <html> (so portals like the drawer and palette inherit them). */
export function applyTheme(name: ThemeName, mode: Mode, custom?: Custom, slot?: string) {
  const root = document.documentElement
  for (const [k, v] of Object.entries(varsFor(name, mode, custom, slot))) root.style.setProperty(CSS_VAR[k as keyof Vars], v)
  root.dataset.termTheme = name
  root.dataset.termMode = shownMode(name, mode)
  return () => {
    for (const v of Object.values(CSS_VAR)) root.style.removeProperty(v)
    delete root.dataset.termTheme
    delete root.dataset.termMode
  }
}

/**
 * A lamp's real colour, kept readable on the current background: in light mode
 * near-white bulbs (warm / cool white) are mixed toward ink so they still show.
 */
export const lamp = (colour: string) => `color-mix(in oklab, ${colour} var(--t-lamp, 100%), var(--t-text))`

const KEY = 'ha-terminal-theme'
const saved = (): ThemeName => {
  try {
    const v = localStorage.getItem(KEY) as ThemeName | null
    return v && v in THEMES ? v : 'shell'
  } catch {
    return 'shell'
  }
}

const MODE_KEY = 'ha-terminal-mode'
const savedMode = (): Mode => {
  try {
    return localStorage.getItem(MODE_KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

const MINE_KEY = 'ha-terminal-my-theme-active'
const savedMine = (): string | null => {
  try {
    return localStorage.getItem(MINE_KEY)
  } catch {
    return null
  }
}
const PARTS_KEY = 'ha-terminal-theme-parts'
const savedParts = (): Record<string, ThemeParts> => {
  try {
    const v = JSON.parse(localStorage.getItem(PARTS_KEY) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
/** The frame and screen effect in use: your choice for this theme + mode, else the theme's own. */
export const frameFor = (name: ThemeName, mode: Mode, parts = useTermTheme.getState().parts, slot = customKey(name, mode)): Frame => parts[slot]?.frame ?? THEMES[name].frame
/** Whether the vapor effect draws its curved screen in a bezel (the default) or runs edge to edge. */
export const bezelFor = (parts: Record<string, ThemeParts>, slot: string) => parts[slot]?.bezel !== false
export const fxFor = (name: ThemeName, mode: Mode, parts = useTermTheme.getState().parts, slot = customKey(name, mode)): Fx => parts[slot]?.fx ?? THEMES[name].fx ?? 'none'

/** The user's own values per theme + mode (colours, font, size), like an editor's colour customisations. */
export type Custom = Record<string, Partial<Vars>>
const CUSTOM_KEY = 'ha-terminal-custom'
const savedCustom = (): Custom => {
  try {
    const v = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
const storeCustom = (c: Custom) => {
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(c))
  } catch {
    /* per-viewer preference only */
  }
}

type ThemeState = {
  name: ThemeName
  mode: Mode
  /** One of your saved themes showing (its id), or null for a built-in theme. */
  mine: string | null
  custom: Custom
  /** Frame and screen effect per theme + mode (empty = the theme's own). */
  parts: Record<string, ThemeParts>
  setPart: (p: ThemeParts) => void
  /** Put back a whole saved state at once (loading one of your themes, or undoing that). */
  restore: (s: { name: ThemeName; mode: Mode; mine: string | null; custom: Custom; parts: Record<string, ThemeParts> }) => void
  set: (n: ThemeName) => void
  setMode: (m: Mode) => void
  /** Set (or with null, clear) one value for the current theme + mode. */
  setVar: (k: keyof Vars, v: string | null) => void
  /** Replace several values at once (a colour scheme). */
  setVars: (vals: Partial<Vars>) => void
  /** Clear overrides for the current theme + mode (optionally only some keys). */
  reset: (keys?: (keyof Vars)[]) => void
}

export const useTermTheme = create<ThemeState>((set, get) => ({
  name: saved(),
  mode: savedMode(),
  mine: savedMine(),
  custom: savedCustom(),
  parts: savedParts(),
  setPart: (part) => {
    const { name, parts } = get()
    const key = currentSlot(get())
    const cur: ThemeParts = { ...parts[key], ...part }
    // Back to the theme's own: forget the choice.
    if (cur.frame === THEMES[name].frame) delete cur.frame
    if (cur.fx === (THEMES[name].fx ?? 'none')) delete cur.fx
    if (cur.bezel === true) delete cur.bezel
    const next = { ...parts, [key]: cur }
    try {
      localStorage.setItem(PARTS_KEY, JSON.stringify(next))
    } catch {
      /* per-viewer preference only */
    }
    set({ parts: next })
  },
  restore: (s) => {
    try {
      localStorage.setItem(KEY, s.name)
      localStorage.setItem(MODE_KEY, s.mode)
      if (s.mine) localStorage.setItem(MINE_KEY, s.mine)
      else localStorage.removeItem(MINE_KEY)
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(s.custom))
      localStorage.setItem(PARTS_KEY, JSON.stringify(s.parts))
    } catch {
      /* per-viewer preference only */
    }
    set(s)
  },
  setVar: (k, v) => {
    const { custom } = get()
    const key = currentSlot(get())
    const cur = { ...custom[key] }
    if (v === null) delete cur[k]
    else cur[k] = v
    const next = { ...custom, [key]: cur }
    storeCustom(next)
    set({ custom: next })
  },
  setVars: (vals) => {
    const { custom } = get()
    const key = currentSlot(get())
    const next = { ...custom, [key]: { ...custom[key], ...vals } }
    storeCustom(next)
    set({ custom: next })
  },
  reset: (keys) => {
    const { custom } = get()
    const key = currentSlot(get())
    const cur = { ...custom[key] }
    if (keys) for (const k of keys) delete cur[k]
    const next = { ...custom, [key]: keys ? cur : {} }
    storeCustom(next)
    // A full reset also puts the theme's own frame and effect back.
    if (!keys) {
      const parts = { ...get().parts, [key]: {} }
      try {
        localStorage.setItem(PARTS_KEY, JSON.stringify(parts))
      } catch {
        /* per-viewer preference only */
      }
      set({ custom: next, parts })
    } else set({ custom: next })
  },
  set: (name) => {
    try {
      localStorage.setItem(KEY, name)
      localStorage.removeItem(MINE_KEY)
    } catch {
      /* per-viewer preference only */
    }
    // Picking a theme by name shows that built-in theme (with only its own changes), not one of yours.
    set({ name, mine: null })
  },
  setMode: (mode) => {
    try {
      localStorage.setItem(MODE_KEY, mode)
    } catch {
      /* per-viewer preference only */
    }
    set({ mode })
  },
}))

export type TermLayout = 'auto' | 'wide' | 'tall'
export const LAYOUTS: TermLayout[] = ['auto', 'wide', 'tall']
const LAYOUT_KEY = 'ha-terminal-layout'
const savedLayout = (): TermLayout => {
  try {
    const v = localStorage.getItem(LAYOUT_KEY) as TermLayout | null
    return v && LAYOUTS.includes(v) ? v : 'auto'
  } catch {
    return 'auto'
  }
}

/** auto follows the screen (portrait → tall); wide / tall force it. */
export const useTermLayout = create<{ layout: TermLayout; set: (l: TermLayout) => void }>((set) => ({
  layout: savedLayout(),
  set: (layout) => {
    try {
      localStorage.setItem(LAYOUT_KEY, layout)
    } catch {
      /* per-viewer preference only */
    }
    set({ layout })
  },
}))

/** Text colour / font classes. */
export const T = {
  font: 'font-[family-name:var(--t-font)] text-[length:var(--t-size)]',
  bg: 'bg-[var(--t-bg)]',
  pane: 'bg-[var(--t-pane)]',
  border: 'border-[var(--t-border)]',
  text: 'text-[var(--t-text)]',
  muted: 'text-[var(--t-muted)]',
  dim: 'text-[var(--t-dim)]',
  cyan: 'text-[var(--t-cyan)]',
  violet: 'text-[var(--t-violet)]',
  green: 'text-[var(--t-green)]',
  amber: 'text-[var(--t-amber)]',
  red: 'text-[var(--t-red)]',
  pink: 'text-[var(--t-pink)]',
  /** Type scale inside cards: a heading line, and small supporting text (stats, times, sources). */
  title: 'font-medium text-[var(--t-text)]',
  meta: 'text-[length:calc(var(--t-size)*0.88)] text-[var(--t-dim)]',
} as const

/** Colours for inline styles (resolve against the current theme). */
export const HEX = {
  bg: 'var(--t-bg)',
  pane: 'var(--t-pane)',
  text: 'var(--t-text)',
  muted: 'var(--t-muted)',
  dim: 'var(--t-dim)',
  cyan: 'var(--t-cyan)',
  violet: 'var(--t-violet)',
  green: 'var(--t-green)',
  amber: 'var(--t-amber)',
  red: 'var(--t-red)',
  pink: 'var(--t-pink)',
} as const

/** Toggle browser full screen. Resolves true when now full screen. */
export async function toggleFullscreen(): Promise<boolean> {
  // Some embedded browsers never settle the request; don't let a command hang on it.
  const settle = (p: Promise<void>) => Promise.race([p, new Promise<void>((r) => setTimeout(r, 1500))])
  try {
    if (document.fullscreenElement) await settle(document.exitFullscreen())
    else await settle(document.documentElement.requestFullscreen())
  } catch {
    /* refused (e.g. no user gesture): report the real state below */
  }
  return !!document.fullscreenElement
}

/** A text bar like ████▌░░░ for 0–100. */
export function bar(pct: number, width = 12) {
  const full = Math.floor((pct / 100) * width)
  const half = (pct / 100) * width - full >= 0.5
  return '█'.repeat(full) + (half ? '▌' : '') + '░'.repeat(Math.max(0, width - full - (half ? 1 : 0)))
}

// ---------------------------------------------------------------- settings popup state

export type SettingsTab = 'home' | 'theme' | 'colours' | 'text' | 'prompt' | 'dock' | 'layout' | 'wall' | 'alerts' | 'aliases' | 'tabs' | 'statusbar' | 'events' | 'permissions' | 'connection' | 'backup' | 'dashboards'

export const useTermSettings = create<{ open: boolean; tab: SettingsTab; show: (tab?: SettingsTab) => void; hide: () => void }>((set) => ({
  open: false,
  tab: 'theme',
  show: (tab) => set((s) => ({ open: true, tab: tab ?? s.tab })),
  hide: () => set({ open: false }),
}))

/** Step the text size for the current theme (Ctrl+= / Ctrl+-). */
export function stepSize(dir: 1 | -1) {
  const st = useTermTheme.getState()
  const base = parseFloat(baseVars(st.name, st.mode).size)
  const cur = parseFloat(varsFor(st.name, st.mode, st.custom, currentSlot(st)).size)
  const next = Math.min(24, Math.max(10, cur + dir))
  st.setVar('size', next === base ? null : `${next}px`)
  return next
}

// ---------------------------------------------------------------- prompt (Starship-style segments)

export type BuiltInSegment = 'time' | 'lights' | 'door' | 'weather' | 'temp' | 'link' | 'status'
/** A built-in segment, or any entity as "entity:<id>". */
export type PromptSegment = BuiltInSegment | `entity:${string}`
export const PROMPT_SEGMENTS: { id: BuiltInSegment; label: string; hint: string }[] = [
  { id: 'status', label: 'Last result', hint: '✓ or ✗ and how long the last command took' },
  { id: 'time', label: 'Time', hint: '16:42' },
  { id: 'lights', label: 'Lights on', hint: '◐ 2 on' },
  { id: 'door', label: 'Door', hint: 'door closed · amber when open' },
  { id: 'weather', label: 'Weather', hint: '17° cloudy' },
  { id: 'temp', label: 'Indoor climate', hint: '23.4° 45% · your indoor temperature and humidity' },
  { id: 'link', label: 'Connection', hint: 'shows only when not connected' },
]
export type PromptStyle = 'plain' | 'powerline' | 'minimal'
/**
 * How Tab completes (user 2026-11-20): 'shell' like zsh (nothing highlighted until you press Tab, then Tab steps
 * through and Enter picks), or 'editor' like VS Code (the first suggestion is always highlighted and Tab accepts it).
 */
export type TabMode = 'shell' | 'editor'
export type PromptPrefs = { segments: PromptSegment[]; style: PromptStyle; symbol: string; twoLine: boolean; tab: TabMode }
export const PROMPT_SYMBOLS = ['❯', '$', '›', 'λ', '→', '#']
const PROMPT_KEY = 'ha-terminal-prompt'
const DEFAULT_PROMPT: PromptPrefs = { segments: ['link'], style: 'plain', symbol: '❯', twoLine: false, tab: 'shell' }
const savedPrompt = (): PromptPrefs => {
  try {
    return { ...DEFAULT_PROMPT, ...JSON.parse(localStorage.getItem(PROMPT_KEY) ?? '{}') }
  } catch {
    return DEFAULT_PROMPT
  }
}
export const usePromptPrefs = create<PromptPrefs & { update: (p: Partial<PromptPrefs>) => void; reset: () => void }>((set, get) => ({
  ...savedPrompt(),
  update: (p) => {
    const { segments, style, symbol, twoLine, tab } = { ...get(), ...p }
    const next = { segments, style, symbol, twoLine, tab }
    try {
      localStorage.setItem(PROMPT_KEY, JSON.stringify(next))
    } catch {
      /* per-viewer preference only */
    }
    set(next)
  },
  reset: () => get().update(DEFAULT_PROMPT),
}))

/** Last command result, for the prompt's status segment. */
export const useLastRun = create<{ ok: boolean | null; ms: number; set: (ok: boolean, ms: number) => void }>((set) => ({
  ok: null,
  ms: 0,
  set: (ok, ms) => set({ ok, ms }),
}))

/** Clicking a name anywhere in the output drops it into the prompt. */
export const usePromptInsert = create<{ text: string; n: number; replace: boolean; insert: (text: string) => void; fill: (line: string) => void; searchN: number; startSearch: () => void }>((set, get) => ({
  text: '',
  n: 0,
  replace: false,
  insert: (text) => set({ text, replace: false, n: get().n + 1 }),
  /** Replace the whole line (e.g. a domain clicked in ents fills "ents light."). */
  fill: (line) => set({ text: line, replace: true, n: get().n + 1 }),
  /** Ctrl+R pressed outside the prompt: focus it and start a history search. */
  searchN: 0,
  startSearch: () => set({ searchN: get().searchN + 1 }),
}))
