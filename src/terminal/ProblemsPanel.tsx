// The Problems panel, like VS Code's (user 2026-11-20, IDE idea 4): click the ✗ / ⚠ count on the status bar (or
// Ctrl+Shift+M) and it slides up above the bar: every problem and warning from the health checks, grouped by
// section, with a filter. A line opens that device's details; a line with a count ("27 updates") opens out to its
// items. It floats over the page, so opening it never moves anything.
import { ChevronDown, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { diagnose, type Check, type Level } from './doctorChecks'
import { useProblemsPanel } from './paletteStore'
import { useMoreInfo } from './tapAction'
import { useCalmEntities } from './useCalmEntities'
import { useViewRunner } from './viewRunner'

const MARK: Record<Level, { sym: string; tone: string }> = {
  bad: { sym: '✗', tone: 'text-[var(--t-red)]' },
  warn: { sym: '⚠', tone: 'text-[var(--t-amber)]' },
  ok: { sym: '✓', tone: 'text-[var(--t-green)]' },
  info: { sym: '·', tone: 'text-[var(--t-muted)]' },
}
type Filter = 'all' | 'bad' | 'warn' | 'passing'

export function ProblemsPanel() {
  const open = useProblemsPanel((s) => s.open)
  return open ? <Panel /> : null
}

function Panel() {
  const close = useProblemsPanel((s) => s.close)
  const entities = useCalmEntities(5000)
  const version = useHa((s) => s.connection?.haVersion)
  const sections = diagnose(entities, version)
  const [filter, setFilter] = useState<Filter>('all')
  const [folded, setFolded] = useState<string[]>([])
  const [openItems, setOpenItems] = useState<string | null>(null)
  const [bottom, setBottom] = useState(40)
  const box = useRef<HTMLDivElement>(null)

  // Sit right on top of the status bar (whatever its height), and follow the window.
  useEffect(() => {
    const place = () => {
      const bar = document.querySelector('[data-status-bar]')
      setBottom(bar ? window.innerHeight - bar.getBoundingClientRect().top : 0)
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [])
  // Esc closes it; so does a click outside it (except on the status bar's own button, which toggles).
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && !useMoreInfo.getState().entity && (e.stopPropagation(), close())
    const out = (e: PointerEvent) => {
      const t = e.target as HTMLElement
      if (box.current?.contains(t) || t.closest?.('[data-problems-toggle]') || t.closest?.('[role=dialog]')) return
      close()
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('pointerdown', out)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('pointerdown', out)
    }
  }, [close])

  const all = sections.flatMap((s) => s.checks)
  const bad = all.filter((c) => c.level === 'bad').length
  const warn = all.filter((c) => c.level === 'warn').length
  const keep = (c: Check) => (filter === 'passing' ? true : filter === 'bad' ? c.level === 'bad' : filter === 'warn' ? c.level === 'warn' : c.level === 'bad' || c.level === 'warn')
  const shown = sections.map((s) => ({ ...s, checks: s.checks.filter(keep).sort((a, b) => order(a.level) - order(b.level)) })).filter((s) => s.checks.length)
  const chip = (f: Filter, label: string) => (
    <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={cn('h-6 rounded px-2 text-[12px] outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]', filter === f ? 'bg-[var(--t-sel)] text-[var(--t-text)]' : 'text-[var(--t-muted)] hover:bg-[var(--t-hover)] hover:text-[var(--t-text)]')}>
      {label}
    </button>
  )

  return (
    <div
      ref={box}
      role="dialog"
      aria-label="Problems"
      data-card-size-menu
      style={{ bottom }}
      className="t-panel-up fixed inset-x-3 z-40 flex h-[min(40vh,420px)] flex-col overflow-hidden rounded-t-[calc(var(--t-radius)+4px)] border border-b-0 border-[var(--t-border-strong)] border-t-[var(--t-cyan)] bg-[var(--t-surface)] font-[family-name:var(--t-font)] text-[length:calc(var(--t-size)*0.92)] shadow-[0_-12px_30px_rgb(0_0_0/0.45)]"
    >
      <div className="flex h-9 shrink-0 items-center gap-3 border-b border-[var(--t-border)] px-3">
        <span className="font-semibold tracking-wide text-[var(--t-text)] uppercase">Problems</span>
        <span className="text-[var(--t-red)]">✗ {bad}</span>
        <span className="text-[var(--t-amber)]">⚠ {warn}</span>
        <span className="ml-2 flex items-center gap-1" role="group" aria-label="Show">
          {chip('all', 'problems & warnings')}
          {chip('bad', 'problems')}
          {chip('warn', 'warnings')}
          {chip('passing', 'everything')}
        </span>
        <span className="flex-1" />
        <button type="button" onClick={() => (close(), useViewRunner.getState().act?.('doctor'))} className="h-6 rounded px-2 text-[12px] text-[var(--t-muted)] outline-none hover:bg-[var(--t-hover)] hover:text-[var(--t-text)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]" title="the full health check, in the terminal">
          run doctor
        </button>
        <button type="button" onClick={close} aria-label="Close the problems panel" title="close (Esc)" className="grid size-6 place-items-center rounded text-[var(--t-muted)] outline-none hover:bg-[var(--t-hover)] hover:text-[var(--t-text)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]">
          <X className="size-3.5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-1 [scrollbar-color:var(--t-dot)_transparent] [scrollbar-width:thin]">
        {!shown.length && <div className="grid h-full place-items-center text-[var(--t-green)]">✓ {filter === 'passing' ? 'no checks yet' : 'no problems found'}</div>}
        {shown.map((s) => {
          const isFolded = folded.includes(s.title)
          return (
            <div key={s.title}>
              <button type="button" aria-expanded={!isFolded} onClick={() => setFolded((f) => (isFolded ? f.filter((x) => x !== s.title) : [...f, s.title]))} className="flex w-full items-center gap-1.5 px-2 py-0.5 text-left text-[var(--t-text)] outline-none hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-hover)]">
                {isFolded ? <ChevronRight className="size-3.5 shrink-0 text-[var(--t-muted)]" /> : <ChevronDown className="size-3.5 shrink-0 text-[var(--t-muted)]" />}
                <span className="font-semibold">{s.title}</span>
                <span className="rounded-full bg-[color-mix(in_oklab,var(--t-text)_12%,transparent)] px-1.5 text-[11px] text-[var(--t-text)]">{s.checks.length}</span>
              </button>
              {!isFolded &&
                s.checks.map((c, i) => {
                  const key = `${s.title}-${i}`
                  const m = MARK[c.level]
                  const canOpen = !!c.entity || !!c.items?.length
                  return (
                    <div key={key}>
                      <button
                        type="button"
                        disabled={!canOpen}
                        onClick={() => (c.items?.length ? setOpenItems((o) => (o === key ? null : key)) : c.entity && useMoreInfo.getState().open(c.entity))}
                        title={c.entity ? `${c.entity} · details` : c.items?.length ? 'show them' : undefined}
                        className="flex w-full items-baseline gap-2 py-0.5 pr-3 pl-7 text-left outline-none enabled:hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-hover)]"
                      >
                        <span className={cn('w-3 shrink-0', m.tone)}>{m.sym}</span>
                        <span className="max-w-[60%] shrink-0 truncate text-[var(--t-text)]">{c.text}</span>
                        {c.hint && <span className="min-w-0 truncate text-[var(--t-dim)]">{c.hint}</span>}
                        {c.items?.length ? <span className="ml-auto shrink-0 text-[var(--t-cyan)]">{openItems === key ? '▾' : '▸'} {c.items.length}</span> : c.entity ? <span className="ml-auto shrink-0 text-[var(--t-dim)]">{c.entity}</span> : null}
                      </button>
                      {openItems === key &&
                        c.items?.map((it, j) => (
                          <button key={j} type="button" disabled={!it.entity} onClick={() => it.entity && useMoreInfo.getState().open(it.entity)} className="flex w-full items-baseline gap-2 py-0.5 pr-3 pl-14 text-left text-[var(--t-muted)] outline-none enabled:hover:bg-[var(--t-hover)] enabled:hover:text-[var(--t-text)] focus-visible:bg-[var(--t-hover)]">
                            <span className="min-w-0 truncate">{it.text}</span>
                            {it.entity && <span className="ml-auto shrink-0 text-[var(--t-dim)]">{it.entity}</span>}
                          </button>
                        ))}
                    </div>
                  )
                })}
            </div>
          )
        })}
      </div>
    </div>
  )
}

const order = (l: Level) => (l === 'bad' ? 0 : l === 'warn' ? 1 : l === 'info' ? 2 : 3)
