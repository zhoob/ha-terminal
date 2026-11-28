// `doctor`: one line per check with ✓ / ! / ✗ and a hint, grouped like `status`. Read-only:
// it never changes anything, it only tells you what needs a look. The health check card (DoctorCard) is the same
// report, live, with its options (opts.doctor): sections, summary only, hints and your own limits.
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { useState } from 'react'
import { diagnose, type Check, type Level, type Section } from './doctorChecks'
import { useMoreInfo } from './tapAction'
import type { DoctorOpts } from './doctorOpts'
import { T } from './theme'
import { useCalmEntities } from './useCalmEntities'

const MARK: Record<Level, { ch: string; cls: string }> = {
  ok: { ch: '✓', cls: T.green },
  warn: { ch: '!', cls: T.amber },
  bad: { ch: '✗', cls: T.red },
  info: { ch: '·', cls: T.dim },
}

export function DoctorReport({ sections, quiet, opts = {}, card }: { sections: Section[]; quiet?: boolean; opts?: DoctorOpts; card?: boolean }) {
  const kept = sections.filter((s) => !opts.hide?.includes(s.title))
  const all = kept.flatMap((s) => s.checks)
  const bad = all.filter((c) => c.level === 'bad').length
  const warn = all.filter((c) => c.level === 'warn').length
  const summary = (
    <div className={bad ? T.red : warn ? T.amber : T.green}>
      {opts.summary && <span className="mr-2">{bad ? '✗' : warn ? '!' : '✓'}</span>}
      {bad || warn ? `${bad} problem${bad === 1 ? '' : 's'} · ${warn} warning${warn === 1 ? '' : 's'}` : card ? 'all good' : 'your house is ready to brew'}
      {!card && <span className={T.dim}>{quiet ? ' · doctor for everything' : ' · doctor -q shows only what needs a look'}</span>}
    </div>
  )
  if (opts.summary) return summary
  return (
    <div>
      {kept.map((s) => {
        const shown = quiet ? s.checks.filter((c) => c.level === 'bad' || c.level === 'warn') : s.checks
        if (!shown.length) return null
        return (
          <div key={s.title} className="mb-2">
            <div className={T.violet}># {s.title}</div>
            {shown.map((c, i) => (
              <CheckLine key={i} c={c} hints={opts.hints !== false} />
            ))}
          </div>
        )
      })}
      {summary}
    </div>
  )
}

/** One check. Its text opens the entity's more-info window; a count ("25 updates") opens out into its list. */
function CheckLine({ c, hints }: { c: Check; hints: boolean }) {
  const [open, setOpen] = useState(false)
  const tone = c.level === 'info' ? T.muted : T.text
  const link = 'rounded text-left outline-none hover:text-[var(--t-cyan)] hover:underline focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]'
  return (
    <div className="flex gap-2 pl-2">
      <span className={cn(MARK[c.level].cls, 'w-[1ch] shrink-0')}>{MARK[c.level].ch}</span>
      <span className="min-w-0">
        {c.entity ? (
          <button type="button" onClick={() => useMoreInfo.getState().open(c.entity!)} title="more info" className={cn(tone, link)}>
            {c.text}
          </button>
        ) : (
          <span className={tone}>{c.text}</span>
        )}
        {c.items?.length ? (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={cn(T.dim, 'ml-2 rounded outline-none hover:text-[var(--t-cyan)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]')}>
            {open ? '▾ hide' : `▸ show ${c.items.length}`}
          </button>
        ) : null}
        {c.hint && hints && !open && <span className={cn(T.dim, 'block')}>{c.hint}</span>}
        {open && c.items && (
          <span className="block">
            {c.items.map((x, j) =>
              x.entity ? (
                <button key={j} type="button" onClick={() => useMoreInfo.getState().open(x.entity!)} className={cn(T.muted, link, 'block')}>
                  · {x.text}
                </button>
              ) : (
                <span key={j} className={cn(T.muted, 'block')}>
                  · {x.text}
                </span>
              ),
            )}
          </span>
        )}
      </span>
    </div>
  )
}

/** The health check card: re-checks as Home Assistant changes, at most every 5 seconds (a busy house sends many updates a second). */
export function DoctorCard({ quiet, opts = {} }: { quiet: boolean; opts?: DoctorOpts }) {
  const entities = useCalmEntities(5000)
  const version = useHa((s) => s.connection?.haVersion)
  return <DoctorReport sections={diagnose(entities, version, opts.limits)} quiet={quiet} opts={opts} card />
}
