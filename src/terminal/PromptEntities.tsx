// Settings → Command line: any of your entities as prompt segments ("kettle off", "co2 612 ppm").
import Fuse from 'fuse.js'
import { Plus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { usePromptPrefs, type PromptSegment } from './theme'
import { entityKind, formatValue, searchEntities } from './topLayout'
import { ui } from './settingsUi'
import { Knob } from './Knob'

const field = `min-w-0 ${ui.input}`

export function PromptEntities() {
  const p = usePromptPrefs()
  const entities = useHa((s) => s.entities)
  const [q, setQ] = useState('')
  const all = useMemo(() => Object.values(entities), [entities])
  const fuse = useMemo(() => new Fuse(all, { keys: ['entity_id', 'attributes.friendly_name'], threshold: 0.3, ignoreLocation: true }), [all])
  const found = q.trim() ? searchEntities(all, q.trim(), (x) => fuse.search(x).map((r) => r.item)).slice(0, 6) : []
  const ents = p.segments.filter((s) => s.startsWith('entity:'))
  const name = (id: string) => String(entities[id]?.attributes.friendly_name ?? id)
  return (
    <div className="mt-2 flex flex-col gap-1">
      {ents.map((s) => {
        const id = s.slice(7)
        const v = formatValue(entities[id])
        return (
          <div key={s} className="flex items-center gap-3 rounded-[var(--t-radius)] px-1 py-1 hover:bg-[var(--t-hover)]">
            <Knob on />
            <span className="min-w-0 flex-1 truncate">
              <span className="text-[var(--t-text)]">{name(id)}</span> <span className="text-[12px] text-[var(--t-dim)]">{id}</span>
            </span>
            <span className={cn('text-[12px]', v.tone)}>{v.text}</span>
            <button type="button" onClick={() => p.update({ segments: p.segments.filter((x) => x !== s) })} aria-label={`Remove ${name(id)} from the prompt`} className="grid size-6 place-items-center rounded-[var(--t-radius)] text-[var(--t-dim)] outline-none hover:text-[var(--t-red)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]">
              <X className="size-3.5" />
            </button>
          </div>
        )
      })}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="add any device or sensor: kettle, co2, battery…" spellCheck={false} className={field} aria-label="Search entities to add to the prompt" />
      {found.map((e) => (
        <button
          key={e.entity_id}
          type="button"
          onClick={() => {
            const seg = `entity:${e.entity_id}` as PromptSegment
            if (!p.segments.includes(seg)) p.update({ segments: [...p.segments, seg] })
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
}
