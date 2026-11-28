// The status bar (bottom line) and its settings editor. What shows is chosen in Settings → Status bar.
import { JumpPage } from './JumpPage'
import Fuse from 'fuse.js'
import { useSync } from './sync'
import { ArrowDown, ArrowUp, ListOrdered, Plus, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { useEntitiesById, useHa } from '@/ha/store'
import { useNow } from '@/ha/useData'
import { cn } from '@/lib/utils'
import { useProblemsPanel } from './paletteStore'
import { useHouseSources, useLightsOn, useSource } from './houseSources'
import { BAR_ITEMS, useStatusBar, type BarSeparator, type BarSpacing } from './barStore'
import { T, useTermSettings } from './theme'
import { entityKind, formatValue, searchEntities } from './topLayout'
import { ui } from './settingsUi'
import { Knob } from './Knob'
import { useBusRate, usePing } from './busStats'
import { diagnose } from './doctorChecks'
import { useCalmEntities } from './useCalmEntities'

const PAD: Record<BarSpacing, string> = { compact: 'px-1.5 py-0.5', normal: 'px-2.5 py-1', roomy: 'px-4 py-1.5' }

export function StatusLine({ cwd }: { cwd: string | null }) {
  const { items, spacing, separator } = useStatusBar()
  const status = useHa((s) => s.status)
  const conn = useHa((s) => s.connection)
  const entityIds = items.filter((i) => i.on && i.id.startsWith('entity:')).map((i) => i.id.slice(7))
  const entities = useEntitiesById(entityIds)
  const showClock = items.some((i) => i.id === 'clock' && i.on)
  const now = useNow(showClock ? 1000 : 3_600_000)
  const seg = PAD[spacing]
  const weather = useSource('weather')
  const door = useSource('door')
  const doorName = useHouseSources((s) => s.doorName)
  const doorOpen = door?.state === 'on'
  const lights = useLightsOn()

  const render = (id: string) => {
    if (id === 'folder') return <span className={cn(seg, 'bg-[var(--t-seg)] text-[var(--t-seg-text)]')}>{cwd ? `~/${cwd}` : '~'}</span>
    if (id === 'link') return <span className={cn(seg, status === 'connected' ? T.green : T.red)}>● {status === 'connected' ? 'link' : status}</span>
    if (id === 'version') return conn ? <span className={cn(seg, T.dim)}>ha {conn.haVersion}</span> : null
    if (id === 'problems') return <ProblemsItem seg={seg} />
    if (id === 'ping') return <PingItem seg={seg} />

    if (id === 'weather') return weather ? <span className={cn(seg, T.muted)}>{Math.round(weather.attributes.temperature as number)}° {weather.state}</span> : null
    if (id === 'door') return door ? <span className={cn(seg, doorOpen ? T.amber : T.muted)}>{doorName} {door.state === 'unavailable' ? 'offline' : doorOpen ? 'open' : 'closed'}</span> : null
    if (id === 'lights') return <span className={cn(seg, T.muted)}>{lights} light{lights === 1 ? '' : 's'} on</span>
    if (id === 'hints') return <span className={cn(seg, T.dim, 'hidden md:inline')}>/ focus · tab complete · ctrl+l clear · ctrl+k search · ctrl+, settings</span>
    if (id === 'clock') return <span className={cn(seg, T.text, 'tabular-nums')}>{new Date(now).toLocaleTimeString(undefined, { hour12: false })}</span>
    if (id.startsWith('entity:')) {
      const e = entities[id.slice(7)]
      const v = formatValue(e)
      const name = String(e?.attributes.friendly_name ?? id.slice(7))
      return (
        <span className={cn(seg, 'max-w-[28ch] truncate')} title={id.slice(7)}>
          <span className={T.dim}>{name.toLowerCase()} </span>
          <span className={v.tone}>{v.text}</span>
        </span>
      )
    }
    return null
  }

  const on = items.filter((i) => i.on)
  const gap = on.findIndex((i) => i.id === 'gap')
  const side = (list: typeof on) =>
    list.map((i, k) => {
      const el = render(i.id)
      if (!el) return null
      return (
        <Fragment key={i.id}>
          {k > 0 && separator !== 'none' && i.id !== 'folder' && <span className={cn(T.dim, 'select-none')}>{separator === 'dot' ? '·' : '│'}</span>}
          {el}
        </Fragment>
      )
    })
  return (
    <footer data-status-bar className="flex flex-wrap items-center border-t border-[var(--t-border-soft)] bg-[var(--t-status)]">
      {side(gap < 0 ? on : on.slice(0, gap))}
      <SyncLight seg={seg} />
      <span className="flex-1" />
      {gap >= 0 && side(on.slice(gap + 1))}
    </footer>
  )
}

/** ✗ problems ⚠ warnings, like an editor's error count (user 2026-11-19). Re-counted at most every 5 seconds;
 *  click to run `doctor -q` (only what needs a look) in the terminal. */
function ProblemsItem({ seg }: { seg: string }) {
  const entities = useCalmEntities(5000)
  const version = useHa((s) => s.connection?.haVersion)
  const checks = diagnose(entities, version).flatMap((s) => s.checks)
  const bad = checks.filter((c) => c.level === 'bad').length
  const warn = checks.filter((c) => c.level === 'warn').length
  const panelOpen = useProblemsPanel((s) => s.open)
  return (
    <button
      type="button"
      data-problems-toggle
      aria-expanded={panelOpen}
      onClick={() => useProblemsPanel.getState().toggle()}
      title={`${bad || warn ? `${bad} problem${bad === 1 ? '' : 's'}, ${warn} warning${warn === 1 ? '' : 's'}` : 'no problems'} · problems panel (Ctrl+Shift+M)`}
      className={cn(seg, 'flex items-center gap-2 outline-none hover:bg-[var(--t-hover)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]')}
    >
      {!bad && !warn ? (
        <span className={T.green}>✓ 0</span>
      ) : (
        <>
          <span className={bad ? T.red : T.dim}>✗ {bad}</span>
          <span className={warn ? T.amber : T.dim}>⚠ {warn}</span>
        </>
      )}
    </button>
  )
}

/** How fast Home Assistant answers, and how busy it is: "12ms · 4/s" (user 2026-11-19). */
function PingItem({ seg }: { seg: string }) {
  const ms = usePing()
  const rate = useBusRate()
  if (ms === null) return null
  return (
    <span className={cn(seg, 'tabular-nums')} title="round trip to Home Assistant · state changes a second (last 10 s) · `top` for the busiest">
      <span className={ms > 300 ? T.red : ms > 100 ? T.amber : T.muted}>{ms}ms</span>
      <span className={T.dim}> · {rate < 10 ? rate.toFixed(1) : Math.round(rate)}/s</span>
    </span>
  )
}

/** Sync, only when it needs you to know: saving, waiting for your choice, or failing (quiet while in sync).
 *  Click for Settings → Sync & backup. */
function SyncLight({ seg }: { seg: string }) {
  const { on, state, note } = useSync()
  if (!on || state === 'synced' || state === 'off' || state === 'connecting') return null
  const look = state === 'error' ? { cls: T.red, text: '⚠ sync failed' } : state === 'asking' ? { cls: T.amber, text: '☁ sync: choose a setup' } : { cls: T.dim, text: '☁ saving' }
  return (
    <button type="button" onClick={() => useTermSettings.getState().show('backup')} title={note ?? 'Settings → Sync & backup'} className={cn(seg, look.cls, 'outline-none hover:underline focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]')}>
      {look.text}
    </button>
  )
}

// ---------------------------------------------------------------- Settings → Status bar

const field = `min-w-0 ${ui.input}`
const iconBtn = ui.icon

function Choice<V extends string>({ value, options, onChange, label }: { value: V; options: { v: V; label: string }[]; onChange: (v: V) => void; label: string }) {
  return (
    <span role="radiogroup" aria-label={label} className={ui.segGroup}>
      {options.map((o) => (
        <button key={o.v} type="button" role="radio" aria-checked={o.v === value} onClick={() => onChange(o.v)} className={ui.seg(o.v === value)}>
          {o.label}
        </button>
      ))}
    </span>
  )
}

export function StatusBarSettings() {
  const st = useStatusBar()
  const entities = useHa((s) => s.entities)
  const [q, setQ] = useState('')
  const all = useMemo(() => Object.values(entities), [entities])
  const fuse = useMemo(() => new Fuse(all, { keys: ['entity_id', 'attributes.friendly_name'], threshold: 0.3, ignoreLocation: true }), [all])
  const found = q.trim() ? searchEntities(all, q.trim(), (x) => fuse.search(x).map((r) => r.item)).slice(0, 6) : []
  const preview = (
    <div className="t-raw overflow-hidden rounded-[var(--t-radius)] border border-[var(--t-border)] font-[family-name:var(--t-font)]">
      <StatusLine cwd="living" />
    </div>
  )
  const items = (
      <div className="flex flex-col gap-1">
        {st.items.map((i, k) => {
          const ent = i.id.startsWith('entity:') ? entities[i.id.slice(7)] : undefined
          const info = BAR_ITEMS[i.id]
          return (
            <div key={i.id} className={cn('flex items-center gap-3 rounded-[var(--t-radius)] px-2 py-2 hover:bg-[var(--t-hover)]', i.id === 'gap' && 'border-y border-dashed border-[var(--t-border)]')}>
              {i.id === 'gap' ? (
                <span className="w-9" />
              ) : (
                <button type="button" role="switch" aria-checked={i.on} onClick={() => st.toggle(i.id)} className="inline-flex shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
                  <Knob on={i.on} />
                </button>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[var(--t-text)]">{info?.label ?? String(ent?.attributes.friendly_name ?? i.id.slice(7))}</span>
                <span className="block truncate text-[12px] text-[var(--t-dim)]">{info?.about ?? (ent ? `${entityKind(ent).label} · ${i.id.slice(7)} · now ${formatValue(ent).text}` : i.id.slice(7))}</span>
              </span>
              <button type="button" className={iconBtn} disabled={k === 0} onClick={() => st.move(i.id, -1)} aria-label={`Move ${info?.label ?? i.id} left`}>
                <ArrowUp className="size-3.5" />
              </button>
              <button type="button" className={iconBtn} disabled={k === st.items.length - 1} onClick={() => st.move(i.id, 1)} aria-label={`Move ${info?.label ?? i.id} right`}>
                <ArrowDown className="size-3.5" />
              </button>
              {i.id.startsWith('entity:') ? (
                <button type="button" className={iconBtn} onClick={() => st.remove(i.id)} aria-label="Remove">
                  <X className="size-3.5" />
                </button>
              ) : (
                <span className="size-6" />
              )}
            </div>
          )
        })}
        <p className={cn('pt-2', ui.hint)}>Which of your entities the weather, door, temperature and the rest use: Settings → Your home.</p>
      </div>
  )
  const add = (
      <div className="flex flex-col gap-1">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="search: humidity, battery, fuel price…" spellCheck={false} className={field} aria-label="Search entities to add to the status bar" />
        {found.map((e) => (
          <button
            key={e.entity_id}
            type="button"
            onClick={() => {
              st.addEntity(e.entity_id)
              setQ('')
            }}
            className="flex items-center gap-2 rounded-[var(--t-radius)] px-1.5 py-1 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-hover)]"
          >
            <Plus className="size-3 shrink-0 text-[var(--t-cyan)]" />
            <span className="min-w-0 flex-1 truncate">
              <span className="text-[var(--t-text)]">{String(e.attributes.friendly_name ?? e.entity_id)}</span> <span className="text-[11px] text-[var(--t-dim)]">{entityKind(e).label} · {e.entity_id}</span>
            </span>
            <span className={cn('text-[12px]', formatValue(e).tone)}>{formatValue(e).text}</span>
          </button>
        ))}
      </div>
  )
  const look = (
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex items-center gap-2">
          <span className="text-[var(--t-muted)]">Spacing</span>
          <Choice label="Spacing" value={st.spacing} onChange={st.setSpacing} options={[{ v: 'compact', label: 'tight' }, { v: 'normal', label: 'normal' }, { v: 'roomy', label: 'roomy' }]} />
        </span>
        <span className="flex items-center gap-2">
          <span className="text-[var(--t-muted)]">Between items</span>
          <Choice<BarSeparator> label="Separator" value={st.separator} onChange={st.setSeparator} options={[{ v: 'none', label: 'nothing' }, { v: 'dot', label: '·' }, { v: 'line', label: '│' }]} />
        </span>
        <button type="button" onClick={st.reset} className="inline-flex items-center gap-1 rounded-[var(--t-radius)] border border-[var(--t-border)] px-2.5 py-1 text-[var(--t-muted)] outline-none hover:text-[var(--t-text)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]">
          <RotateCcw className="size-3" /> Default
        </button>
      </div>
  )
  // One page with a sticky jump bar (user 2026-11-21: like Appearance), under the live preview.
  return (
    <JumpPage
      page="bar"
      top={preview}
      sections={[
        { id: 'items', label: 'What shows', icon: ListOrdered, title: 'What shows, left to right', help: 'Switch items on or off and move them; everything after the gap sits on the right.', body: items },
        { id: 'add', label: 'Add', icon: Plus, title: 'Add a device or sensor', help: 'Any entity, shown as its name and value.', body: add },
        { id: 'look', label: 'Spacing', icon: SlidersHorizontal, title: 'Spacing and separators', help: 'How tight the items sit and what goes between them.', body: look },
      ]}
    />
  )
}
