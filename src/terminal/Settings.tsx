// Terminal settings: one popup for everything about the look (theme, mode, colours, font, layout),
// laid out like an editor's settings. Opened by the gear in the header, `settings`, or Ctrl+,.
// Colour changes are saved per theme and per mode, so each theme keeps its own customisations.
import { Switch } from './Switch'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DockPicker } from './TopEditor'
import { DockContents } from './EntitiesCardSettings'
import { useTopLayout } from './topLayout'
import { DASHBOARDS } from '@/dashboards'
import { ambientColour, useAmbient } from './ambient'
import { useHa } from '@/ha/store'
import { ALIAS_NAME, expand, useAliases } from './aliases'
import { AlertsSettings } from './AlertsSettings'
import { ViewPrefs } from './Workspace'
import { StatusBarSettings } from './StatusBar'
import { EventsSettings } from './EventsSettings'
import { PermissionsSettings } from './PermissionsSettings'
import { BackupSettings, ConnectionSettings } from './AccessSettings'
import { SETTINGS_PAGES as TABS } from './settingsPages'
import { CRT_PARTS, LINE_RANGES, crtFor, hasCrt, useCrt } from './crt'
import { ChevronRight, Keyboard, LayoutGrid, MonitorSmartphone, SlidersHorizontal, PanelsTopLeft, Tv, Paintbrush, Palette, Trash2, Plus, RotateCcw, Settings2, Type, X } from 'lucide-react'
import { toast } from 'sonner'
import { JumpPage } from './JumpPage'
import { useMenuStyle } from './menuStyle'
import { applyMyTheme, useMyThemes } from './myThemes'
import { cn } from '@/lib/utils'
import { PromptBar } from './Prompt'
import { YourHomeSettings } from './YourHomeSettings'
import { TextSlider, WallSettings } from './WallScreen'
import { PromptEntities } from './PromptEntities'
import { PROMPT_SEGMENTS, PROMPT_SYMBOLS, usePromptPrefs, THEMES, THEME_NAMES, baseVars, bezelFor, currentSlot, customKey, frameFor, fxFor, shownMode, slotKey, useCurrentSlot, useTermSettings, useTermTheme, varsFor, type Frame, type Fx, type Vars } from './theme'
import { ui } from './settingsUi'
import { Knob } from './Knob'


/** Every section, in plain words: what it's called, and one line on what it does. */

// ---------------------------------------------------------------- colour tokens

type Token = { key: keyof Vars; label: string; hint: string }
const TOKEN_GROUPS: { title: string; tokens: Token[] }[] = [
  {
    title: 'Text',
    tokens: [
      { key: 'text', label: 'Foreground', hint: 'commands you type, values' },
      { key: 'text2', label: 'Output', hint: 'body text in blocks' },
      { key: 'muted', label: 'Comments', hint: 'secondary text, labels, # notes' },
      { key: 'dim', label: 'Hints', hint: 'ghost completion, timings, rules' },
    ],
  },
  {
    title: 'Syntax',
    tokens: [
      { key: 'violet', label: 'Prompt & keywords', hint: 'prompt, headings, command names' },
      { key: 'cyan', label: 'Names & paths', hint: 'entities, rooms, selection, links' },
      { key: 'pink', label: 'Scenes & strings', hint: 'scenes, quoted values, highlights' },
    ],
  },
  {
    title: 'Status',
    tokens: [
      { key: 'green', label: 'Success · on', hint: '✓ results, on states, bars' },
      { key: 'amber', label: 'Warnings', hint: 'open doors, motion, pending' },
      { key: 'red', label: 'Errors', hint: '✗ results, offline, alerts' },
    ],
  },
  {
    title: 'Surfaces',
    tokens: [
      { key: 'bg', label: 'Background', hint: 'behind everything' },
      { key: 'surface', label: 'Session', hint: 'the main session pane' },
      { key: 'pane', label: 'Side panes', hint: 'top, tail, pins' },
      { key: 'sel', label: 'Selection', hint: 'selected rows, active tab' },
      { key: 'seg', label: 'Status segment', hint: 'first block of the status line' },
    ],
  },
]
const TEXT_TOKENS = TOKEN_GROUPS.slice(0, 3).flatMap((g) => g.tokens.map((t) => t.key))

/** Colour schemes: syntax and text colours only, laid over the theme's own surfaces. */
type Scheme = { name: string; dark: boolean; c: Pick<Vars, 'text' | 'text2' | 'muted' | 'dim' | 'violet' | 'cyan' | 'pink' | 'green' | 'amber' | 'red'> }
const SCHEMES: Scheme[] = [
  { name: 'Dracula', dark: true, c: { text: '#f8f8f2', text2: '#e2e2dc', muted: '#8f9bc4', dim: '#6272a4', violet: '#bd93f9', cyan: '#8be9fd', pink: '#ff79c6', green: '#50fa7b', amber: '#f1fa8c', red: '#ff5555' } },
  { name: 'Nord', dark: true, c: { text: '#eceff4', text2: '#d8dee9', muted: '#9aa5b8', dim: '#616e88', violet: '#b48ead', cyan: '#88c0d0', pink: '#d08770', green: '#a3be8c', amber: '#ebcb8b', red: '#bf616a' } },
  { name: 'One Dark', dark: true, c: { text: '#dcdfe4', text2: '#abb2bf', muted: '#7f848e', dim: '#5c6370', violet: '#c678dd', cyan: '#61afef', pink: '#e5c07b', green: '#98c379', amber: '#d19a66', red: '#e06c75' } },
  { name: 'Monokai', dark: true, c: { text: '#f8f8f2', text2: '#e6e6de', muted: '#a59f85', dim: '#75715e', violet: '#ae81ff', cyan: '#66d9ef', pink: '#f92672', green: '#a6e22e', amber: '#e6db74', red: '#f92672' } },
  { name: 'Gruvbox', dark: true, c: { text: '#ebdbb2', text2: '#d5c4a1', muted: '#a89984', dim: '#7c6f64', violet: '#d3869b', cyan: '#83a598', pink: '#fe8019', green: '#b8bb26', amber: '#fabd2f', red: '#fb4934' } },
  { name: 'Tokyo Night', dark: true, c: { text: '#c0caf5', text2: '#a9b1d6', muted: '#7a83ad', dim: '#565f89', violet: '#bb9af7', cyan: '#7dcfff', pink: '#ff9e64', green: '#9ece6a', amber: '#e0af68', red: '#f7768e' } },
  { name: 'Catppuccin Mocha', dark: true, c: { text: '#cdd6f4', text2: '#bac2de', muted: '#9399b2', dim: '#6c7086', violet: '#cba6f7', cyan: '#89dceb', pink: '#f5c2e7', green: '#a6e3a1', amber: '#f9e2af', red: '#f38ba8' } },
  { name: 'Solarized', dark: true, c: { text: '#eee8d5', text2: '#93a1a1', muted: '#839496', dim: '#586e75', violet: '#6c71c4', cyan: '#2aa198', pink: '#d33682', green: '#859900', amber: '#b58900', red: '#dc322f' } },
  { name: 'Solarized Light', dark: false, c: { text: '#073642', text2: '#586e75', muted: '#657b83', dim: '#93a1a1', violet: '#6c71c4', cyan: '#268bd2', pink: '#d33682', green: '#859900', amber: '#b58900', red: '#dc322f' } },
  { name: 'GitHub Light', dark: false, c: { text: '#1f2328', text2: '#3d444d', muted: '#59636e', dim: '#818b98', violet: '#8250df', cyan: '#0550ae', pink: '#0a3069', green: '#116329', amber: '#953800', red: '#cf222e' } },
  { name: 'One Light', dark: false, c: { text: '#383a42', text2: '#4f525e', muted: '#696c77', dim: '#a0a1a7', violet: '#a626a4', cyan: '#4078f2', pink: '#c18401', green: '#50a14f', amber: '#986801', red: '#e45649' } },
  { name: 'Catppuccin Latte', dark: false, c: { text: '#4c4f69', text2: '#5c5f77', muted: '#6c6f85', dim: '#9ca0b0', violet: '#8839ef', cyan: '#1e66f5', pink: '#ea76cb', green: '#40a02b', amber: '#df8e1d', red: '#d20f39' } },
]

const FONTS: { label: string; value: string | null }[] = [
  { label: 'Theme default', value: null },
  { label: 'Geist Mono', value: "'Geist Mono Variable', ui-monospace, monospace" },
  { label: 'JetBrains Mono', value: "'JetBrains Mono Variable', ui-monospace, monospace" },
  { label: 'Cascadia Code', value: "'Cascadia Code Variable', Consolas, ui-monospace, monospace" },
  { label: 'Space Mono', value: "'Space Mono', ui-monospace, monospace" },
  { label: 'VT323', value: "'VT323', ui-monospace, monospace" },
  { label: 'System mono', value: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace" },
]
const SIZES = [11, 12, 13, 14, 15, 16, 17, 18, 20]

/** Any CSS colour → #rrggbb for <input type="color"> (alpha dropped). */
function toHex(css: string) {
  if (/^#[0-9a-f]{6}$/i.test(css)) return css.toLowerCase()
  if (/^#[0-9a-f]{3}$/i.test(css)) return `#${[...css.slice(1)].map((c) => c + c).join('')}`.toLowerCase()
  const m = css.match(/rgba?\(([^)]+)\)/)
  if (m) {
    const [r, g, b] = m[1].split(',').map((x) => parseFloat(x))
    return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
  }
  return '#000000'
}

// ---------------------------------------------------------------- shared bits

const SECTION = ui.label
const btn = ui.btn

function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { v: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={ui.segGroup}>
      {options.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          role="radio"
          aria-checked={o.v === value}
          disabled={o.disabled}
          onClick={() => onChange(o.v)}
          className={cn(ui.seg(o.v === value), 'first-letter:uppercase')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** A few lines of fake session output in the current colours, like an editor's theme preview. */
function Preview() {
  return (
    <div className="t-raw rounded-[var(--t-radius)] border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3 font-[family-name:var(--t-font)] leading-relaxed" aria-hidden>
      <div>
        <span className="text-[var(--t-violet)]">~/living ❯</span> <span className="text-[var(--t-text)]">dim</span> <span className="text-[var(--t-cyan)]">ceiling</span> <span className="text-[var(--t-text)]">40</span>
        <span className="text-[var(--t-dim)]"> 0.4s</span>
      </div>
      <div className="text-[var(--t-green)]">✓ Living ceiling 40%</div>
      <div>
        <span className="text-[var(--t-violet)]">~/living ❯</span> <span className="text-[var(--t-text)]">scene</span> <span className="text-[var(--t-pink)]">"relax"</span>
      </div>
      <div className="text-[var(--t-text2)]">
        3 lights on <span className="text-[var(--t-muted)]"># 42 W · door</span> <span className="text-[var(--t-amber)]">open 12m</span>
      </div>
      <div className="text-[var(--t-red)]">✗ kettle: no response</div>
      <div className="text-[var(--t-dim)]">
        <span className="text-[var(--t-violet)]">~ ❯</span> wat<span className="opacity-60">ch net</span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- tabs

/** A theme's swatch: drawn in its own colours (with your changes), font and corners. */
function Swatch({ v }: { v: Vars }) {
  return (
    <span className="flex w-20 shrink-0 flex-col justify-center gap-1 rounded-[4px] px-2 py-1.5" style={{ background: v.surface, border: `1px solid ${v.border}`, fontFamily: v.font }}>
      <span className="text-[10px] leading-none" style={{ color: v.violet }}>
        ❯ <span style={{ color: v.text }}>ls</span>
      </span>
      <span className="flex gap-1">
        {[v.cyan, v.green, v.amber, v.red, v.pink].map((c, i) => (
          <span key={i} className="size-2 rounded-full" style={{ background: c }} />
        ))}
      </span>
    </span>
  )
}

const FRAME_LABEL: Record<Frame, string> = { none: 'no frame', vscode: 'VS Code frame', macos: 'macOS window' }
const FX_LABEL: Record<Fx, string> = { none: 'no effect', phosphor: 'phosphor glow', vapor: 'vapor CRT' }

/**
 * Themes (user 2026-11-20): the built-in ones are starting points; every one can take any colours, font, size,
 * corners, frame, screen effect and CRT, and the whole mix can be saved as your own theme.
 */
function ThemePicker() {
  const name = useTermTheme((s) => s.name)
  const mode = useTermTheme((s) => s.mode)
  const custom = useTermTheme((s) => s.custom)
  const parts = useTermTheme((s) => s.parts)
  const set = useTermTheme((s) => s.set)
  const setMode = useTermTheme((s) => s.setMode)
  const showing = useTermTheme((s) => s.mine)
  const mine = useMyThemes((s) => s.list)
  useCrt((s) => s.level) // redraw the cards when the CRT changes
  const [saveAs, setSaveAs] = useState('')
  const card = (on: boolean) => cn('flex items-stretch gap-3 rounded-[var(--t-radius)] border p-2 text-left outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]', on ? 'border-[var(--t-cyan)] bg-[var(--t-sel)]' : 'border-[var(--t-border)] hover:border-[var(--t-border-hover)]')
  // What's showing is tracked, not guessed (user 2026-11-20: a built-in still showed one of yours as picked).
  const showingMine = mine.find((m) => m.id === showing)
  const key = slotKey(name, mode, showing)
  const changedSlot = (k: string) => Object.keys(custom[k] ?? {}).length > 0 || Object.keys(parts[k] ?? {}).length > 0 || hasCrt(k)
  const changed = !showingMine && changedSlot(key)
  const undoToast = (what: string, undo: () => void) => toast(what, { duration: 8000, action: { label: 'Undo', onClick: undo } })
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className={ui.label}>Built in</span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {THEME_NAMES.map((n) => {
            const k = customKey(n, mode)
            const edited = changedSlot(k)
            const on = n === name && !showingMine
            return (
              <button key={n} type="button" onClick={() => set(n)} aria-pressed={on} className={card(on)}>
                <Swatch v={varsFor(n, mode, custom)} />
                <span className="min-w-0">
                  <span className="block text-[var(--t-text)]">
                    {THEMES[n].label}
                    {edited && <span className="ml-1.5 text-[var(--t-amber)]" title="has your changes">●</span>}
                  </span>
                  <span className="block truncate text-[12px] text-[var(--t-muted)]">{THEMES[n].blurb}</span>
                  <span className="block truncate text-[11px] text-[var(--t-dim)]">
                    {FRAME_LABEL[frameFor(n, mode, parts)]} · {FX_LABEL[fxFor(n, mode, parts)]}
                    {!THEMES[n].light && ' · dark only'}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className={ui.label}>Your themes</span>
        {mine.length ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {mine.map((m) => {
              const on = showingMine?.id === m.id
              return (
                <div key={m.id} className={cn(card(on), 'pr-1')}>
                  <button type="button" aria-pressed={on} onClick={() => undoToast(`Showing ${m.name}`, applyMyTheme(m))} className="flex min-w-0 flex-1 items-stretch gap-3 text-left outline-none">
                    <Swatch v={varsFor(m.base, m.mode, custom, slotKey(m.base, m.mode, m.id))} />
                    <span className="min-w-0">
                      <span className="block truncate text-[var(--t-text)]">{m.name}</span>
                      <span className="block truncate text-[12px] text-[var(--t-muted)]">
                        from {THEMES[m.base].label} · {m.mode}
                      </span>
                      <span className="block truncate text-[11px] text-[var(--t-dim)]">
                        {FRAME_LABEL[frameFor(m.base, m.mode, parts, slotKey(m.base, m.mode, m.id))]} · {FX_LABEL[fxFor(m.base, m.mode, parts, slotKey(m.base, m.mode, m.id))]}
                        {crtFor(slotKey(m.base, m.mode, m.id)).level !== 'off' && ` · CRT ${crtFor(slotKey(m.base, m.mode, m.id)).level}`}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${m.name}`}
                    title="delete (you can undo)"
                    onClick={() => {
                      const before = useMyThemes.getState().list
                      useMyThemes.getState().remove(m.id)
                      undoToast(`Deleted ${m.name}`, () => useMyThemes.getState().restore(before))
                    }}
                    className="grid size-8 shrink-0 place-items-center self-center rounded-lg text-[var(--t-muted)] outline-none hover:bg-[var(--t-hover)] hover:text-[var(--t-red)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              )
            })}
          </div>
        ) : (
          <p className={ui.hint}>None yet. Change anything on this page, then save the mix here.</p>
        )}
        <form
          className="mt-1 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const n = saveAs.trim()
            if (!n) return
            const m = useMyThemes.getState().save(n)
            setSaveAs('')
            toast(`Saved “${m.name}”`, { description: 'Colours, font, size, corners, frame, effect and CRT, as showing now. It’s showing now: changes you make go straight into it.' })
          }}
        >
          <input value={saveAs} onChange={(e) => setSaveAs(e.target.value)} placeholder={showingMine ? 'Name for a copy of it' : 'Name, e.g. late night'} aria-label="Name for your theme" className={cn(ui.input, 'h-10 w-64')} />
          <button type="submit" className={ui.primary} disabled={!saveAs.trim()}>
            Save as my theme
          </button>
          {changed && (
            <button
              type="button"
              className={ui.btn}
              onClick={() => {
                // Everything of this theme: colours, font, size, corners, frame, effect and its CRT.
                const t = useTermTheme.getState()
                const before = { name: t.name, mode: t.mode, mine: t.mine, custom: t.custom, parts: t.parts }
                const slot = currentSlot(t)
                const crtBefore = crtFor(slot)
                const hadCrt = hasCrt(slot)
                t.reset()
                useCrt.getState().clear(slot)
                undoToast(`${THEMES[name].label} is back to how it came`, () => {
                  useTermTheme.getState().restore(before)
                  if (hadCrt) useCrt.getState().copyTo(slot, crtBefore)
                })
              }}
            >
              <RotateCcw className="size-4" /> Reset {THEMES[name].label}
            </button>
          )}
        </form>
        {showingMine && <p className={ui.hint}>Showing your theme “{showingMine.name}”: changes on this page go straight into it. Pick a built-in theme to go back to that one, untouched.</p>}
      </div>

      <div className="flex flex-col gap-2">
        <span className={ui.label}>Mode</span>
        <div className="flex items-center gap-3">
          <Seg label="Colour mode" value={mode} onChange={setMode} options={[{ v: 'dark', label: 'Dark' }, { v: 'light', label: 'Light' }]} />
          {!THEMES[name].light && <span className="text-[12px] text-[var(--t-dim)]">{THEMES[name].label} stays dark: the glow is the point</span>}
        </div>
      </div>
    </div>
  )
}

/** The frame round the screen and the effect on it: any theme can take any of them. */
function FrameSection() {
  const name = useTermTheme((s) => s.name)
  const mode = useTermTheme((s) => s.mode)
  const parts = useTermTheme((s) => s.parts)
  const setPart = useTermTheme((s) => s.setPart)
  const slot = useCurrentSlot()
  const frame = frameFor(name, mode, parts, slot)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className={ui.label}>Window frame</span>
        <Seg label="Window frame" value={frame} onChange={(f) => setPart({ frame: f })} options={(['none', 'vscode', 'macos'] as const).map((v) => ({ v, label: v === 'none' ? 'None' : v === 'vscode' ? 'VS Code' : 'macOS' }))} />
        <span className="text-[12.5px] text-[var(--t-muted)]">
          {frame === 'vscode' ? 'An editor’s panel strip along the top, with the views as its tabs.' : frame === 'macos' ? 'A frosted Terminal.app window on a soft background.' : 'Just the terminal, edge to edge.'} {THEMES[name].label} comes with {FRAME_LABEL[THEMES[name].frame]}.
        </span>
      </div>
      <Corners />
      <AmbientSetting />
    </div>
  )
}

/**
 * Everything about the screen in one place (user 2026-11-21: "Vapor CRT" and "CRT screen" were apart and
 * confusing): the theme's screen effect, vapor's own options (the curved screen in a bezel) right under it, then
 * the extra CRT layer that goes on top of any effect.
 */
function ScreenSection() {
  const name = useTermTheme((s) => s.name)
  const mode = useTermTheme((s) => s.mode)
  const parts = useTermTheme((s) => s.parts)
  const setPart = useTermTheme((s) => s.setPart)
  const slot = useCurrentSlot()
  const fx = fxFor(name, mode, parts, slot)
  const bezel = bezelFor(parts, slot)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className={ui.label}>Screen effect</span>
        <Seg label="Screen effect" value={fx} onChange={(f) => setPart({ fx: f })} options={(['none', 'phosphor', 'vapor'] as const).map((v) => ({ v, label: v === 'none' ? 'None' : v === 'phosphor' ? 'Phosphor glow' : 'Vapor CRT' }))} />
        <span className="text-[12.5px] text-[var(--t-muted)]">
          {fx === 'phosphor' ? 'Text glows in its own colour, with scanlines and dark edges.' : fx === 'vapor' ? 'A late-90s monitor: colour fringing, fine lines, a slow rolling band and a faint flicker.' : 'No effect on the screen.'} {THEMES[name].label} comes with {FX_LABEL[THEMES[name].fx ?? 'none']}.
        </span>
        {fx === 'vapor' && (
          <Switch on={bezel} onFlip={() => setPart({ bezel: !bezel })} label="Curved screen in a bezel" hint="The rounded glass inside a monitor’s frame. Off: the same CRT look, edge to edge." className="mt-1 self-start border-l-2 pl-3" />
        )}
      </div>
      <CrtSetting />
    </div>
  )
}

/** Light, Dark, or Dark flat (experimental) menus. */
function MenuStyleSetting() {
  const style = useMenuStyle((s) => s.style)
  const set = useMenuStyle((s) => s.set)
  return (
    <div className="flex flex-col gap-2">
      <Seg label="Menu style" value={style} onChange={set} options={[{ v: 'light', label: 'Light' }, { v: 'soft', label: 'Dark' }, { v: 'flat', label: 'Dark flat (experimental)' }]} />
      <p className={ui.hint}>
        {style === 'light'
          ? 'Light sheets over the dashboard, whatever its theme: white sections on a grey window, near-black text, clear borders, and what’s picked in pale blue.'
          : style === 'flat'
            ? 'Dark, with fewer boxes: each section is one soft panel, and inside it lists and rows are flat, split by thin lines, with bold headings. Brighter text, picked things filled.'
            : 'Dark windows in soft greys, matching a dark dashboard.'}
      </p>
    </div>
  )
}

/** Appearance's sections, in order. */
const APPEARANCE_TABS = [
  { id: 'menus', label: 'Menus', icon: PanelsTopLeft, title: 'Menus & windows', help: 'How every menu and window looks: this one, card and view windows, pop-ups, the command palette and the edit toolbar.' },
  { id: 'theme', label: 'Theme', icon: Palette, title: 'Theme', help: 'Pick a starting point or one of your own, dark or light. The other tabs change this theme, and you can save the mix as your own.' },
  { id: 'effects', label: 'Frame', icon: MonitorSmartphone, title: 'Frame', help: 'The window round the terminal, how round the corners are, and the accent that follows your lights.' },
  { id: 'screen', label: 'Screen', icon: Tv, title: 'Screen', help: 'An old-monitor look: the theme’s screen effect, then an extra CRT layer that goes on top of any effect.' },
  { id: 'colours', label: 'Colours', icon: Paintbrush, title: 'Colours', help: 'Any colour on screen, or a ready-made colour scheme.' },
  { id: 'text', label: 'Font & size', icon: Type, title: 'Font & size', help: 'The typeface and how big the text is (also Ctrl + and Ctrl −).' },
  { id: 'prompt', label: 'Command line', icon: ChevronRight, title: 'Command line', help: 'What shows before where you type, its style, and how the Tab key completes.' },
] as const
/**
 * Appearance (user 2026-11-21: tried tabs, then "sticky tabs is the way forward, leave it as that"): the live
 * preview, then every section on one page under a sticky jump bar (JumpPage). Asking for one of the old pages
 * (settings colours, text, prompt) opens at that section.
 */
function AppearanceTab({ focus }: { focus: string }) {
  const body: Record<(typeof APPEARANCE_TABS)[number]['id'], ReactNode> = {
    menus: <MenuStyleSetting />,
    theme: <ThemePicker />,
    effects: <FrameSection />,
    screen: <ScreenSection />,
    colours: <ColoursTab />,
    text: <TextTab />,
    prompt: <PromptTab />,
  }
  return <JumpPage page="appearance" focus={focus === 'theme' ? undefined : focus} top={<Preview />} sections={APPEARANCE_TABS.map((t) => ({ ...t, body: body[t.id] }))} />
}

/** CRT screen (crt.ts): an old-monitor look over the whole dashboard, with any theme. */
function CrtSetting() {
  const { level, parts, setLevel, flip } = useCrt()
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 border-t border-[var(--t-border)] pt-4">
        <span className={ui.label}>Extra CRT layer</span>
        <Seg label="Extra CRT layer" value={level} onChange={setLevel} options={(['off', 'subtle', 'strong'] as const).map((v) => ({ v, label: v }))} />
        <span className="text-[12.5px] text-[var(--t-muted)]">Goes on top of any screen effect above (or none): glow, scanlines, curved glass and flicker, each on or off. Settings windows and pop-ups stay plain so they’re easy to read.</span>
      </div>
      {level !== 'off' && (
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          {CRT_PARTS.map((x) => (
            <Switch key={x.k} on={parts[x.k]} onFlip={() => flip(x.k)} label={x.label} hint={x.about} />
          ))}
        </div>
      )}
      {level !== 'off' && parts.lines && <ScanlineControls />}
    </div>
  )
}

/** Scanlines, dialled up or down (user 2026-11-20): strength, spacing, thickness, a rolling beam, and quick presets. */
function ScanlineControls() {
  const lines = useCrt((s) => s.lines)
  const setLines = useCrt((s) => s.setLines)
  const PRESETS = [
    { label: 'Fine', v: { strength: 25, gap: 3, thick: 1 } },
    { label: 'Arcade', v: { strength: 55, gap: 4, thick: 2 } },
    { label: 'Heavy', v: { strength: 80, gap: 5, thick: 3 } },
  ]
  const row = 'flex flex-wrap items-center gap-x-4 gap-y-1'
  const lbl = 'w-28 text-[13.5px] text-[var(--t-text)]'
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-[var(--t-radius)] border border-[var(--t-border-strong)] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={ui.label}>Scanlines</span>
        <span className="flex-1" />
        {PRESETS.map((x) => {
          const on = x.v.strength === lines.strength && x.v.gap === lines.gap && x.v.thick === lines.thick
          return (
            <button key={x.label} type="button" aria-pressed={on} onClick={() => setLines(x.v)} className={cn(ui.btn, 'h-8 px-3', on && 'border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_18%,transparent)]')}>
              {x.label}
            </button>
          )
        })}
      </div>
      <div className={row}>
        <span className={lbl}>Strength</span>
        <TextSlider label="Scanline strength" value={lines.strength} {...LINE_RANGES.strength} format={(v) => `${v}%`} onChange={(v) => setLines({ strength: v })} width={20} />
      </div>
      <div className={row}>
        <span className={lbl}>Spacing</span>
        <TextSlider label="Scanline spacing" value={lines.gap} {...LINE_RANGES.gap} format={(v) => `every ${v}px`} onChange={(v) => setLines({ gap: v })} width={20} />
      </div>
      <div className={row}>
        <span className={lbl}>Thickness</span>
        <TextSlider label="Scanline thickness" value={lines.thick} {...LINE_RANGES.thick} format={(v) => `${v}px`} onChange={(v) => setLines({ thick: v })} width={20} />
      </div>
      <Switch on={lines.roll} onFlip={() => setLines({ roll: !lines.roll })} label="Rolling beam" hint="A soft bright band sweeping down the screen, like an old monitor refreshing. Off when your system asks for less motion." className="self-start" />
    </div>
  )
}

/** Ambient accent: how much the accents take on the lights' colour (off, subtle, medium, strong). */
function AmbientSetting() {
  const level = useAmbient((s) => s.level)
  const set = useAmbient((s) => s.set)
  const entities = useHa((s) => s.entities)
  const now = ambientColour(entities) // computed outside the selector: a new object each call would re-render forever
  return (
    <div className="flex flex-col gap-2">
      <div className={SECTION}>Ambient accent</div>
      <div className="flex flex-wrap items-center gap-3">
        <Seg label="Ambient accent" value={level} onChange={set} options={(['off', 'subtle', 'medium', 'strong'] as const).map((v) => ({ v, label: v }))} />
        <span className="flex items-center gap-2 text-[12px] text-[var(--t-dim)]">
          <span className="size-3.5 rounded-full border border-[var(--t-border-strong)]" style={{ background: now?.css ?? 'transparent' }} />
          {now ? `following ${now.sources.length} light${now.sources.length === 1 ? '' : 's'}: ${now.sources.map((p) => p.split('/').pop()).join(', ')}` : 'all lights off: the theme accent shows'}
        </span>
      </div>
      <p className={ui.hint}>The prompt, headings, status segment, selection and focus borders slowly take on the colour your lights are showing.</p>
    </div>
  )
}

const RADII = [
  { v: 'theme', label: 'theme' },
  { v: '0px', label: 'square' },
  { v: '4px', label: 'subtle' },
  { v: '8px', label: 'soft' },
  { v: '14px', label: 'round' },
  { v: '22px', label: 'pill' },
]

/** Corner rounding for panes, blocks, inputs and popups (saved for this theme and mode, like colours). */
function Corners() {
  const slot = useCurrentSlot()
  const name = useTermTheme((s) => s.name)
  const mode = useTermTheme((s) => s.mode)
  const custom = useTermTheme((s) => s.custom)
  const setVar = useTermTheme((s) => s.setVar)
  const own = custom[slot]?.radius
  return (
    <div className="flex flex-col gap-2">
      <div className={SECTION}>Corners</div>
      <div className="flex flex-wrap items-center gap-3">
        <Seg label="Corner rounding" value={own ?? 'theme'} onChange={(v) => setVar('radius', v === 'theme' ? null : v)} options={RADII.map((r) => ({ v: r.v, label: r.label }))} />
        <span className="text-[12px] text-[var(--t-dim)]">theme default {baseVars(name, mode).radius}</span>
      </div>
    </div>
  )
}

/** Alerts: rules for any entity, each with Line / Sound / Popup. */
function AlertsTab() {
  return <AlertsSettings />
}

/** Aliases: see, edit, add and delete them here (same as `alias` / `unalias`). */
function AliasesTab() {
  const aliases = useAliases((s) => s.aliases)
  const set = useAliases((s) => s.set)
  const remove = useAliases((s) => s.remove)
  const [name, setName] = useState('')
  const [line, setLine] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const check = (n: string, l: string) => {
    if (!ALIAS_NAME.test(n)) return 'names: letters, digits, - and _'
    if (n === 'alias' || n === 'unalias') return `${n} can't be an alias`
    if (!l.trim()) return 'give it a command or a chain'
    try {
      expand(l, { ...aliases, [n]: l })
    } catch (e) {
      return (e as Error).message
    }
    return null
  }
  return (
    <div className="flex flex-col gap-5">
      <div className={cn(ui.panel, 'px-5 py-4 text-[13.5px] text-[var(--t-muted)]')}>
        Type the short name in the terminal and it runs the command (or several). Join steps with <code className="font-[family-name:var(--t-font)] text-[var(--t-text)]">;</code> to always run the next one, <code className="font-[family-name:var(--t-font)] text-[var(--t-text)]">&amp;&amp;</code> to run it only if the last worked, or <code className="font-[family-name:var(--t-font)] text-[var(--t-text)]">||</code> only if it failed. Also: <code className="font-[family-name:var(--t-font)] text-[var(--t-text)]">alias</code> and <code className="font-[family-name:var(--t-font)] text-[var(--t-text)]">unalias</code> in the terminal.
      </div>
      <div className="flex flex-col gap-2">
        <div className={SECTION}>Your shortcuts</div>
        {!Object.keys(aliases).length && <p className={ui.help}>None yet. Make one below.</p>}
        {Object.entries(aliases)
          .sort()
          .map(([n, l]) => (
            <div key={n} className={ui.row}>
              <span className="w-32 shrink-0 truncate font-[family-name:var(--t-font)] text-[var(--t-cyan)]">{n}</span>
              <input
                key={l}
                defaultValue={l}
                spellCheck={false}
                onBlur={(e) => {
                  const v = e.target.value.trim()
                  if (v && v !== l && !check(n, v)) set(n, v)
                }}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                aria-label={`What ${n} runs`}
                className={cn(ui.input, 'min-w-0 flex-1 font-[family-name:var(--t-font)]')}
              />
              <button type="button" onClick={() => remove(n)} aria-label={`Delete shortcut ${n}`} title="delete" className={cn(ui.icon, 'hover:text-[var(--t-red)]')}>
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
      </div>
      <form
        className={cn(ui.panel, 'flex flex-col gap-4 p-5')}
        onSubmit={(e) => {
          e.preventDefault()
          const n = name.trim().toLowerCase()
          const problem = check(n, line)
          setErr(problem)
          if (problem) return
          set(n, line.trim())
          setName('')
          setLine('')
        }}
      >
        <div className={SECTION}>New shortcut</div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5">
            <span className={ui.hint}>Short name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="movie" spellCheck={false} className={cn(ui.input, 'w-36 font-[family-name:var(--t-font)]')} />
          </label>
          <label className="flex min-w-60 flex-1 flex-col gap-1.5">
            <span className={ui.hint}>What it runs</span>
            <input value={line} onChange={(e) => setLine(e.target.value)} placeholder="off ceiling; dim tv-top 20" spellCheck={false} className={cn(ui.input, 'font-[family-name:var(--t-font)]')} />
          </label>
          <button type="submit" className={ui.primary}>
            <Plus className="size-4" /> Add shortcut
          </button>
        </div>
        {err && <p className="text-[13.5px] text-[var(--t-red)]">{err}</p>}
      </form>
    </div>
  )
}

/** Every dashboard in this app: click to switch. */
function DashboardsTab() {
  const hide = useTermSettings((s) => s.hide)
  return (
    <div className="flex flex-col gap-2">
      <div className={SECTION}>Switch dashboard</div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <a href="#" onClick={hide} className={cn(ui.panel, 'px-5 py-4 outline-none hover:border-[var(--t-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]')}>
          <span className="block text-[var(--t-text)]">All dashboards</span>
          <span className="block text-[12px] text-[var(--t-muted)]">the launcher</span>
        </a>
        {DASHBOARDS.map((d) => (
          <a
            key={d.id}
            href={d.hash}
            onClick={hide}
            aria-current={d.id === 'terminal' ? 'page' : undefined}
            className={cn(ui.panel, 'px-5 py-4 outline-none hover:border-[var(--t-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', d.id === 'terminal' && 'border-[var(--t-cyan)] bg-[var(--t-sel)]')}
          >
            <span className="block text-[var(--t-text)]">{d.name}</span>
            <span className="block truncate text-[12px] text-[var(--t-muted)]">{d.tagline}</span>
          </a>
        ))}
      </div>
    </div>
  )
}

/**
 * Which colours the text uses (user 2026-11-21: "it should just basically be the theme's colours and Other"):
 * the theme's own, or Other: another theme's colourway (built-in or yours) or a named scheme. Every choice changes
 * only text, syntax and status colours; backgrounds, borders and the window stay the edited theme's, so nothing else
 * about its look moves. Surfaces can still be tuned one by one below.
 */
function ColourChoice() {
  const t = useTermTheme()
  const mine = useMyThemes((s) => s.list)
  const slot = currentSlot(t)
  const own = t.custom[slot] ?? {}
  const shown = shownMode(t.name, t.mode)
  const changed = TEXT_TOKENS.some((k) => own[k] !== undefined)
  const [other, setOther] = useState(changed)
  const pick = (v: Partial<Vars>) => {
    const c: Partial<Vars> = {}
    for (const k of TEXT_TOKENS) c[k] = v[k]
    t.setVars(c)
  }
  const matches = (v: Partial<Vars>) => changed && TEXT_TOKENS.every((k) => own[k] === v[k])
  const fromThemes = [
    ...THEME_NAMES.filter((n) => !(n === t.name && !t.mine)).map((n) => ({ id: n, label: THEMES[n].label, v: varsFor(n, t.mode, t.custom) as Partial<Vars> })),
    ...mine.filter((m) => m.id !== t.mine).map((m) => ({ id: m.id, label: m.name, v: varsFor(m.base, t.mode, t.custom, slotKey(m.base, t.mode, m.id)) as Partial<Vars> })),
  ]
  const schemes = SCHEMES.filter((s) => s.dark === (shown === 'dark')).map((s) => ({ id: s.name, label: s.name, v: s.c as Partial<Vars> }))
  const ownLabel = t.mine ? (mine.find((m) => m.id === t.mine)?.name ?? 'this theme') : THEMES[t.name].label
  const chip = (x: { id: string; label: string; v: Partial<Vars> }) => (
    <button key={x.id} type="button" onClick={() => pick(x.v)} aria-pressed={matches(x.v)} className={cn(btn, 'flex items-center gap-1.5', matches(x.v) && 'border-[var(--t-cyan)] text-[var(--t-text)]')}>
      <span className="flex gap-0.5" aria-hidden>
        {[x.v.violet, x.v.cyan, x.v.green, x.v.amber, x.v.red].map((c, i) => (
          <span key={i} className="size-2 rounded-full" style={{ background: c }} />
        ))}
      </span>
      {x.label}
    </button>
  )
  return (
    <div className="flex flex-col gap-2.5">
      <div className={SECTION}>Text colours</div>
      <div role="radiogroup" aria-label="Text colours" className={cn('self-start', ui.segGroup)}>
        <button type="button" role="radio" aria-checked={!other} onClick={() => { t.reset(TEXT_TOKENS); setOther(false) }} className={ui.seg(!other)}>
          {ownLabel}’s own
        </button>
        <button type="button" role="radio" aria-checked={other} onClick={() => setOther(true)} className={ui.seg(other)}>
          Other
        </button>
      </div>
      {other && (
        <div className="flex flex-col gap-2 rounded-lg border border-[var(--t-border)] p-3">
          <div className="text-[12px] text-[var(--t-muted)]">From another theme</div>
          <div className="flex flex-wrap gap-1.5">{fromThemes.map(chip)}</div>
          <div className="mt-1 text-[12px] text-[var(--t-muted)]">Schemes</div>
          <div className="flex flex-wrap gap-1.5">{schemes.map(chip)}</div>
        </div>
      )}
      <p className={ui.hint}>
        Changes text, syntax and status colours only. Backgrounds, borders and the window stay {ownLabel}’s, so the frame and effects don’t change.
      </p>
    </div>
  )
}

function ColoursTab() {
  const slot = useCurrentSlot()
  const name = useTermTheme((s) => s.name)
  const mode = useTermTheme((s) => s.mode)
  const custom = useTermTheme((s) => s.custom)
  const setVar = useTermTheme((s) => s.setVar)
  const reset = useTermTheme((s) => s.reset)
  const shown = shownMode(name, mode)
  const base = baseVars(name, mode)
  const own = custom[slot] ?? {}
  const cur = varsFor(name, mode, custom, slot)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-2 text-[12px] text-[var(--t-muted)]">
        Editing <span className="text-[var(--t-text)]">{THEMES[name].label}</span> · {shown}. Changes are saved for this theme and mode only.
        <span className="flex-1" />
        <button type="button" className={btn} onClick={() => reset()} disabled={!Object.keys(own).length}>
          <RotateCcw className="mr-1 inline size-3" /> Reset all
        </button>
      </div>

      <ColourChoice />

      <Preview />

      {TOKEN_GROUPS.map((g) => (
        <div key={g.title} className="flex flex-col gap-1">
          <div className={SECTION}>{g.title}</div>
          {g.tokens.map((t) => {
            const changed = own[t.key] !== undefined
            const value = cur[t.key]
            return (
              <div key={t.key} className="flex items-center gap-3 rounded-[var(--t-radius)] px-1 py-1 hover:bg-[var(--t-hover)]">
                <label className="relative size-6 shrink-0 cursor-pointer overflow-hidden rounded-[4px] border border-[var(--t-border-strong)]" style={{ background: value }} title="pick a colour">
                  <input type="color" value={toHex(value)} onChange={(e) => setVar(t.key, e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label={`${t.label} colour`} />
                </label>
                <span className="min-w-0 flex-1">
                  <span className="text-[var(--t-text)]" style={{ color: TEXT_TOKENS.includes(t.key) ? value : undefined }}>
                    {t.label}
                  </span>
                  <span className="ml-2 text-[12px] text-[var(--t-dim)]">{t.hint}</span>
                </span>
                <HexField key={value} value={value} onCommit={(v) => setVar(t.key, v)} />
                <button
                  type="button"
                  onClick={() => setVar(t.key, null)}
                  disabled={!changed}
                  title={changed ? `reset to ${base[t.key]}` : 'theme default'}
                  aria-label={`Reset ${t.label}`}
                  className="text-[var(--t-dim)] outline-none hover:text-[var(--t-text)] focus-visible:text-[var(--t-text)] disabled:opacity-0"
                >
                  <RotateCcw className="size-3.5" />
                </button>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** Typed hex value; commits on Enter or blur when it parses. */
function HexField({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState(value)
  const commit = () => {
    const v = draft.trim()
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) onCommit(v.toLowerCase())
    else setDraft(value)
  }
  return (
    <input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
      spellCheck={false}
      className="w-[96px] rounded-[var(--t-radius)] border border-[var(--t-border)] bg-[var(--t-raised)] px-2 py-0.5 text-[12px] text-[var(--t-text2)] outline-none focus:border-[var(--t-cyan)]"
    />
  )
}

function TextTab() {
  const slot = useCurrentSlot()
  const name = useTermTheme((s) => s.name)
  const mode = useTermTheme((s) => s.mode)
  const custom = useTermTheme((s) => s.custom)
  const setVar = useTermTheme((s) => s.setVar)
  const own = custom[slot] ?? {}
  const base = baseVars(name, mode)
  const size = parseFloat(own.size ?? base.size)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className={SECTION}>Font</div>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {FONTS.map((f) => {
            const active = (own.font ?? null) === f.value
            return (
              <button
                key={f.label}
                type="button"
                onClick={() => setVar('font', f.value)}
                aria-pressed={active}
                className={cn('rounded-[var(--t-radius)] border px-3 py-2 text-left outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]', active ? 'border-[var(--t-cyan)] bg-[var(--t-sel)]' : 'border-[var(--t-border)] hover:border-[var(--t-border-hover)]')}
              >
                <span className="block text-[var(--t-text)]" style={{ fontFamily: f.value ?? base.font }}>
                  {f.label}
                </span>
                <span className="block text-[12px] text-[var(--t-muted)]" style={{ fontFamily: f.value ?? base.font }}>
                  ❯ dim ceiling 40 · 0O 1lI {'{}'} =&gt;
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className={SECTION}>Size</div>
        <div className="flex flex-wrap items-center gap-3">
          <Seg label="Font size" value={size} onChange={(v) => setVar('size', v === parseFloat(base.size) ? null : `${v}px`)} options={SIZES.map((v) => ({ v, label: String(v) }))} />
          <span className="text-[12px] text-[var(--t-dim)]">theme default {base.size} · Ctrl+= / Ctrl+- in the session</span>
        </div>
      </div>
      <Preview />
    </div>
  )
}

/** Starship-style prompt: which segments show before the symbol, the style and the symbol itself. */
/** A made-up prompt drawn in one style, so each style choice shows what it looks like. */
function StyleSample({ style }: { style: 'plain' | 'powerline' | 'minimal' }) {
  const segs = [
    { t: '~/living', tone: '' },
    { t: '16:42', tone: 'text-[var(--t-muted)]' },
    { t: '◐ 2 on', tone: 'text-[var(--t-amber)]' },
    { t: '17° cloudy', tone: 'text-[var(--t-cyan)]' },
  ]
  if (style === 'powerline') {
    return (
      // One line, clipped at the card's edge (the blocks used to wrap inside a narrow card, user 2026-11-20).
      <span className="flex min-w-0 items-stretch overflow-hidden font-[family-name:var(--t-font)] text-[12.5px] whitespace-nowrap">
        {segs.map((x, i) => (
          <span key={x.t} className={cn(i === 0 ? 'bg-[var(--t-seg)] text-[var(--t-seg-text)]' : cn('bg-[var(--t-border-strong)]', x.tone), 'shrink-0 py-0.5 pr-3 pl-2', i > 0 && '-ml-1.5 pl-3')} style={{ clipPath: i === 0 ? 'polygon(0 0, calc(100% - 7px) 0, 100% 50%, calc(100% - 7px) 100%, 0 100%)' : 'polygon(0 0, calc(100% - 7px) 0, 100% 50%, calc(100% - 7px) 100%, 0 100%, 7px 50%)' }}>
            {x.t}
          </span>
        ))}
      </span>
    )
  }
  return (
    <span className="flex min-w-0 items-center gap-2 overflow-hidden font-[family-name:var(--t-font)] text-[12.5px] whitespace-nowrap">
      {segs.map((x, i) => (
        <span key={x.t} className="flex shrink-0 items-center gap-2">
          {i > 0 && style === 'plain' && <span className="text-[var(--t-dim)]">·</span>}
          <span className={i === 0 ? 'text-[var(--t-violet)]' : style === 'minimal' ? 'text-[var(--t-dim)]' : x.tone}>{x.t}</span>
        </span>
      ))}
    </span>
  )
}

const STYLES = [
  { v: 'plain', label: 'Plain', about: 'Each part in its own colour, with dots between.' },
  { v: 'powerline', label: 'Powerline', about: 'Coloured blocks joined by arrows.' },
  { v: 'minimal', label: 'Minimal', about: 'Only the folder in colour; the rest stays quiet.' },
] as const

function PromptTab() {
  const p = usePromptPrefs()
  const ents = p.segments.filter((s) => s.startsWith('entity:'))
  const toggle = (id: (typeof PROMPT_SEGMENTS)[number]['id']) =>
    p.update({ segments: p.segments.includes(id) ? p.segments.filter((s) => s !== id) : [...PROMPT_SEGMENTS.map((s) => s.id).filter((s) => s === id || p.segments.includes(s)), ...ents] })
  // Parts that actually show (the connection part only appears when disconnected).
  const visible = p.segments.filter((x) => x !== 'link').length
  return (
    <div className="flex flex-col gap-12">
      {/* The preview stays in view while you scroll and change things below. */}
      <div className="t-under-jump sticky z-10 -mx-2 -mt-2 bg-[var(--t-pane)] px-2 pt-4 pb-4 shadow-[0_10px_16px_-12px_rgba(0,0,0,0.6)]">
        <div className={cn(SECTION, 'mb-2')}>Your command line</div>
        <div className="t-raw rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border-strong)] bg-[var(--t-surface)] px-4 py-3.5 font-[family-name:var(--t-font)] text-[14px]">
          {p.twoLine && (
            <div className="mb-1">
              <PromptBar cwd="living" />
            </div>
          )}
          <div className="flex items-center gap-2">
            {!p.twoLine && <PromptBar cwd="living" />}
            <span className="text-[var(--t-green)]">{p.symbol}</span>
            <span className="text-[var(--t-text)]">dim ceiling 40</span>
            <span className="h-4 w-[1ch] animate-pulse bg-[var(--t-cyan)]" />
          </div>
        </div>
        {visible === 0 && <p className={cn('mt-2', ui.hint)}>Only the folder shows right now. Switch on a few parts under “What it shows” to see the styles properly.</p>}
      </div>

      <div className="flex flex-col gap-4">
        <div>
          <div className={SECTION}>Style</div>
          <p className={cn(ui.help, 'mt-0.5')}>How the parts before the symbol are drawn.</p>
        </div>
        <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-3" role="radiogroup" aria-label="Prompt style">
          {STYLES.map((o) => (
            <button key={o.v} type="button" role="radio" aria-checked={p.style === o.v} onClick={() => p.update({ style: o.v })} className={cn(ui.panel, 'flex flex-col items-start gap-3 p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', p.style === o.v ? 'border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_10%,var(--t-surface))]' : 'hover:border-[var(--t-border-strong)]')}>
              <span className="t-raw flex min-h-7 w-full items-center overflow-hidden rounded-[var(--t-radius)] bg-[var(--t-bg)] px-2.5 py-2">
                <StyleSample style={o.v} />
              </span>
              <span>
                <span className="block text-[14.5px] font-medium text-[var(--t-text)]">{o.label}</span>
                <span className="block text-[13px] text-[var(--t-muted)]">{o.about}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-10 gap-y-5 pt-2">
          <div className="flex flex-col gap-2">
            <span className="text-[13.5px] text-[var(--t-muted)]">Lines</span>
            <Seg label="Lines" value={p.twoLine ? 'two' : 'one'} onChange={(v) => p.update({ twoLine: v === 'two' })} options={[{ v: 'one', label: 'one line' }, { v: 'two', label: 'parts above, typing below' }]} />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[13.5px] text-[var(--t-muted)]">Symbol before what you type</span>
            <Seg label="Prompt symbol" value={p.symbol} onChange={(symbol) => p.update({ symbol })} options={PROMPT_SYMBOLS.map((x) => ({ v: x, label: x }))} />
          </div>
          <div className="flex max-w-xl flex-col gap-2">
            <span className="text-[13.5px] text-[var(--t-muted)]">Tab key</span>
            <Seg label="Tab key" value={p.tab} onChange={(tab) => p.update({ tab })} options={[{ v: 'shell', label: 'Shell (zsh)' }, { v: 'editor', label: 'Editor (VS Code)' }]} />
            <span className="text-[13px] leading-snug text-[var(--t-muted)]">
              {p.tab === 'shell'
                ? 'Like a shell: suggestions show with nothing picked. Tab fills in what they all share, or picks the first; press Tab again to step down the list (Shift+Tab goes back), then Enter takes it.'
                : 'Like a code editor: the first suggestion is always picked; Tab or Enter takes it, and the arrow keys move through the list. With no list showing, Enter runs the line.'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div>
          <div className={SECTION}>What it shows</div>
          <p className={cn(ui.help, 'mt-0.5')}>The folder always comes first; the rest follow in this order.</p>
        </div>
        <div className={cn(ui.panel, 'flex flex-col gap-1 p-2')}>
          {PROMPT_SEGMENTS.map((x) => {
            const on = p.segments.includes(x.id)
            return (
              <button
                key={x.id}
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => toggle(x.id)}
                className="flex items-center gap-4 rounded-[var(--t-radius)] px-3 py-3 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]"
              >
                <Knob on={on} />
                <span className="min-w-0">
                  <span className="block text-[var(--t-text)]">{x.label}</span>
                  <span className="block text-[13px] text-[var(--t-muted)]">{x.hint}</span>
                </span>
              </button>
            )
          })}
        </div>
        <PromptEntities />
      </div>
      <p className={ui.hint}>Which of your entities the weather, door, temperature and the rest use: Settings → Your home.</p>
      <div>
        <button type="button" className={btn} onClick={p.reset}>
          <RotateCcw className="size-4" /> Reset the command line
        </button>
      </div>
    </div>
  )
}


/** Arrange the top pane: the same editor as the pane's edit button. */
/**
 * Settings → Entities cards: pick or make a card (chips), then the same editor a card's window uses (user
 * 2026-11-21: "these two menus should be the same… the popup one is better"), with its sections folded to start.
 */
function TopTab() {
  const active = useTopLayout((s) => s.active)
  return (
    <div className="t-jump flex flex-col gap-4">
      <DockPicker />
      <DockContents key={active} dockId={active} startFolded />
    </div>
  )
}

function LayoutTab() {
  const keys = (
    <div className={cn(ui.panel, 'grid grid-cols-[max-content_1fr] items-center gap-x-8 gap-y-3 px-5 py-4')}>
      {(
        [
          [['Ctrl', ','], 'Open settings'],
          [['Ctrl', 'Shift', 'P'], 'Command palette: every action by name (also F1)'],
          [['Ctrl', 'P'], 'Go to a view or any entity'],
          [['Alt', '1…9'], 'Jump to view 1 to 9'],
          [['Ctrl', 'Shift', 'M'], 'Problems panel'],
          [['/'], 'Jump to the prompt'],
          [['Ctrl', 'K'], 'Search everything'],
          [['Tab'], 'Complete what you’re typing'],
          [['↑', '↓'], 'Previous and next commands'],
          [['Ctrl', 'R'], 'Search your command history'],
          [['Ctrl', '='], 'Bigger text (Ctrl − smaller)'],
        ] as [string[], string][]
      ).map(([ks, what]) => (
        <div key={what} className="contents">
          <span className="flex items-center gap-1">
            {ks.map((k) => (
              <kbd key={k} className="min-w-7 rounded-[5px] border border-b-2 border-[var(--t-border-strong)] bg-[var(--t-raised)] px-1.5 py-0.5 text-center font-[family-name:var(--t-font)] text-[12.5px] text-[var(--t-text)]">
                {k}
              </kbd>
            ))}
          </span>
          <span className="text-[var(--t-muted)]">{what}</span>
        </div>
      ))}
    </div>
  )
  // One page with a sticky jump bar (user 2026-11-21: like Appearance).
  return (
    <JumpPage
      page="views"
      sections={[
        { id: 'how', label: 'How views work', icon: LayoutGrid, title: 'How views work', help: 'Build views right on the page: press the pencil, then Add, View settings, or + for a new view. Every view looks the same on any screen; for a portrait wall screen, make a view laid out for it. Drag the gaps between docks and cards to resize them; double-click a gap to reset.', body: <p className={ui.hint}>Everything about one view (its name, terminal, docks, lock, breadcrumbs and minimap) is in its own View settings, from the pencil.</p> },
        { id: 'prefs', label: 'View options', icon: SlidersHorizontal, title: 'For every view', help: 'How new problems show on the views bar, the start-up log, and going back to the default views.', body: <ViewPrefs /> },
        { id: 'keys', label: 'Keyboard', icon: Keyboard, title: 'Keyboard', help: 'Shortcuts that work anywhere in the terminal.', body: keys },
      ]}
    />
  )
}

// ---------------------------------------------------------------- popup

export function SettingsPopup() {
  const open = useTermSettings((s) => s.open)
  // The old Views page moved onto the page itself; anything asking for it lands on Views & keys.
  const raw = useTermSettings((s) => s.tab)
  const tab = raw === 'tabs' ? 'layout' : raw
  // Colours, Font & size and Command line are sections of the one Appearance page now.
  const navTab = tab === 'colours' || tab === 'text' || tab === 'prompt' ? 'theme' : tab
  const show = useTermSettings((s) => s.show)
  const hide = useTermSettings((s) => s.hide)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        hide()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      prev?.focus?.()
    }
  }, [open, hide])

  if (!open) return null
  return (
    <div className="t-settings-host fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]" onPointerDown={(e) => e.target === e.currentTarget && hide()}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Terminal settings"
        className="t-settings flex h-[min(1000px,96vh)] w-[min(1480px,100%)] flex-col overflow-hidden rounded-[calc(var(--t-radius)+4px)] border border-[var(--t-border-strong)] bg-[var(--t-pane)] font-sans text-[14.5px] text-[var(--t-text)] shadow-[0_24px_80px_rgba(0,0,0,0.45)] outline-none"
      >
        <header className="flex items-center gap-3 border-b border-[var(--t-border)] px-5 py-3.5">
          <Settings2 className="size-4.5 text-[var(--t-violet)]" strokeWidth={1.75} />
          <span className="text-[15px] font-semibold text-[var(--t-text)]">Settings</span>
          <span className={ui.hint}>saved in this browser</span>
          <span className="flex-1" />
          <button type="button" onClick={hide} aria-label="Close settings" className="text-[var(--t-dim)] outline-none hover:text-[var(--t-text)] focus-visible:text-[var(--t-text)]">
            <X className="size-4" />
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <nav className="flex shrink-0 gap-0.5 overflow-x-auto border-b border-[var(--t-border)] p-3 sm:w-64 sm:flex-col sm:overflow-y-auto sm:border-r sm:border-b-0 sm:px-4 sm:py-5" aria-label="Settings sections">
            {TABS.map((t, i) => (
              <div key={t.id} className="contents">
              {(i === 0 || TABS[i - 1].section !== t.section) && <div className="hidden px-3 pt-5 pb-1.5 text-[11px] font-semibold tracking-[0.08em] text-[var(--t-muted)] uppercase first:pt-0 sm:block">{t.section}</div>}
              <button
                key={t.id}
                type="button"
                onClick={() => show(t.id)}
                aria-current={navTab === t.id}
                className={cn(
                  'flex items-center gap-3 rounded-[var(--t-radius)] px-3 py-2.5 text-left text-[14.5px] whitespace-nowrap outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]',
                  navTab === t.id ? 'bg-[var(--t-sel)] font-medium text-[var(--t-text)]' : 'text-[var(--t-muted)] hover:bg-[var(--t-hover)] hover:text-[var(--t-text)]',
                )}
              >
                <t.icon className="size-4" strokeWidth={1.75} />
                {t.label}
              </button>
              </div>
            ))}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-10 sm:px-14">
           <div className="t-page @container mx-auto max-w-[1040px]">
            {(() => {
              const t = TABS.find((x) => x.id === navTab)
              return t ? (
                <div className="mb-10">
                  <h2 className="text-[24px] font-semibold tracking-[-0.01em] text-[var(--t-text)]">{t.label}</h2>
                  <p className="mt-2 max-w-[68ch] text-[15px] text-[var(--t-muted)]">{t.about}</p>
                </div>
              ) : null
            })()}
            {tab === 'home' && <YourHomeSettings />}
            {(tab === 'theme' || tab === 'colours' || tab === 'text' || tab === 'prompt') && <AppearanceTab key={tab} focus={tab} />}
            {tab === 'dock' && <TopTab />}
            {tab === 'statusbar' && <StatusBarSettings />}
            {tab === 'events' && <EventsSettings />}
            {tab === 'alerts' && <AlertsTab />}
            {tab === 'aliases' && <AliasesTab />}
            {tab === 'permissions' && <PermissionsSettings />}
            {tab === 'connection' && <ConnectionSettings />}
            {tab === 'backup' && <BackupSettings />}
            {tab === 'dashboards' && <DashboardsTab />}
            {tab === 'layout' && <LayoutTab />}
            {tab === 'wall' && <WallSettings />}
           </div>
          </div>
        </div>
      </div>
    </div>
  )
}

