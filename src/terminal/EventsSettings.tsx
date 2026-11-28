// Settings → Events logs: any number of logs, each with its own stream (where changes come from, which
// types, what to hide). Each says where it's shown; side columns and views pick a log by name.
import Fuse from 'fuse.js'
import { Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { SOURCE_ABOUT, SOURCE_LABEL, matches, useEvents, type EventLog, type EventSource } from './eventsStore'
import { entityKind, searchEntities } from './topLayout'
import { ui } from './settingsUi'
import { useShownIn } from './eventsShown'
import { CollectionPicker, EditingBar, barAction } from './CollectionPicker'

const SECTION = ui.label
const field = `min-w-0 ${ui.input}`
const on = 'border-[var(--t-cyan)] bg-[var(--t-sel)] text-[var(--t-text)]'
const TYPES = ['light', 'switch', 'fan', 'input_boolean', 'binary_sensor', 'sensor', 'media_player', 'scene', 'climate', 'cover', 'lock', 'person', 'update']

/**
 * Settings → Events logs (user 2026-11-21: like Entities cards, make it clear whether you're picking a log or making
 * a new one): your logs as tiles, a "+ New events log" tile with its own panel, then an "Editing <name>" bar
 * (rename, where it's shown, Delete) over that log's settings.
 */
export function EventsSettings() {
  const logs = useEvents((s) => s.logs)
  const [picked, setPicked] = useState<string | null>(logs[0]?.id ?? null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const log = logs.find((l) => l.id === picked) ?? logs[0]
  return (
    // t-jump: the page's own tighter spacing (not the 3rem settings-page gap), so the tiles and the Editing bar sit together.
    <div className="t-jump flex flex-col gap-4">
      <CollectionPicker
        label="Your events logs"
        items={logs.map((l) => ({ id: l.id, name: l.name, meta: summaryOf(l), dot: 'var(--t-amber)' }))}
        active={log?.id ?? null}
        onPick={(id) => {
          setPicked(id)
          setCreating(false)
        }}
        newLabel="New events log"
        creating={creating}
        onNew={() => setCreating(true)}
        onCancelNew={() => setCreating(false)}
        newPanel={
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const id = useEvents.getState().add(name.trim() ? { name: name.trim().toLowerCase() } : {})
              setPicked(id)
              setName('')
              setCreating(false)
            }}
          >
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, e.g. doors" aria-label="New events log name" className={cn(field, 'w-64')} />
            <button type="submit" className={ui.primary}>
              <Plus className="size-4" /> Create events log
            </button>
            <span className={ui.hint}>It starts by showing changes from your entities cards; choose what it shows next.</span>
          </form>
        }
      />
      {log && !creating && <LogEditor key={log.id} log={log} isFirst={logs[0]?.id === log.id} canRemove={logs.length > 1} onRemoved={() => setPicked(null)} />}
      <div>
        <button type="button" className={ui.btn} onClick={() => useEvents.getState().reset()}>
          <RotateCcw className="size-3.5" /> Back to one log
        </button>
      </div>
    </div>
  )
}

const summaryOf = (log: EventLog) => [SOURCE_LABEL[log.source].toLowerCase(), log.source === 'picked' && `${log.entities.length} chosen`, log.domains.length && `only ${log.domains.join(', ').replace(/_/g, ' ')}`, log.exclude.length && `${log.exclude.length} hidden`].filter(Boolean).join(' · ')

function LogEditor({ log, isFirst, canRemove, onRemoved }: { log: EventLog; isFirst: boolean; canRemove: boolean; onRemoved: () => void }) {
  const where = useShownIn(log, isFirst)
  return (
    <div className="flex flex-col gap-4">
      <EditingBar
        name={log.name}
        onRename={(n) => useEvents.getState().update(log.id, { name: n.toLowerCase() })}
        meta={summaryOf(log)}
        hint={where.length ? `shown in ${where.join(', ')}` : 'not shown anywhere yet: press the pencil, then Add'}
        actions={
          canRemove && (
            <button
              type="button"
              className={cn(barAction, 'hover:text-[var(--t-red)]')}
              onClick={() => {
                useEvents.getState().remove(log.id)
                onRemoved()
              }}
            >
              <Trash2 className="size-3.5" /> Delete
            </button>
          )
        }
      />
      <div className={cn(ui.panel, 'flex flex-col gap-7 px-5 py-6')}>
        <LogFields log={log} noName />
      </div>
    </div>
  )
}

/** One log's settings: its name, where its changes come from, which types, what it hides. Used here and in an
 *  events log card's own options (card window), so both edit the same log the same way. */
/** noName: without the name field (the Editing bar above has it). */
export function LogFields({ log, noName }: { log: EventLog; noName?: boolean }) {
  const update = (p: Partial<EventLog>) => useEvents.getState().update(log.id, p)
  return (
    <>
      {!noName && (
      <label className="flex flex-col gap-1">
        <span className={SECTION}>Name</span>
        <input key={log.name} defaultValue={log.name} onBlur={(e) => e.target.value.trim() && update({ name: e.target.value.trim().toLowerCase() })} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} className={cn(field, 'w-64')} />
      </label>
      )}
      <div className="flex flex-col gap-2">
        <div className={SECTION}>Show changes from</div>
        <div className="flex flex-wrap gap-2">
          {(['cards', 'picked', 'all'] as EventSource[]).map((s) => (
            <button key={s} type="button" onClick={() => update({ source: s })} aria-pressed={log.source === s} className={cn(ui.btn, log.source === s && on)}>
              {SOURCE_LABEL[s]}
            </button>
          ))}
        </div>
        <p className={ui.hint}>{SOURCE_ABOUT[log.source]}</p>
        {log.source === 'picked' && <PickEntities chosen={log.entities} onChange={(entities) => update({ entities })} />}
      </div>
      <div className="flex flex-col gap-2">
        <div className={SECTION}>Only these types</div>
        <p className={ui.hint}>None ticked = every type.</p>
        <div className="flex flex-wrap gap-2">
          {TYPES.map((d) => {
            const ticked = log.domains.includes(d)
            return (
              <button key={d} type="button" onClick={() => update({ domains: ticked ? log.domains.filter((x) => x !== d) : [...log.domains, d] })} aria-pressed={ticked} className={cn(ui.btn, 'py-1', ticked && on)}>
                {d.replace(/_/g, ' ')}
              </button>
            )
          })}
        </div>
      </div>
      <HideEditor log={log} update={update} />
    </>
  )
}

function HideEditor({ log, update }: { log: EventLog; update: (p: Partial<EventLog>) => void }) {
  const entities = useHa((s) => s.entities)
  const [pattern, setPattern] = useState('')
  const hits = pattern.trim() ? Object.keys(entities).filter((id) => matches(id, pattern)).length : 0
  return (
    <div className="flex flex-col gap-2">
      <div className={SECTION}>Hide</div>
      <p className={ui.hint}>
        Entity IDs, or patterns with <b className="text-[var(--t-text)]">*</b> like <span className="text-[var(--t-cyan)]">sensor.*_battery</span>, or a whole type like <span className="text-[var(--t-cyan)]">update</span>.
      </p>
      <div className="flex flex-wrap gap-2">
        {log.exclude.map((p) => (
          <span key={p} className="inline-flex items-center gap-1.5 rounded-[var(--t-radius)] border border-[var(--t-border-strong)] px-2.5 py-1 text-[var(--t-text)]">
            {p}
            <button type="button" onClick={() => update({ exclude: log.exclude.filter((x) => x !== p) })} aria-label={`Stop hiding ${p}`} className="text-[var(--t-dim)] outline-none hover:text-[var(--t-red)]">
              <X className="size-3" />
            </button>
          </span>
        ))}
        {!log.exclude.length && <span className="text-[12px] text-[var(--t-dim)]">nothing hidden</span>}
      </div>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!pattern.trim()) return
          update({ exclude: [...new Set([...log.exclude, pattern.trim().toLowerCase()])] })
          setPattern('')
        }}
      >
        <input value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="sensor.*_battery" spellCheck={false} aria-label="Pattern to hide" className={cn(field, 'w-64')} />
        <button type="submit" className={ui.btn} disabled={!pattern.trim()}>
          <Plus className="size-3.5" /> Hide these
        </button>
        {pattern.trim() && <span className="text-[12px] text-[var(--t-dim)]">matches {hits} entit{hits === 1 ? 'y' : 'ies'}</span>}
      </form>
    </div>
  )
}

/** Search your Home Assistant and tick entities into chips. */
function PickEntities({ chosen, onChange }: { chosen: string[]; onChange: (ids: string[]) => void }) {
  const entities = useHa((s) => s.entities)
  const [q, setQ] = useState('')
  const pool = Object.values(entities)
  const found = q.trim() ? searchEntities(pool, q.trim(), (x) => new Fuse(pool, { keys: ['entity_id', 'attributes.friendly_name'], threshold: 0.3, ignoreLocation: true }).search(x).map((r) => r.item)).slice(0, 10) : []
  const name = (id: string) => String(entities[id]?.attributes.friendly_name ?? id)
  return (
    <div className="flex flex-col gap-2 rounded-[var(--t-radius)] border border-[var(--t-border)] p-2">
      <div className="flex flex-wrap gap-1.5">
        {chosen.map((id) => (
          <button key={id} type="button" onClick={() => onChange(chosen.filter((x) => x !== id))} aria-label={`Remove ${name(id)}`} className="inline-flex items-center gap-1 rounded-full border border-[var(--t-cyan)] px-2 py-0.5 text-[12px] text-[var(--t-text)] outline-none hover:border-[var(--t-red)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]">
            {name(id)} <X className="size-3" />
          </button>
        ))}
        {!chosen.length && <span className="text-[12px] text-[var(--t-dim)]">nothing chosen yet: search below</span>}
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="search: front door, motion, kettle…" spellCheck={false} aria-label="Search entities to add" className={field} />
      {found.map((e) => {
        const ticked = chosen.includes(e.entity_id)
        return (
          <button key={e.entity_id} type="button" aria-pressed={ticked} onClick={() => onChange(ticked ? chosen.filter((x) => x !== e.entity_id) : [...chosen, e.entity_id])} className={cn('flex items-center gap-2 rounded-[var(--t-radius)] px-1.5 py-1 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-hover)]', ticked && 'bg-[var(--t-sel)]')}>
            <span className={cn('grid size-3.5 shrink-0 place-items-center rounded-sm border text-[10px] leading-none', ticked ? 'border-[var(--t-cyan)] bg-[var(--t-cyan)] text-[var(--t-bg)]' : 'border-[var(--t-border-strong)]')}>{ticked ? '✓' : ''}</span>
            <span className="min-w-0 flex-1 truncate">
              <span className="text-[var(--t-text)]">{String(e.attributes.friendly_name ?? e.entity_id)}</span> <span className="text-[11px] text-[var(--t-dim)]">{entityKind(e).label} · {e.entity_id}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
