// `tail -f` of Home Assistant state changes, rendered by xterm.js.
// xterm paints with real colour values, so it reads the active theme directly.
import '@xterm/xterm/css/xterm.css'
import { FitAddon } from '@xterm/addon-fit'
import { Terminal } from '@xterm/xterm'
import type { HassEvent } from 'home-assistant-js-websocket'
import { useEffect, useMemo, useRef } from 'react'
import { useHa } from '@/ha/store'
import { tidy } from './format'

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/g
import { SOURCE_LABEL, logById, matches, useEvents } from './eventsStore'
import { useTopLayout } from './topLayout'
import { THEMES, currentSlot, useCurrentSlot, useTermTheme, varsFor, type Theme } from './theme'

const ESC = '\x1b['
const RESET = `${ESC}0m`
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16)
  return `${ESC}38;2;${n >> 16};${(n >> 8) & 255};${n & 255}m`
}

function domainColour(v: Vars, domain: string) {
  const map: Record<string, string> = {
    light: v.amber,
    switch: v.amber,
    fan: v.cyan,
    binary_sensor: v.pink,
    sensor: v.violet,
    input_boolean: v.green,
    scene: v.green,
    camera: v.muted,
  }
  return map[domain] ?? v.muted
}

type Vars = Theme['vars']
const xtermTheme = (v: Vars) => ({
  background: 'rgba(0,0,0,0)', // the pane's own background shows through
  foreground: v.text,
  cursor: 'rgba(0,0,0,0)',
  selectionBackground: v.sel,
})

/** One events log: `log` is its id (Settings → Events); none or a removed one = the first log. */
export function Tail({ log }: { log?: string }) {
  const logs = useEvents((s) => s.logs)
  const { source, domains, exclude, entities: picked } = logById(logs, log)
  const docks = useTopLayout((s) => s.docks)
  const host = useRef<HTMLDivElement>(null)
  const term = useRef<Terminal | null>(null)
  const connection = useHa((s) => s.connection)
  const themeName = useTermTheme((s) => s.name)
  const colourMode = useTermTheme((s) => s.mode)
  const custom = useTermTheme((s) => s.custom)
  const theme = THEMES[themeName]
  // Memoised: varsFor builds a new object each call, which would restart the event subscription every render.
  const slot = useCurrentSlot()
  const vars = useMemo(() => varsFor(themeName, colourMode, custom, slot), [themeName, colourMode, custom, slot])

  useEffect(() => {
    if (!host.current) return
    const st = useTermTheme.getState()
    const t0 = { name: st.name, vars: varsFor(st.name, st.mode, st.custom, currentSlot(st)) }
    const t = new Terminal({
      fontFamily: t0.vars.font,
      fontSize: t0.name === 'phosphor' ? 15 : Math.max(10, Math.round(parseFloat(t0.vars.size) * 0.92)) || 12,
      lineHeight: 1.35,
      cursorBlink: false,
      disableStdin: true,
      convertEol: true,
      scrollback: 2000,
      allowTransparency: true,
      theme: xtermTheme(t0.vars),
    })
    const fit = new FitAddon()
    t.loadAddon(fit)
    t.open(host.current)
    fit.fit()
    const ro = new ResizeObserver(() => {
      try {
        fit.fit()
      } catch {
        /* host hidden */
      }
    })
    ro.observe(host.current)
    term.current = t
    t.writeln(`${rgb(t0.vars.dim)}waiting for state changes…${RESET}`)
    return () => {
      ro.disconnect()
      t.dispose()
      term.current = null
    }
  }, [])

  // Re-skin when the theme changes (new lines use the new colours).
  useEffect(() => {
    const t = term.current
    if (!t) return
    t.options.theme = xtermTheme(vars)
    t.options.fontFamily = vars.font
    t.options.fontSize = theme.name === 'phosphor' ? 15 : Math.max(10, Math.round(parseFloat(vars.size) * 0.92)) || 12
  }, [theme, vars])

  useEffect(() => {
    if (!connection) return
    // What to show: things on your entities cards, the entities you picked, or everything; then type and hide filters.
    const ours = new Set(source === 'picked' ? picked : docks.flatMap((d) => d.groups.flatMap((g) => g.items)))
    const keep = (id: string) => (source === 'all' || ours.has(id)) && (!domains.length || domains.includes(id.split('.')[0])) && !exclude.some((p) => matches(id, p))
    const v = vars
    let unsub: (() => void) | undefined
    let cancelled = false
    connection
      .subscribeEvents((ev: HassEvent) => {
        const d = ev.data as { entity_id: string; old_state?: { state: string } | null; new_state?: { state: string } | null }
        if (!d?.entity_id || !keep(d.entity_id)) return
        // States are text from devices: drop control characters so none can drive the terminal (escape codes).
        const from = tidy(d.old_state?.state ?? '∅').replace(CONTROL, '')
        const to = tidy(d.new_state?.state ?? '∅').replace(CONTROL, '')
        if (from === to) return
        const [domain, name] = d.entity_id.split('.')
        const time = new Date().toLocaleTimeString(undefined, { hour12: false })
        term.current?.writeln(
          `${rgb(v.dim)}${time}${RESET}  ${rgb(domainColour(v, domain))}${domain}${RESET}.${name}  ` +
            `${rgb(v.muted)}${from}${RESET} ${rgb(v.dim)}→${RESET} ${rgb(to === 'unavailable' ? v.red : v.text)}${to}${RESET}`,
        )
      }, 'state_changed')
      .then((u) => {
        if (cancelled) u()
        else unsub = u
      })
    term.current?.writeln(`${rgb(v.dim)}— showing ${SOURCE_LABEL[source].toLowerCase()}${domains.length ? ` · only ${domains.join(', ')}` : ''}${exclude.length ? ` · hiding ${exclude.join(', ')}` : ''} —${RESET}`)
    return () => {
      cancelled = true
      unsub?.()
    }
  }, [connection, source, domains, exclude, picked, docks, vars])

  return <div ref={host} className="h-full min-h-0 w-full [&_.xterm]:h-full [&_.xterm-viewport]:!bg-transparent" />
}
