// Settings → Alerts: every alert rule with three clear switches (Line · Sound · Popup), an add / edit
// form (pick any entity, a trigger that fits it, optional value and message), the built-in watchers,
// and the desktop-popup permission. Same rules the session uses; saved in this browser.
import { JumpPage } from './JumpPage'
import Fuse from 'fuse.js'
import { Bell, BellPlus, MessageSquare, ShieldAlert, MonitorUp, Pencil, Plus, RotateCcw, Send, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { allowPopups, deliver, describeTrigger, newRuleId, triggersFor, useAlertRules, type AlertRule, type AlertTrigger } from './alerts'
import { entityKind, searchEntities } from './topLayout'
import { ui } from './settingsUi'
import { Knob } from './Knob'

const field = `min-w-0 ${ui.input}`
const btn = ui.btn
const iconBtn = ui.icon

const TRIGGER_LABEL: Record<AlertTrigger, string> = { on: 'turns on / opens', off: 'turns off / closes', change: 'changes', above: 'goes above', below: 'goes below' }
const WAYS = [
  { key: 'line', label: 'Line', icon: MessageSquare, hint: 'a line in the session' },
  { key: 'sound', label: 'Sound', icon: Bell, hint: 'a short beep' },
  { key: 'popup', label: 'Popup', icon: MonitorUp, hint: 'a desktop notification, even when the tab is hidden' },
] as const

/** The three delivery switches, labelled so it's obvious which is which. */
function Ways({ v, set }: { v: { line: boolean; sound: boolean; popup: boolean }; set: (k: 'line' | 'sound' | 'popup', on: boolean) => void }) {
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {WAYS.map((w) => {
        const on = v[w.key]
        return (
          <button
            key={w.key}
            type="button"
            role="switch"
            aria-checked={on}
            title={w.hint}
            onClick={() => set(w.key, !on)}
            className={cn('inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', on ? 'border-[var(--t-cyan)] bg-[var(--t-sel)] text-[var(--t-text)]' : 'border-[var(--t-border)] text-[var(--t-dim)] line-through decoration-[var(--t-dim)]/50 hover:text-[var(--t-muted)]')}
          >
            <w.icon className="size-3.5" strokeWidth={1.75} />
            {w.label}
          </button>
        )
      })}
    </span>
  )
}

function Toggle({ on, set, label }: { on: boolean; set: (on: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} className="inline-flex shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]" title={on ? 'on · click to switch off' : 'off · click to switch on'}>
      <Knob on={on} />
    </button>
  )
}

export function AlertsSettings() {
  const { rules, system, patch, remove, patchSystem, reset } = useAlertRules()
  const entities = useHa((s) => s.entities)
  const [editing, setEditing] = useState<AlertRule | null>(null)
  const [perm, setPerm] = useState(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)

  const how = (
      <div className="flex flex-wrap items-center gap-3 text-[13.5px] text-[var(--t-muted)]">
        <span className="min-w-0 flex-1">
          Each alert reaches you by any of: <b className="text-[var(--t-text)]">Line</b> (in the session) · <b className="text-[var(--t-text)]">Sound</b> (a beep) · <b className="text-[var(--t-text)]">Popup</b> (a desktop notification).
        </span>
        {perm !== 'granted' && perm !== 'unsupported' && (
          <button type="button" className={btn} onClick={() => void allowPopups().then((p) => setPerm(p as NotificationPermission))}>
            <MonitorUp className="size-3" /> {perm === 'denied' ? 'Popups blocked in the browser' : 'Allow popups'}
          </button>
        )}
        {perm === 'granted' && <span className="text-[var(--t-green)]">popups allowed</span>}
        <div className="flex basis-full flex-wrap gap-2 pt-1">
          <button type="button" className={btn} onClick={() => deliver({ id: 'test', kind: 'test', level: 'warn', text: 'test alert · this is how alerts look', at: Date.now(), line: true, sound: true, popup: true })}>
            <Send className="size-3" /> Send a test (all three)
          </button>
        </div>
      </div>
  )
  const mine = (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 pb-1">
          <span className="flex-1" />
          <button type="button" className={btn} onClick={() => setEditing({ id: newRuleId(), entity: '', trigger: 'on', line: true, sound: false, popup: false, enabled: true })}>
            <Plus className="size-3" /> Add alert
          </button>
        </div>
        {editing && !rules.some((r) => r.id === editing.id) && <RuleForm rule={editing} onDone={() => setEditing(null)} />}
        {rules.map((r) => {
          const e = entities[r.entity]
          if (editing?.id === r.id) return <RuleForm key={r.id} rule={editing} onDone={() => setEditing(null)} />
          return (
            <div key={r.id} className={cn(ui.row, !r.enabled && 'opacity-55')}>
              <Toggle on={r.enabled} set={(on) => patch(r.id, { enabled: on })} label={`Alert ${r.message ?? r.entity} on or off`} />
              <span className="min-w-0 flex-1 basis-56">
                <span className="block text-[var(--t-text)]">
                  {String(e?.attributes.friendly_name ?? r.entity)} <span className="text-[var(--t-cyan)]">{describeTrigger(r, e)}</span>
                </span>
                <span className="block text-[12px] text-[var(--t-dim)]">
                  {e ? entityKind(e).label : 'entity not found'} · “{r.message || 'automatic text'}”
                </span>
              </span>
              <span className="flex items-center gap-1.5">
                <Ways v={r} set={(k, on) => patch(r.id, { [k]: on })} />
              <button type="button" className={iconBtn} onClick={() => setEditing(r)} aria-label="Edit alert">
                <Pencil className="size-4" />
              </button>
              <button type="button" className={cn(iconBtn, 'hover:text-[var(--t-red)]')} onClick={() => remove(r.id)} aria-label="Delete alert">
                <Trash2 className="size-4" />
              </button>
              </span>
            </div>
          )
        })}
        {!rules.length && !editing && <p className={ui.help}>No alerts yet. Add one to watch any entity.</p>}
      </div>
  )
  const builtIn = (
      <div className="flex flex-col gap-2">
        {system.map((s) => (
          <div key={s.id} className={cn(ui.row, !s.enabled && 'opacity-55')}>
            <Toggle on={s.enabled} set={(on) => patchSystem(s.id, { enabled: on })} label={s.label} />
            <span className="min-w-0 flex-1 basis-56 text-[var(--t-text)]">When {s.label}</span>
            <Ways v={s} set={(k, on) => patchSystem(s.id, { [k]: on })} />
          </div>
        ))}
        <div className="pt-1">
          <button type="button" className={btn} onClick={reset}>
            <RotateCcw className="size-3" /> Reset built-in alerts
          </button>
        </div>
      </div>
  )
  // One page with a sticky jump bar (user 2026-11-21: like Appearance).
  return (
    <JumpPage
      page="alerts"
      sections={[
        { id: 'mine', label: 'Your alerts', icon: BellPlus, title: 'Your alerts', help: 'Any entity: when it turns on or off, changes, or crosses a value.', body: mine },
        { id: 'builtin', label: 'Built in', icon: ShieldAlert, title: 'Built in', help: 'Read from Home Assistant: devices going offline, its own notifications, updates, low batteries and Z-Wave nodes.', body: builtIn },
        { id: 'how', label: 'How they reach you', icon: MonitorUp, title: 'How they reach you', help: 'Each alert can use any of: Line (in the session), Sound (a beep) and Popup (a desktop notification).', body: how },
      ]}
    />
  )
}

/** Add or edit one rule: entity (searchable), trigger that fits it, value for above / below, message, ways. */
function RuleForm({ rule, onDone }: { rule: AlertRule; onDone: () => void }) {
  const entities = useHa((s) => s.entities)
  const upsert = useAlertRules((s) => s.upsert)
  const [r, setR] = useState<AlertRule>(rule)
  const [q, setQ] = useState('')
  const all = useMemo(() => Object.values(entities), [entities])
  const fuse = useMemo(() => new Fuse(all, { keys: ['entity_id', 'attributes.friendly_name'], threshold: 0.3, ignoreLocation: true }), [all])
  const e = entities[r.entity]
  const triggers = triggersFor(e)
  const found = q.trim() ? searchEntities(all, q.trim(), (x) => fuse.search(x).map((m) => m.item)).slice(0, 6) : []
  const needsValue = r.trigger === 'above' || r.trigger === 'below'
  const valid = !!e && triggers.includes(r.trigger) && (!needsValue || Number.isFinite(r.value))

  return (
    <div className="my-1 flex flex-col gap-4 rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-cyan)] bg-[var(--t-raised)] p-5">
      <div className="flex flex-col gap-1">
        <span className="text-[12px] text-[var(--t-muted)]">When</span>
        {e ? (
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate">
              <span className="text-[var(--t-text)]">{String(e.attributes.friendly_name ?? r.entity)}</span> <span className="text-[11px] text-[var(--t-dim)]">{entityKind(e).label} · {r.entity}</span>
            </span>
            <button type="button" className={btn} onClick={() => setR({ ...r, entity: '' })}>
              change
            </button>
          </div>
        ) : (
          <>
            <input autoFocus value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="find an entity: door, humidity, motion, kettle…" spellCheck={false} className={field} aria-label="Find an entity" />
            {found.map((x) => (
              <button
                key={x.entity_id}
                type="button"
                onClick={() => {
                  const t = triggersFor(x)
                  setR({ ...r, entity: x.entity_id, trigger: t[0], value: t[0] === 'above' ? Math.round(Number(x.state)) : r.value })
                  setQ('')
                }}
                className="flex items-center gap-2 rounded-[var(--t-radius)] px-1.5 py-0.5 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-hover)]"
              >
                <span className="min-w-0 flex-1 truncate">
                  <span className="text-[var(--t-text)]">{String(x.attributes.friendly_name ?? x.entity_id)}</span> <span className="text-[11px] text-[var(--t-dim)]">{entityKind(x).label} · {x.entity_id}</span>
                </span>
                <span className="text-[12px] text-[var(--t-muted)]">{x.state.slice(0, 14)}</span>
              </button>
            ))}
          </>
        )}
      </div>
      {e && (
        <div className="flex flex-wrap items-center gap-2">
          <select value={r.trigger} onChange={(ev) => setR({ ...r, trigger: ev.target.value as AlertTrigger })} className={field} aria-label="Trigger">
            {triggers.map((t) => (
              <option key={t} value={t}>
                {TRIGGER_LABEL[t]}
              </option>
            ))}
          </select>
          {needsValue && (
            <span className="flex items-center gap-1">
              <input type="number" value={r.value ?? ''} onChange={(ev) => setR({ ...r, value: ev.target.value === '' ? undefined : Number(ev.target.value) })} className={cn(field, 'w-24')} aria-label="Value" />
              <span className="text-[12px] text-[var(--t-dim)]">{String(e.attributes.unit_of_measurement ?? '')} · now {e.state}</span>
            </span>
          )}
        </div>
      )}
      <input value={r.message ?? ''} onChange={(ev) => setR({ ...r, message: ev.target.value || undefined })} placeholder="message (optional, otherwise automatic)" className={field} aria-label="Message" />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-[var(--t-muted)]">Tell me by</span>
        <Ways v={r} set={(k, on) => setR({ ...r, [k]: on })} />
        <span className="flex-1" />
        <button type="button" className={btn} onClick={onDone}>
          Cancel
        </button>
        <button
          type="button"
          disabled={!valid}
          onClick={() => {
            upsert(r)
            onDone()
          }}
          className="rounded-[var(--t-radius)] bg-[var(--t-sel)] px-3 py-1 text-[var(--t-text)] outline-none hover:bg-[var(--t-hover)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)] disabled:opacity-40"
        >
          Save
        </button>
      </div>
    </div>
  )
}
