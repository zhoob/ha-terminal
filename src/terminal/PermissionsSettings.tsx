// Settings → Permissions: which devices this browser may control. Everything else is view-only.
// Your earlier approved list is the starting set; ticks add devices, unticks remove them. Saved in this
// browser; nothing in Home Assistant changes. Every action still confirms with a toast.
import { Knob } from './Knob'
import { Switch } from './Switch'
import Fuse from 'fuse.js'
import { RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CONTROL_DOMAINS, inApprovedList, isAllowed, usePermissions } from '@/ha/services'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { entityKind, formatValue, searchEntities } from './topLayout'
import { ui } from './settingsUi'

const TYPES = [
  { id: 'all', label: 'All', domains: CONTROL_DOMAINS },
  { id: 'light', label: 'Lights', domains: ['light'] },
  { id: 'switch', label: 'Switches', domains: ['switch'] },
  { id: 'fan', label: 'Fans', domains: ['fan'] },
  { id: 'toggle', label: 'Toggles', domains: ['input_boolean'] },
  { id: 'scene', label: 'Scenes', domains: ['scene'] },
  { id: 'media', label: 'Media', domains: ['media_player'] },
  { id: 'button', label: 'Buttons', domains: ['button', 'input_button'] },
  { id: 'select', label: 'Choices', domains: ['select', 'input_select'] },
]
const WHAT: Record<string, string> = { light: 'on, off, brightness, colour', switch: 'on and off', fan: 'on and off', input_boolean: 'on and off', scene: 'run it', media_player: 'play / pause, next, previous, volume, on / off', button: 'press it', input_button: 'press it', select: 'pick one of its options', input_select: 'pick one of its options' }

export function PermissionsSettings() {
  const entities = useHa((s) => s.entities)
  // Re-render on changes (isAllowed reads the store).
  usePermissions((s) => s.allow)
  usePermissions((s) => s.deny)
  const { set, reset } = usePermissions()
  const [type, setType] = useState('all')
  const [only, setOnly] = useState(false)
  const [q, setQ] = useState('')
  const all = useMemo(() => Object.values(entities).filter((e) => CONTROL_DOMAINS.includes(e.entity_id.split('.')[0])), [entities])
  const domains = TYPES.find((t) => t.id === type)!.domains
  const pool = all.filter((e) => domains.includes(e.entity_id.split('.')[0]) && (!only || isAllowed(e.entity_id)))
  const fuse = useMemo(() => new Fuse(pool, { keys: ['entity_id', 'attributes.friendly_name'], threshold: 0.3, ignoreLocation: true }), [pool])
  const list = (q.trim() ? searchEntities(pool, q.trim(), (x) => fuse.search(x).map((r) => r.item)) : [...pool].sort((a, b) => Number(isAllowed(b.entity_id)) - Number(isAllowed(a.entity_id)) || String(a.attributes.friendly_name ?? a.entity_id).localeCompare(String(b.attributes.friendly_name ?? b.entity_id)))).slice(0, 80)
  const count = all.filter((e) => isAllowed(e.entity_id)).length

  return (
    <div className="flex flex-col gap-4">
      <p className={ui.help}>
        Switch on what this dashboard may switch, dim or run. Everything else can still be <b className="text-[var(--t-text)]">seen</b>, just not controlled. Only everyday actions are possible (on, off, brightness, colour, run a scene): never settings, automations or anything admin. Saved in this browser.
      </p>
      <div className={cn(ui.panel, 'flex flex-wrap items-center gap-3 px-5 py-4')}>
        <span className="text-[16px] font-semibold text-[var(--t-text)]">
          {count} <span className="font-normal text-[var(--t-muted)]">of {all.length} devices can be controlled</span>
        </span>
        <span className="flex-1" />
        <button type="button" onClick={reset} className={ui.btn}>
          <RotateCcw className="size-4" /> Back to the original list
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {TYPES.map((t) => (
          <button key={t.id} type="button" onClick={() => setType(t.id)} aria-pressed={type === t.id} className={cn('h-8 rounded-full border px-3.5 text-[13.5px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', type === t.id ? 'border-[var(--t-cyan)] bg-[var(--t-sel)] text-[var(--t-text)]' : 'border-[var(--t-border-strong)] text-[var(--t-muted)] hover:text-[var(--t-text)]')}>
            {t.label} <span className="text-[var(--t-dim)]">{all.filter((e) => t.domains.includes(e.entity_id.split('.')[0])).length}</span>
          </button>
        ))}
        <Switch on={only} onFlip={() => setOnly(!only)} label="only show allowed" className="ml-2" />
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="search: kitchen, lamp, heater…" spellCheck={false} aria-label="Search devices" className={cn(ui.input, 'w-full max-w-md')} />
      <div className="flex flex-col gap-1">
        {list.map((e) => {
          const on = isAllowed(e.entity_id)
          const v = formatValue(e)
          const d = e.entity_id.split('.')[0]
          return (
            <div key={e.entity_id} className="flex items-center gap-4 rounded-[calc(var(--t-radius)+2px)] px-3 py-2.5 hover:bg-[var(--t-hover)]">
              <button type="button" role="switch" aria-checked={on} aria-label={`Allow control of ${String(e.attributes.friendly_name ?? e.entity_id)}`} onClick={() => set(e.entity_id, !on)} className="shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
                <Knob on={on} />
              </button>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[var(--t-text)]">
                  {String(e.attributes.friendly_name ?? e.entity_id)}
                  {inApprovedList(e.entity_id) && <span className="ml-2 text-[11px] text-[var(--t-dim)]">approved earlier</span>}
                </span>
                <span className="block truncate text-[11px] text-[var(--t-dim)]">
                  {entityKind(e).type} · {e.entity_id} · {on ? `can: ${WHAT[d]}` : 'view only'}
                </span>
              </span>
              <span className={cn('shrink-0 text-[12px]', v.tone)}>{v.text}</span>
            </div>
          )
        })}
        {!list.length && <p className={ui.help}>Nothing matches.</p>}
        {pool.length > list.length && !q && <p className={cn('px-1', ui.hint)}>{pool.length - list.length} more · search to find them</p>}
      </div>
    </div>
  )
}
