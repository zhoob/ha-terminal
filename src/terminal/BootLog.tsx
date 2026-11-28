// The start-up log (user 2026-11-20, IDE idea 18): when the dashboard loads, a short boot sequence over the screen.
// Each line ticks off when that step has really finished (connected, entities in, registries read, sync checked,
// theme applied), shown at a readable pace, then it fades away. Any key or click skips it. Once per page load;
// off in Settings → Views & keys.
import { useEffect, useState } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { useCrumbs } from './crumbStore'
import { useLightRules } from './houseSources'
import { useSync } from './sync'
import { THEMES, useTermTheme } from './theme'

let shownThisLoad = false
const STEP_MS = 140

// When each step really finished, in ms since this page loaded (recorded by store subscriptions, outside React).
const loadedAt = performance.now()
const times: Record<string, number> = {}
const mark = (k: string) => {
  if (times[k] === undefined) times[k] = Math.round(performance.now() - loadedAt)
}
const watchHa = (s: ReturnType<typeof useHa.getState>) => {
  if (s.status === 'connected' || s.status === 'error' || s.status === 'no-token') mark('conn')
  if (times.states === undefined && Object.keys(s.entities).length) mark('states')
}
const watchRules = (s: ReturnType<typeof useLightRules.getState>) => s.loaded && mark('reg')
const watchSync = (s: ReturnType<typeof useSync.getState>) => s.state !== 'connecting' && mark('sync')
watchHa(useHa.getState())
watchRules(useLightRules.getState())
watchSync(useSync.getState())
useHa.subscribe(watchHa)
useLightRules.subscribe(watchRules)
useSync.subscribe(watchSync)
mark('theme')

type Step = { key: string; done: boolean; failed?: boolean; text: string }

export function BootLog() {
  const on = useCrumbs((s) => s.boot)
  const [state, setState] = useState<'run' | 'fade' | 'gone'>(() => (shownThisLoad || !on ? 'gone' : 'run'))
  const status = useHa((s) => s.status)
  const conn = useHa((s) => s.connection)
  const count = useHa((s) => Object.keys(s.entities).length)
  const domains = useHa((s) => new Set(Object.keys(s.entities).map((id) => id.split('.')[0])).size)
  const rules = useLightRules((s) => s.loaded)
  const left = useLightRules((s) => Object.keys(s.auto).length)
  const sync = useSync((s) => s.state)
  const theme = useTermTheme((s) => s.name)
  const mode = useTermTheme((s) => s.mode)
  const [shown, setShown] = useState(0)

  const failed = status === 'error' || status === 'no-token'
  const steps: Step[] = [
    { key: 'theme', done: true, text: `theme · ${THEMES[theme]?.label ?? theme} (${mode})` },
    { key: 'conn', done: status === 'connected' || failed, failed, text: failed ? 'connect to Home Assistant: failed (see the message on screen)' : status === 'connected' ? `connected to Home Assistant ${conn?.haVersion ?? ''}` : 'connecting to Home Assistant…' },
    { key: 'states', done: count > 0 || failed, text: count ? `states · ${count} entities in ${domains} domains` : 'loading states…' },
    { key: 'reg', done: rules || failed, text: rules ? `registries · ${left ? `${left} non-lights left out of “lights on”` : 'read'}` : 'reading registries…' },
    { key: 'sync', done: sync !== 'connecting' || failed, text: sync === 'off' ? 'sync · off on this screen' : sync === 'connecting' ? 'checking sync…' : `sync · ${sync}` },
  ]
  const ready = steps.every((s) => s.done)

  // Reveal one line at a time, never faster than STEP_MS, never ahead of the real progress.
  const doneCount = steps.findIndex((s) => !s.done) === -1 ? steps.length : steps.findIndex((s) => !s.done)
  useEffect(() => {
    if (state !== 'run' || shown > doneCount) return
    const t = setTimeout(() => setShown((n) => n + 1), STEP_MS)
    return () => clearTimeout(t)
  }, [state, shown, doneCount])
  // Ready: hold a moment, then fade out. Failed connections leave the screen to the error message.
  useEffect(() => {
    if (state !== 'run') return
    if (ready && shown > steps.length) {
      const t = setTimeout(() => setState('fade'), failed ? 1200 : 650)
      return () => clearTimeout(t)
    }
  }, [state, ready, shown, steps.length, failed])
  useEffect(() => {
    if (state === 'fade') {
      shownThisLoad = true
      const t = setTimeout(() => setState('gone'), 320)
      return () => clearTimeout(t)
    }
  }, [state])
  // Never stay up for ever (a very slow connection): give the screen back after 10 s.
  useEffect(() => {
    if (state !== 'run') return
    const t = setTimeout(() => setState('fade'), 10_000)
    return () => clearTimeout(t)
  }, [state])
  // Any key or click skips it.
  useEffect(() => {
    if (state !== 'run') return
    const skip = () => setState('fade')
    window.addEventListener('keydown', skip, true)
    window.addEventListener('pointerdown', skip, true)
    return () => {
      window.removeEventListener('keydown', skip, true)
      window.removeEventListener('pointerdown', skip, true)
    }
  }, [state])

  if (state === 'gone') return null
  return (
    <div role="status" aria-label="Starting up" className={cn('fixed inset-0 z-[70] flex items-center justify-center bg-[var(--t-bg)] transition-opacity duration-300 motion-reduce:transition-none', state === 'fade' && 'pointer-events-none opacity-0')}>
      <div className="w-[min(620px,calc(100vw-2rem))] font-[family-name:var(--t-font)] text-[length:var(--t-size)] leading-relaxed">
        <div className="mb-3 text-[var(--t-violet)]">
          ha-terminal <span className="text-[var(--t-dim)]">· starting up</span>
        </div>
        {steps.slice(0, shown).map((s) => (
          <div key={s.key} className="flex gap-3">
            <span className={cn('w-14 shrink-0', s.failed ? 'text-[var(--t-red)]' : s.done ? 'text-[var(--t-green)]' : 'text-[var(--t-amber)]')}>{s.failed ? '[fail]' : s.done ? '[ ok ]' : '[ .. ]'}</span>
            <span className="min-w-0 flex-1 truncate text-[var(--t-text)]">{s.text}</span>
            <span className="shrink-0 text-[var(--t-dim)]">{s.done && times[s.key] !== undefined && !(s.key === 'sync' && sync === 'off') ? `${times[s.key]}ms` : ''}</span>
          </div>
        ))}
        {shown > steps.length && !failed && (
          <div className="mt-3 text-[var(--t-cyan)]">
            ready <span className="text-[var(--t-dim)]">· press any key</span>
          </div>
        )}
        {shown <= steps.length && <span className="inline-block h-[1.1em] w-[0.6em] translate-y-[2px] animate-pulse bg-[var(--t-text)] motion-reduce:animate-none" aria-hidden />}
      </div>
    </div>
  )
}
