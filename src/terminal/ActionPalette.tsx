// The command palette, like VS Code's (user 2026-11-20, IDE idea 1). Ctrl+Shift+P (or F1) opens it in actions mode
// (the ">" at the start): every action by name with its shortcut: go to a view, edit, add a card, open a settings
// page, change theme, run a command, switch an allowed device. Ctrl+P opens it without the ">": views and any Home
// Assistant entity (Enter opens its details). Typing or deleting the ">" switches between the two, as in VS Code.
// Actions run the same way as everywhere else (commands through the session, so approved services only).
import { useEffect, useMemo, useRef, useState } from 'react'
import { usePalette, useProblemsPanel } from './paletteStore'
import { useHa } from '@/ha/store'
import { isAllowed } from '@/ha/services'
import { cn } from '@/lib/utils'
import { formatValue } from './topLayout'
import { usePageCards } from './pageCards'
import { SETTINGS_PAGES } from './settingsPages'
import { useTabs } from './tabs'
import { useMoreInfo, toggleLine } from './tapAction'
import { THEMES, stepSize, toggleFullscreen, usePromptInsert, useTermSettings, useTermTheme, type ThemeName } from './theme'
import { useViewRunner } from './viewRunner'
import { useWall } from './wallStore'


type Item = { id: string; group: string; label: string; keys?: string; hint?: string; words?: string; run: () => void }

const RECENT_KEY = 'ha-terminal-palette-recent'
const recent = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
  } catch {
    return []
  }
}
const remember = (id: string) => {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...recent().filter((x) => x !== id)].slice(0, 6)))
  } catch {
    /* not remembered */
  }
}

const act = (line: string) => useViewRunner.getState().act?.(line)
const TOGGLES = ['light', 'switch', 'fan', 'input_boolean', 'scene', 'script']

/** Every action, built from what's on this screen and in this Home Assistant. */
function useActions(): Item[] {
  const tabs = useTabs((s) => s.tabs)
  const active = useTabs((s) => s.active)
  const editing = useTabs((s) => s.editing)
  const entities = useHa((s) => s.entities)
  const mode = useTermTheme((s) => s.mode)
  return useMemo(() => {
    const page = tabs.find((t) => t.id === active)
    const out: Item[] = []
    tabs.forEach((t, i) => out.push({ id: `view:${t.id}`, group: 'View', label: `Go to ${t.name}`, keys: i < 9 ? `Alt+${i + 1}` : undefined, run: () => useTabs.getState().setActive(t.id) }))
    if (page && !page.locked) {
      if (editing === page.id) out.push({ id: 'edit:done', group: 'Edit', label: 'Done editing', keys: 'Esc', run: () => useTabs.getState().setEditing(null) })
      else out.push({ id: 'edit:start', group: 'Edit', label: `Edit ${page.name}`, run: () => useTabs.getState().setEditing(page.id) })
      out.push({ id: 'edit:add', group: 'Edit', label: 'Add a card…', words: 'new dock', run: () => (useTabs.getState().setEditing(page.id), usePageCards.getState().show({ kind: 'add', tab: page.id })) })
      for (const side of ['left', 'right', 'top', 'bottom'] as const)
        out.push({ id: `edit:add-${side}`, group: 'Edit', label: `Add a card to the ${side} dock…`, run: () => (useTabs.getState().setEditing(page.id), usePageCards.getState().show({ kind: 'add', tab: page.id, side })) })
      out.push({ id: 'edit:view', group: 'Edit', label: 'View settings…', words: 'rename icon terminal lock', run: () => usePageCards.getState().show({ kind: 'view', tab: page.id }) })
    }
    out.push({ id: 'panel:problems', group: 'View', label: 'Problems panel', keys: 'Ctrl+Shift+M', words: 'health doctor warnings', run: () => useProblemsPanel.getState().toggle() })
    out.push({ id: 'term:history', group: 'Terminal', label: 'Search command history', keys: 'Ctrl+R', run: () => usePromptInsert.getState().startSearch() })
    out.push({ id: 'term:clear', group: 'Terminal', label: 'Clear the session', keys: 'Ctrl+L', run: () => act('clear') })
    for (const [cmd, what] of [
      ['status', 'What’s on, the door, the weather'],
      ['doctor', 'Health check'],
      ['doctor -q', 'Only problems'],
      ['top', 'Busiest entities, live'],
      ['power', 'Power use, live'],
      ['hafetch', 'About this Home Assistant'],
      ['feed', 'Recent alerts'],
      ['ents', 'Browse entities'],
      ['help', 'All commands'],
    ])
      out.push({ id: `run:${cmd}`, group: 'Run', label: cmd, hint: what, run: () => act(cmd) })
    out.push({ id: 'settings', group: 'Settings', label: 'Open settings', keys: 'Ctrl+,', run: () => useTermSettings.getState().show() })
    for (const p of SETTINGS_PAGES) out.push({ id: `settings:${p.id}`, group: 'Settings', label: p.label, words: p.about, run: () => useTermSettings.getState().show(p.id) })
    // Sections of the Appearance page, straight to them.
    for (const [id, label] of [['colours', 'Colours'], ['text', 'Font & size'], ['prompt', 'Command line']] as const)
      out.push({ id: `settings:${id}`, group: 'Settings', label: `Appearance › ${label}`, run: () => useTermSettings.getState().show(id) })
    for (const [n, th] of Object.entries(THEMES)) out.push({ id: `theme:${n}`, group: 'Theme', label: th.label, words: 'look style', run: () => useTermTheme.getState().set(n as ThemeName) })
    out.push({ id: 'theme:mode', group: 'Theme', label: mode === 'light' ? 'Dark mode' : 'Light mode', run: () => useTermTheme.getState().setMode(mode === 'light' ? 'dark' : 'light') })
    out.push({ id: 'text:bigger', group: 'Text', label: 'Bigger text', keys: 'Ctrl+=', run: () => stepSize(1) })
    out.push({ id: 'text:smaller', group: 'Text', label: 'Smaller text', keys: 'Ctrl+-', run: () => stepSize(-1) })
    out.push({ id: 'screen:full', group: 'Screen', label: 'Full screen', words: 'fullscreen fs', run: () => void toggleFullscreen() })
    out.push({ id: 'screen:kiosk', group: 'Screen', label: 'Kiosk mode', words: 'tablet wall', run: () => useWall.getState().setKiosk(true) })
    // Devices this browser may switch (Settings → Permissions), by name.
    for (const e of Object.values(entities)) {
      const d = e.entity_id.split('.')[0]
      if (!TOGGLES.includes(d) || !isAllowed(e.entity_id)) continue
      const name = String(e.attributes.friendly_name ?? e.entity_id)
      const press = d === 'scene' || d === 'script'
      out.push({ id: `dev:${e.entity_id}`, group: 'Device', label: `${press ? 'Run' : 'Toggle'} ${name}`, hint: press ? undefined : formatValue(e).text, words: e.entity_id, run: () => act(toggleLine(e.entity_id)) })
    }
    out.push({ id: 'help:palette', group: 'Help', label: 'Go to a view or entity (no “>”)', keys: 'Ctrl+P', run: () => usePalette.getState().show('') })
    return out
  }, [tabs, active, editing, entities, mode])
}

/** Views and entities, for the mode without ">". */
function useGoTo(): Item[] {
  const tabs = useTabs((s) => s.tabs)
  const entities = useHa((s) => s.entities)
  return useMemo(() => {
    const out: Item[] = tabs.map((t) => ({ id: `view:${t.id}`, group: 'View', label: t.name, hint: `${t.views.length} cards`, run: () => useTabs.getState().setActive(t.id) }))
    for (const e of Object.values(entities)) {
      const name = String(e.attributes.friendly_name ?? e.entity_id)
      out.push({ id: `ent:${e.entity_id}`, group: 'Entity', label: name, hint: formatValue(e).text, words: e.entity_id, run: () => useMoreInfo.getState().open(e.entity_id) })
    }
    return out
  }, [tabs, entities])
}

const DOMAIN_RANK: Record<string, number> = { light: 0, switch: 0, fan: 0, cover: 0, lock: 0, climate: 0, media_player: 0, camera: 0, binary_sensor: 1, sensor: 2, scene: 1, script: 1, input_boolean: 1, weather: 1, calendar: 2, button: 4, update: 4 }
/** Lower is better: the kind of entity, whether its name starts with what you typed, and status-like names last. */
function entityRank(id: string, name: string, q: string) {
  let r = DOMAIN_RANK[id.split('.')[0]] ?? 3
  if (name.toLowerCase().startsWith(q.toLowerCase())) r -= 0.5
  if (/(_status|_last_seen|_ping|_rssi|_signal|_firmware|_battery_level|_detected|_alarm)/.test(id)) r += 3
  return r
}

/** Every word you type must appear somewhere in the group, name, id or extra words. */
const matches = (it: Item, q: string) => {
  const hay = `${it.group} ${it.label} ${it.hint ?? ''} ${it.words ?? ''}`.toLowerCase()
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w))
}

export function ActionPalette() {
  const { open, text, n } = usePalette()
  return open ? <PaletteWindow key={n} initial={text} /> : null
}

function PaletteWindow({ initial }: { initial: string }) {
  const hide = usePalette((s) => s.hide)
  const [q, setQ] = useState(initial)
  const [sel, setSel] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const actions = useActions()
  const goto = useGoTo()
  useEffect(() => {
    // Caret after the ">" so typing searches straight away.
    const el = input.current
    el?.focus()
    el?.setSelectionRange(el.value.length, el.value.length)
  }, [])
  const isActs = q.startsWith('>')
  const search = (isActs ? q.slice(1) : q).trim()
  const shown = useMemo(() => {
    if (isActs) {
      if (!search) {
        // Recently used first, then everything except devices (type to find those).
        const r = recent()
        const rec = r.map((id) => actions.find((a) => a.id === id)).filter((a): a is Item => !!a).map((a) => ({ ...a, group: 'Recently used' }))
        return [...rec, ...actions.filter((a) => a.group !== 'Device' && !r.includes(a.id))]
      }
      return actions.filter((a) => matches(a, search)).slice(0, 80)
    }
    if (!search) return goto.filter((g) => g.group === 'View')
    // Views first, then real things (lights, switches, doors) before a device's buttons and status entities.
    return goto
      .filter((g) => matches(g, search))
      .map((g) => ({ g, rank: g.group === 'View' ? -1 : entityRank(g.words ?? '', g.label, search) }))
      .sort((a, b) => a.rank - b.rank || a.g.label.length - b.g.label.length)
      .slice(0, 60)
      .map((x) => x.g)
  }, [isActs, search, actions, goto])
  useEffect(() => {
    list.current?.querySelector(`[data-i="${sel}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [sel])
  const run = (it: Item | undefined) => {
    if (!it) return
    hide()
    if (isActs) remember(it.id)
    it.run()
  }
  return (
    <div className="fixed inset-0 z-[60] flex justify-center bg-black/35 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && hide()}>
      <div role="dialog" aria-label="Command palette" className="t-settings flex h-fit max-h-[70vh] w-[min(680px,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-raised)] shadow-[0_18px_50px_rgb(0_0_0/0.6)]">
        <div className="flex items-center gap-2 border-b border-[var(--t-border-strong)] px-3">
          <input
            ref={input}
            value={q}
            onChange={(e) => (setQ(e.target.value), setSel(0))}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                hide()
              } else if (e.key === 'ArrowDown') setSel((s) => Math.min(s + 1, shown.length - 1))
              else if (e.key === 'ArrowUp') setSel((s) => Math.max(s - 1, 0))
              else if (e.key === 'Enter') run(shown[sel])
              else return
              e.preventDefault()
            }}
            placeholder={isActs ? 'Type an action…' : 'Go to a view or entity… (type > for actions)'}
            spellCheck={false}
            aria-label="Search actions, views and entities"
            role="combobox"
            aria-expanded
            aria-controls="palette-list"
            aria-activedescendant={shown[sel] ? `pal-${sel}` : undefined}
            className="h-12 min-w-0 flex-1 bg-transparent font-[family-name:var(--t-font)] text-[15px] text-[var(--t-text)] outline-none placeholder:text-[var(--t-muted)]"
          />
          <kbd className="rounded border border-[var(--t-border-strong)] px-1.5 text-[11.5px] text-[var(--t-muted)]">Esc</kbd>
        </div>
        <div ref={list} id="palette-list" role="listbox" className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-1.5">
          {!shown.length && <div className="px-3 py-6 text-center text-[14px] text-[var(--t-muted)]">Nothing matches “{search}”.</div>}
          {shown.map((it, i) => {
            const head = i === 0 || shown[i - 1].group !== it.group
            return (
              <div key={`${it.group}-${it.id}`}>
                {head && <div className="px-3 pt-2.5 pb-1 text-[11.5px] font-semibold tracking-wide text-[var(--t-muted)] uppercase">{it.group}</div>}
                <div
                  id={`pal-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={i === sel}
                  onMouseMove={() => setSel(i)}
                  onClick={() => run(it)}
                  className={cn('flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2', i === sel ? 'bg-[var(--t-sel)]' : 'hover:bg-[var(--t-hover)]')}
                >
                  <span className="min-w-[40%] flex-1 truncate text-[14px] text-[var(--t-text)]">
                    {isActs && it.group !== 'Recently used' && <span className="text-[var(--t-muted)]">{it.group}: </span>}
                    {it.group === 'Run' ? <code className="font-[family-name:var(--t-font)] text-[var(--t-cyan)]">{it.label}</code> : it.label}
                    {it.hint && <span className="ml-2 text-[12.5px] text-[var(--t-muted)]">{it.hint}</span>}
                  </span>
                  {it.group === 'Entity' && <span className="max-w-[45%] shrink truncate font-[family-name:var(--t-font)] text-[12px] text-[var(--t-muted)]">{it.words}</span>}
                  {it.keys && (
                    <span className="flex shrink-0 gap-1">
                      {it.keys.split('+').map((k) => (
                        <kbd key={k} className="rounded border border-[var(--t-border-strong)] bg-[var(--t-pane)] px-1.5 font-sans text-[11.5px] text-[var(--t-text)]">
                          {k}
                        </kbd>
                      ))}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <div className="flex gap-4 border-t border-[var(--t-border-strong)] px-3 py-1.5 text-[12px] text-[var(--t-muted)]">
          <span>↑↓ to choose · Enter to run</span>
          <span className="flex-1" />
          <span>{isActs ? 'Delete “>” to go to a view or entity' : 'Type “>” for actions'}</span>
        </div>
      </div>
    </div>
  )
}
