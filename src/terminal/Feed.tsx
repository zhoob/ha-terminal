// `feed`: recent alerts this session, newest first, live (the Output tab shows it too). The alert feed card
// draws the same with its options (opts.feed, see feedOpts.ts): how many, which kinds and rules, time style,
// order, marks and the empty message.
import { useNow } from '@/ha/useData'
import { cn } from '@/lib/utils'
import { useAlertFeed } from './alerts'
import type { FeedOpts } from './feedOpts'
import { T } from './theme'
import { Empty } from './Out'

const TONE = { warn: T.amber, info: T.cyan, bad: T.red, ok: T.green } as const
const MARK = { warn: '!', info: '·', bad: '✗', ok: '✓' } as const

function ago(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s}s ago`
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  return `${h}h ${m % 60}m ago`
}

export function AlertFeed({ opts = {} }: { opts?: FeedOpts }) {
  const recent = useAlertFeed((s) => s.recent)
  const now = useNow(opts.time === 'ago' ? 10_000 : 3_600_000)
  const shown = recent.filter((a) => (!opts.levels || opts.levels.includes(a.level)) && !opts.hide?.includes(a.kind))
  if (!shown.length) return <Empty hint={opts.empty ? undefined : 'They appear here as they happen. Set them up in Settings → Alerts.'}>{opts.empty?.trim() || 'No alerts yet'}</Empty>
  const newest = shown.slice(-(opts.max ?? shown.length)).reverse()
  const list = opts.oldestFirst ? [...newest].reverse() : newest
  return (
    <div>
      {list.map((a, i) => (
        <div key={a.at + a.id + i} className="flex gap-3 whitespace-pre">
          {opts.time !== 'none' && (
            <span className={cn(T.meta, 'shrink-0 tabular-nums')} style={opts.time === 'ago' ? { width: '10ch' } : undefined} title={new Date(a.at).toLocaleString(undefined)}>
              {opts.time === 'ago' ? ago(now - a.at) : new Date(a.at).toLocaleTimeString(undefined, { hour12: false })}
            </span>
          )}
          {opts.marks !== false && <span className={TONE[a.level]}>{MARK[a.level]}</span>}
          <span className={cn(a.level === 'info' ? T.muted : T.text, opts.marks === false && TONE[a.level], 'whitespace-normal')}>{a.text}</span>
        </div>
      ))}
    </div>
  )
}
