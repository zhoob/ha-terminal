// The more-info window (like HA's): an entity's name, state and what it is, its live value with a small
// chart, and today's changes. Opened by a card's tap action; look-only.
import { useEffect, useState, type ReactNode } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { Loading } from './Out'
import { PageModal } from './PageModal'
import { useMoreInfo } from './tapAction'
import { entityKind, formatValue } from './topLayout'
import { useViewRunner } from './viewRunner'

function Run({ line }: { line: string }) {
  const run = useViewRunner((s) => s.run)
  const [out, setOut] = useState<ReactNode>(<Loading />)
  useEffect(() => {
    if (!run) return
    let alive = true
    run(line)
      .then((r) => alive && setOut(r.out ?? null))
      .catch(() => alive && setOut(null))
    return () => {
      alive = false
    }
  }, [run, line])
  return <div className="t-raw rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 font-[family-name:var(--t-font)] text-[13px] leading-relaxed text-[var(--t-text)]">{out}</div>
}

export function MoreInfo() {
  const id = useMoreInfo((s) => s.entity)
  const close = useMoreInfo((s) => s.close)
  const e = useHa((s) => (id ? s.entities[id] : undefined))
  if (!id) return null
  const v = formatValue(e)
  const name = String(e?.attributes.friendly_name ?? id)
  return (
    <PageModal size="md" label={`More info: ${name}`} title={name} help={`${e ? entityKind(e).label : 'not found'} · ${id}`} onClose={close}>
      <div className="flex flex-col gap-5">
        <div className="flex items-baseline gap-3">
          <span className={cn('font-[family-name:var(--t-font)] text-[26px] font-semibold', v.tone)}>{v.text}</span>
          {e?.last_changed && <span className="text-[13.5px] text-[var(--t-muted)]">since {new Date(e.last_changed).toLocaleString()}</span>}
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13.5px] font-semibold">Live</span>
          <Run line={`watch ${id}`} />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13.5px] font-semibold">Today</span>
          <Run line={`log ${id}`} />
        </div>
      </div>
    </PageModal>
  )
}
