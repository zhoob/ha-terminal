// "Entity" at the top of an entity's options: its icon, Home Assistant name, kind and entity id, its value, and
// a Change button that searches for another entity to put in its place. Shared by the entity row editor (Glance,
// Camera HUD, Live value, charts…) and the entities card's item options, so they all look and work the same.
import { useMemo, useState, type ReactNode } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { asciiIcon } from './glanceIcons'
import { ui } from './settingsUi'
import { entityKind, formatValue, searchEntities } from './topLayout'

export function EntityBlock({ entity, icon, onEntity, note }: { entity: string; icon?: string; onEntity?: (id: string) => void; note?: ReactNode }) {
  const entities = useHa((s) => s.entities)
  const e = entities[entity]
  const ha = String(e?.attributes.friendly_name ?? entity)
  const v = formatValue(e)
  const [swap, setSwap] = useState(false)
  const [q, setQ] = useState('')
  const all = useMemo(() => Object.values(entities), [entities])
  const found = q.trim() ? searchEntities(all, q.trim(), () => []).filter((x) => x.entity_id !== entity).slice(0, 8) : []
  return (
    <div className="flex flex-col gap-1.5">
      <span className={ui.label}>Entity</span>
      <div className="flex items-center gap-3 rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border-strong)] bg-[var(--t-raised)] px-3 py-2">
        <span className="w-10 shrink-0 text-center font-[family-name:var(--t-font)] text-[15px] font-semibold text-[var(--t-text)]" aria-hidden>
          {icon ?? asciiIcon(entity, e)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14.5px] text-[var(--t-text)]">{ha}</span>
          <span className="block truncate text-[12.5px] text-[var(--t-muted)]">
            {e ? entityKind(e).label : 'not found'} · <span className="font-[family-name:var(--t-font)]">{entity}</span>
          </span>
        </span>
        <span className={cn('t-raw hidden shrink-0 font-[family-name:var(--t-font)] text-[13px] sm:block', v.tone)}>{v.text}</span>
        {onEntity && (
          <button type="button" className={ui.btn} onClick={() => setSwap(!swap)} aria-expanded={swap}>
            {swap ? 'Keep' : 'Change'}
          </button>
        )}
      </div>
      {note && <span className={ui.hint}>{note}</span>}
      {swap && onEntity && (
        <div className="flex flex-col gap-1">
          <input autoFocus value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Search for another entity" aria-label="Search for another entity" className={cn(ui.input, 'h-10 w-full')} />
          {found.map((x) => (
            <button
              key={x.entity_id}
              type="button"
              onClick={() => {
                onEntity(x.entity_id)
                setSwap(false)
                setQ('')
              }}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]"
            >
              <span className="min-w-0 flex-1 truncate text-[14px] text-[var(--t-text)]">{String(x.attributes.friendly_name ?? x.entity_id)}</span>
              <span className="truncate font-[family-name:var(--t-font)] text-[12.5px] text-[var(--t-muted)]">{x.entity_id}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
