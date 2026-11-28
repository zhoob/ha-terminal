// `top` (user 2026-11-19: htop for the event bus): which entities change most since this page loaded, live.
// Each row: how many changes, how many a minute, how long ago the last one was, a bar, and the entity. Finds the
// chatty sensor that's flooding your history. Tap a name for its more-info window. Read-only.
import { useEntitiesById } from '@/ha/store'
import { useNow } from '@/ha/useData'
import { cn } from '@/lib/utils'
import { busRate, busStart, busiest } from './busStats'
import { useMoreInfo } from './tapAction'
import { T, bar } from './theme'

const since = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)}s` : ms < 3_600_000 ? `${Math.round(ms / 60_000)}m` : `${Math.round(ms / 3_600_000)}h`)

export function BusTop({ rows = 15 }: { rows?: number }) {
  // Redrawn every 2 seconds.
  const now = useNow(2000)
  const mins = Math.max(1 / 6, (now - busStart) / 60_000)
  const list = busiest().slice(0, rows)
  const entities = useEntitiesById(list.map((x) => x.id))
  const peak = Math.max(1, ...list.map((x) => x.n))
  const rate = busRate(10)
  const total = busiest().reduce((s, x) => s + x.n, 0)
  return (
    <div className="whitespace-pre">
      <div className="whitespace-normal">
        <span className={T.violet}>top</span>
        <span className={T.dim}>
          {' '}
          · {total} changes from {busiest().length} entities in {since(now - busStart)} · now {rate.toFixed(1)}/s · live
        </span>
      </div>
      <div className={cn(T.dim, 'mt-1 border-b border-[var(--t-border-soft)]')}>
        {'  changes'.padEnd(10)}
        {'/min'.padStart(7)}
        {'last'.padStart(7)}
        {'  '}
        {''.padEnd(12)}
        {'  entity'}
      </div>
      {!list.length && <div className={T.dim}>  nothing has changed yet · leave it open for a minute</div>}
      {list.map((x) => {
        const per = x.n / mins
        const name = String(entities[x.id]?.attributes.friendly_name ?? x.id)
        return (
          <div key={x.id}>
            <span className={T.text}>{String(x.n).padStart(9)}</span>
            <span className={per >= 6 ? T.red : per >= 1 ? T.amber : T.muted}>{(per < 10 ? per.toFixed(1) : String(Math.round(per))).padStart(7)}</span>
            <span className={T.dim}>{since(now - x.last).padStart(7)}</span>
            <span>{'  '}</span>
            <span className={per >= 6 ? T.red : per >= 1 ? T.amber : T.green}>{bar((x.n / peak) * 100, 12)}</span>
            <span>{'  '}</span>
            <button type="button" onClick={() => useMoreInfo.getState().open(x.id)} title={x.id} className="text-[var(--t-text)] outline-none hover:text-[var(--t-cyan)] hover:underline focus-visible:text-[var(--t-cyan)]">
              {name}
            </button>
            <span className={T.dim}> {x.id}</span>
          </div>
        )
      })}
      <div className={cn(T.dim, 'mt-1 whitespace-normal')}>counting since this page loaded · red: 6+ a minute · top 30 for more · tap a name for more info</div>
    </div>
  )
}
