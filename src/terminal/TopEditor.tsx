// The dock's visual editor: drag items and groups by their grip, "+ add" searches all entities
// and drops the pick into that group, click a group title to rename it, × removes. Used inside the
// pane (its edit button) and in Settings → Top pane. Saved in this browser only.
import { Switch } from './Switch'
import { CollectionPicker, EditingBar, barAction } from './CollectionPicker'
import Fuse from 'fuse.js'
import { LiveInput } from './LiveInput'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Eye, EyeOff, GripVertical, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { useMemo, useState, type DragEvent, type ReactNode } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { T } from './theme'
import { DiscoverDock } from './AccessSettings'
import { choiceLabel, shortChoice, useDockChoices } from './topLayout'
import { approved, controllable, defaultDockName, defaultExtras, entityKind, formatValue, searchEntities, shortLabel, resolveShow, extraKind, EXTRA_SEPS, showOptions, useDockExtras, useDockStyles, useTopLayout, type DockStyle, type TopGroup } from './topLayout'
import { ui } from './settingsUi'
import { ROW } from './CardSection'
import { GroupReadingEditor } from './GroupReading'
import { APP_ITEMS } from './wallStore'
import { CHIPS, LISTED } from './entityChips'
import { EntityBlock } from './EntityBlock'
import { DockItemPreview } from './Top'

type Drag = { kind: 'item'; id: string } | { kind: 'group'; id: string } | null
type Over = { kind: 'item'; group: string; index: number } | { kind: 'group'; index: number } | null

const icon = ui.icon
const input = `min-w-0 ${ui.input}`
const line = 'pointer-events-none h-0.5 rounded-full bg-[var(--t-cyan)]'

export function TopEditor({ onDone }: { onDone?: () => void }) {
  const groups = useTopLayout((s) => s.groups)
  const st = useTopLayout()
  const [drag, setDrag] = useState<Drag>(null)
  const [over, setOver] = useState<Over>(null)
  const [adding, setAdding] = useState<string | null>(null)
  const [newGroup, setNewGroup] = useState('')
  // Sections start folded (user 2026-11-21): their names and counts first; open one to change it.
  const [openG, setOpenG] = useState<string[]>([])
  const flipG = (id: string) => setOpenG((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))

  const end = () => {
    setDrag(null)
    setOver(null)
  }
  const drop = (e: DragEvent) => {
    e.preventDefault()
    if (drag?.kind === 'item' && over?.kind === 'item') st.place(drag.id, over.group, over.index)
    if (drag?.kind === 'group' && over?.kind === 'group') st.placeGroup(drag.id, over.index)
    end()
  }
  const start = (e: DragEvent, d: NonNullable<Drag>) => {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', d.id) // Firefox needs data to start a drag
    setDrag(d)
  }
  /** Over an item row: before or after it, by which half the pointer is in. */
  const overItem = (e: DragEvent, group: string, index: number) => {
    if (drag?.kind !== 'item') return
    e.preventDefault()
    e.stopPropagation()
    const r = e.currentTarget.getBoundingClientRect()
    const i = e.clientY > r.top + r.height / 2 ? index + 1 : index
    if (over?.kind !== 'item' || over.group !== group || over.index !== i) setOver({ kind: 'item', group, index: i })
  }
  const overGroup = (e: DragEvent, gi: number, g: TopGroup) => {
    if (!drag) return
    e.preventDefault()
    if (drag.kind === 'item') {
      // Empty space in a group: drop at its end.
      if (over?.kind !== 'item' || over.group !== g.id) setOver({ kind: 'item', group: g.id, index: g.items.length })
      return
    }
    const r = e.currentTarget.getBoundingClientRect()
    const i = e.clientY > r.top + r.height / 2 ? gi + 1 : gi
    if (over?.kind !== 'group' || over.index !== i) setOver({ kind: 'group', index: i })
  }

  return (
    <div className="flex flex-col gap-4" onDragEnd={end}>
      <DockPicker />
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h3 className={ui.h3}>Sections and what’s in them</h3>
          <p className={cn(ui.help, 'mt-0.5')}>Open a section to see and change what’s in it. Drag the ⠿ handle to move things; click a section’s name to rename it, and an item to change its name, how it shows and its buttons.</p>
        </div>
        <button type="button" className={ui.btn} onClick={() => setOpenG(openG.length === groups.length ? [] : groups.map((g) => g.id))}>
          {openG.length === groups.length ? 'Collapse all' : 'Expand all'}
        </button>
        {onDone && (
          <button type="button" onClick={onDone} className="rounded-[var(--t-radius)] bg-[var(--t-sel)] px-3 py-1 text-[var(--t-text)] outline-none hover:bg-[var(--t-hover)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]">
            done
          </button>
        )}
      </div>

      {groups.map((g, gi) => (
        <div key={g.id}>
          {over?.kind === 'group' && over.index === gi && <div className={cn(line, 'mb-1')} />}
          <section
            onDragOver={(e) => overGroup(e, gi, g)}
            onDrop={drop}
            className={cn(ui.panel, 'p-3 transition-colors', drag?.kind === 'item' && over?.kind === 'item' && over.group === g.id && 'border-[var(--t-cyan)]', drag?.kind === 'group' && drag.id === g.id && 'opacity-40')}
          >
            <header className={cn('flex items-center gap-1', openG.includes(g.id) && 'pb-2')}>
              <button type="button" className={icon} onClick={() => flipG(g.id)} aria-expanded={openG.includes(g.id)} aria-label={`${openG.includes(g.id) ? 'Fold' : 'Open'} ${g.title}`}>
                <ChevronRight className={cn('size-4 transition-transform', openG.includes(g.id) && 'rotate-90')} />
              </button>
              <span draggable onDragStart={(e) => start(e, { kind: 'group', id: g.id })} title="drag to move the group" className={cn(icon, 'cursor-grab active:cursor-grabbing')}>
                <GripVertical className="size-4" />
              </span>
              <input
                key={g.title}
                defaultValue={g.title}
                onBlur={(e) => e.target.value.trim() && e.target.value.trim().toLowerCase() !== g.title && st.renameGroup(g.id, e.target.value.trim())}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                aria-label={`Rename section ${g.title}`}
                className="h-9 min-w-0 flex-1 rounded-[calc(var(--t-radius)+2px)] border border-transparent bg-transparent px-2 text-[16px] font-semibold text-[var(--t-text)] capitalize outline-none hover:border-[var(--t-border)] focus:border-[var(--t-cyan)] focus:bg-[var(--t-raised)]"
              />
              <button type="button" onClick={() => flipG(g.id)} className={cn(ui.chip, 'cursor-pointer')} title={openG.includes(g.id) ? 'fold' : 'open'}>
                {g.items.length} item{g.items.length === 1 ? '' : 's'}
              </button>
              <button type="button" className={icon} disabled={gi === 0} onClick={() => st.moveGroup(g.id, -1)} aria-label={`Move ${g.title} up`} title="move section up">
                <ArrowUp className="size-4" />
              </button>
              <button type="button" className={icon} disabled={gi === groups.length - 1} onClick={() => st.moveGroup(g.id, 1)} aria-label={`Move ${g.title} down`} title="move section down">
                <ArrowDown className="size-4" />
              </button>
              <button type="button" className={cn(icon, 'hover:text-[var(--t-red)]')} onClick={() => st.removeGroup(g.id)} aria-label={`Delete section ${g.title}`} title="delete this section (its items leave the card)">
                <Trash2 className="size-4" />
              </button>
            </header>

            {openG.includes(g.id) && (
            <>
            <div className="mb-3 pl-9">
              <GroupReadingEditor group={g} />
            </div>
            <div className="flex flex-col gap-1.5">
              {g.items.map((id, ii) => (
                <div key={id}>
                  {drag?.kind === 'item' && over?.kind === 'item' && over.group === g.id && over.index === ii && <div className={line} />}
                  <ItemRow
                    id={id}
                    dragging={drag?.kind === 'item' && drag.id === id}
                    onDragStart={(e) => start(e, { kind: 'item', id })}
                    onDragOver={(e) => overItem(e, g.id, ii)}
                    onUp={ii > 0 ? () => st.nudge(id, -1) : undefined}
                    onDown={ii < g.items.length - 1 ? () => st.nudge(id, 1) : undefined}
                    onRemove={() => st.remove(id)}
                  />
                </div>
              ))}
              {drag?.kind === 'item' && over?.kind === 'item' && over.group === g.id && over.index === g.items.length && <div className={line} />}
              {!g.items.length && <div className={cn(ui.help, 'px-2 py-2')}>Empty. Drop something here, or add below.</div>}
            </div>

            {adding === g.id ? (
              <AddSearch group={g} onClose={() => setAdding(null)} />
            ) : (
              <button type="button" onClick={() => setAdding(g.id)} className={cn(ui.btn, 'mt-2')}>
                <Plus className="size-4" /> Add to {g.title}
              </button>
            )}
            </>
            )}
          </section>
        </div>
      ))}
      {over?.kind === 'group' && over.index === groups.length && <div className={line} />}

      <form
        className="flex items-center gap-2"
        onDragOver={(e) => {
          if (drag?.kind !== 'group') return
          e.preventDefault()
          setOver({ kind: 'group', index: groups.length })
        }}
        onDrop={drop}
        onSubmit={(e) => {
          e.preventDefault()
          if (!newGroup.trim()) return
          st.newGroup(newGroup.trim())
          setNewGroup('')
        }}
      >
        <input value={newGroup} onChange={(e) => setNewGroup(e.target.value)} placeholder="Name a new section, e.g. kitchen" aria-label="New section name" className={cn(input, 'w-72')} />
        <button type="submit" className={ui.primary} disabled={!newGroup.trim()}>
          <Plus className="size-4" /> Add section
        </button>
      </form>
    </div>
  )
}

/** Button styles shared by the settings editors: padded, icon + text on one line. */

function ItemRow({ id, dragging, onDragStart, onDragOver, onUp, onDown, onRemove }: { id: string; dragging: boolean; onDragStart: (e: DragEvent) => void; onDragOver: (e: DragEvent) => void; onUp?: () => void; onDown?: () => void; onRemove: () => void }) {
  const e = useHa((s) => s.entities[id])
  const haName = String(e?.attributes.friendly_name ?? id)
  const v = formatValue(e)
  const allowed = approved(id)
  const ro = controllable(id) && !allowed
  const style = useDockStyles((s) => s.styles[id] ?? 'auto')
  const label = useDockStyles((s) => s.labels[id])
  const features = useDockExtras((s) => s.extras[id]) ?? defaultExtras(id)
  const [open, setOpen] = useState(false)
  // "Shows as" comes from what Home Assistant says this entity can do (domain, colour modes, features).
  const current = resolveShow(id, e, allowed, style === 'auto' ? {} : { [id]: style })
  const shown = label ?? defaultDockName(id, e)
  return (
    <div className={cn('rounded-[calc(var(--t-radius)+2px)] border bg-[var(--t-raised)]', open ? 'border-[var(--t-cyan)]' : 'border-[var(--t-border)] hover:border-[var(--t-border-strong)] hover:bg-[var(--t-hover)]')}>
      {/* One line: your name · what HA calls it · its ID · features · state. Click to open the details. */}
      <div draggable onDragStart={onDragStart} onDragOver={onDragOver} className={cn('group flex cursor-grab items-center gap-4 px-4 py-3.5 active:cursor-grabbing', dragging && 'opacity-40')}>
        <GripVertical className="size-4 shrink-0 text-[var(--t-muted)]" />
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-w-0 flex-1 items-baseline gap-3 text-left outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]" title="click for details">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14.5px] text-[var(--t-text)]">{shown}</span>
            <span className="block truncate text-[13.5px] text-[var(--t-muted)]">
              {haName} · <span className="font-[family-name:var(--t-font)] text-[13px]">{id}</span>
            </span>
          </span>
          {features.length > 0 && <span className={ui.chip}>{features.length} button{features.length === 1 ? '' : 's'}</span>}
          <span className={ui.chip}>{ro ? 'view only' : current.label.toLowerCase()}</span>
          <span className={cn('w-[12ch] shrink-0 truncate text-right text-[13px]', v.tone)}>{v.text}</span>
          <ChevronDown className={cn('size-4 shrink-0 text-[var(--t-muted)] transition-transform', open && 'rotate-180')} />
        </button>
      </div>
      {open && (
        <div className="flex flex-col gap-5 border-t border-[var(--t-border)] px-5 py-5">
          <ItemDetails id={id} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={ui.btn} disabled={!onUp} onClick={onUp}>
              <ArrowUp className="size-3.5" /> Move up
            </button>
            <button type="button" className={ui.btn} disabled={!onDown} onClick={onDown}>
              <ArrowDown className="size-3.5" /> Move down
            </button>
            <span className="flex-1" />
            <button type="button" className={ui.danger} onClick={onRemove}>
              <Trash2 className="size-3.5" /> Remove from this card
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * One entity's options in an entities card (user 2026-11-18: laid out like the other cards' entity row editor):
 * Entity (what it is in Home Assistant, with Change when the caller can swap it), Name on the card, Shows as,
 * the colour dot, and the buttons beside it as rows. Used in the card window, on the page and in Settings.
 */
export function ItemDetails({ id, onEntity }: { id: string; onEntity?: (to: string) => void }) {
  const e = useHa((s) => s.entities[id])
  const haName = String(e?.attributes.friendly_name ?? id)
  const allowed = approved(id)
  const ro = controllable(id) && !allowed
  const style = useDockStyles((s) => s.styles[id] ?? 'auto')
  const setStyle = useDockStyles((s) => s.set)
  const label = useDockStyles((s) => s.labels[id])
  const setLabel = useDockStyles((s) => s.setLabel)
  const options = showOptions(id, e, allowed)
  const current = resolveShow(id, e, allowed, style === 'auto' ? {} : { [id]: style })
  const auto = defaultDockName(id, e)
  return (
    <div className="flex flex-col gap-6">
      <EntityBlock
        entity={id}
        onEntity={onEntity}
      />
      {/* The row exactly as the card draws it, updating as you change the options below (look only). */}
      <div className="flex flex-col gap-1.5">
        <span className={ui.label}>On the card</span>
        <div inert className="t-raw rounded-[calc(var(--t-radius)+2px)] border border-dashed border-[var(--t-border)] bg-[var(--t-pane)] px-3 py-2.5 font-[family-name:var(--t-font)] text-[length:var(--t-size)] text-[var(--t-text)]">
          <DockItemPreview entity={id} />
        </div>
      </div>
      <Field label="Name on the card" hint={`Leave it empty to use “${auto}”, from its Home Assistant name “${haName}”.`}>
        <LiveInput value={label ?? ''} onValue={(v) => setLabel(id, v)} placeholder={auto} aria-label={`Name on the card for ${haName}`} className={cn(input, 'h-10 w-full')} />
      </Field>
      <Field label="Shows as" hint={ro ? 'View only: allow control in Settings → Permissions.' : current.about.replace(/^./, (c) => c.toUpperCase()) + '.'}>
        {options.length > 1 ? (
          <span role="radiogroup" aria-label={`How ${haName} shows`} className={ui.segGroup}>
            {options.map((o) => (
              <button key={o.value} type="button" role="radio" aria-checked={o.value === current.value} onClick={() => setStyle(id, o.value as DockStyle)} className={ui.seg(o.value === current.value)}>
                {o.label}
              </button>
            ))}
          </span>
        ) : (
          <span className="font-medium">{current.label}</span>
        )}
      </Field>
      {/^(select|input_select)\./.test(id) && current.value === 'line' && <ChoicesEditor id={id} />}
      <ExtrasEditor id={id} />
    </div>
  )
}

/** A select's choices on the card: how they show (a menu, ‹ arrows ›, or buttons), your own short name for each,
 *  and the ones to leave out (user 2026-11-19). */
function ChoicesEditor({ id }: { id: string }) {
  const e = useHa((s) => s.entities[id])
  const opts = useDockChoices((s) => s.choices[id])
  const set = useDockChoices((s) => s.set)
  const all = ((e?.attributes.options as string[] | undefined) ?? []).map(String)
  const style = opts?.style ?? 'menu'
  const latest = () => useDockChoices.getState().choices[id] ?? {}
  const seg = (on: boolean) => cn('h-8 rounded-[var(--t-radius)] px-3.5 text-[13.5px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', on ? 'bg-[var(--t-sel)] font-medium text-[var(--t-text)]' : 'text-[var(--t-muted)] hover:text-[var(--t-text)]')
  return (
    <div className="flex flex-col gap-3 border-t border-[var(--t-border)] pt-5">
      <span className={ui.label}>Choices</span>
      <span role="radiogroup" aria-label="How the choices show" className={ui.segGroup}>
        {(['menu', 'arrows', 'buttons'] as const).map((v) => (
          <button key={v} type="button" role="radio" aria-checked={style === v} onClick={() => set(id, { style: v === 'menu' ? undefined : v })} className={seg(style === v)}>
            {v === 'menu' ? 'Menu ▾' : v === 'arrows' ? 'Arrows ‹ ›' : 'Buttons'}
          </button>
        ))}
      </span>
      <span className="-mt-1 text-[13px] text-[var(--t-muted)]">
        {style === 'menu' ? 'The current choice; tap it for a list of all of them.' : style === 'arrows' ? 'Step through the choices with ‹ and ›. Handy for a few, in order.' : 'Every choice as a button under the name, the current one lit. Best for a handful.'}
      </span>
      <div className="flex flex-col gap-1.5">
        {all.map((o) => {
          const hidden = !!opts?.hide?.includes(o)
          return (
            <div key={o} className={cn('flex items-center gap-2', hidden && 'opacity-50')}>
              <LiveInput
                value={opts?.names?.[o] ?? ''}
                onValue={(v) => set(id, { names: { ...(latest().names ?? {}), [o]: v } })}
                placeholder={shortChoice(o, all)}
                aria-label={`Name for ${o}`}
                title={o}
                className={cn(input, 'h-9 min-w-0 flex-1')}
              />
              <span className="hidden w-[40%] truncate text-[12.5px] text-[var(--t-muted)] sm:block" title={o}>
                {choiceLabel(o, all, opts) !== o ? o : ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  const was = latest().hide ?? []
                  const hide = hidden ? was.filter((x) => x !== o) : [...was, o]
                  set(id, { hide: hide.length ? hide : undefined })
                }}
                aria-label={hidden ? `Show ${o}` : `Hide ${o}`}
                title={hidden ? 'show this choice' : 'hide this choice on the card'}
                className={ui.icon}
              >
                {hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          )
        })}
      </div>
      <span className={ui.hint}>Leave a name empty to use the short one shown. Hidden choices stay out of the card (unless it’s the current one).</span>
    </div>
  )
}

/** A labelled setting: the name above, the control, then a short hint underneath. */
function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className={ui.label}>{label}</span>
      {children}
      {hint && <span className="text-[13px] leading-snug text-[var(--t-muted)]">{hint}</span>}
    </div>
  )
}

/** The colour dot for colour lights, and what sits beside an item (any entity: buttons press, switches toggle, the rest show their value), one row each. */
function ExtrasEditor({ id }: { id: string }) {
  const entities = useHa((s) => s.entities)
  const mine = useDockExtras((s) => s.extras[id])
  const setExtras = useDockExtras((s) => s.set)
  const noColour = useDockExtras((s) => s.noColour[id] ?? false)
  const setNoColour = useDockExtras((s) => s.setNoColour)
  const sep = useDockExtras((s) => s.seps[id] ?? '')
  const setSep = useDockExtras((s) => s.setSep)
  const list = mine ?? defaultExtras(id)
  const [adding, setAdding] = useState(false)
  const [q, setQ] = useState('')
  const all = useMemo(() => Object.values(entities).filter((x) => x.entity_id !== id), [entities, id])
  const deviceName = String(entities[id]?.attributes.friendly_name ?? '')
  // Things whose name shares a word with this device (e.g. the fan's IR buttons). Words like "light" or
  // "switch" say what it is, not which device, so they don't count.
  const GENERIC = ['light', 'lights', 'lamp', 'switch', 'sensor', 'plug', 'the', 'and', 'all', 'main']
  const words = deviceName.toLowerCase().split(/\s+/).filter((w) => w.length > 2 && !GENERIC.includes(w))
  const near = (x: (typeof all)[number]) => words.some((w) => String(x.attributes.friendly_name ?? x.entity_id).toLowerCase().split(/[^a-z0-9]+/).includes(w))
  // Suggestions: the device's own buttons first, then its other entities (same words in the name).
  const press = (x: (typeof all)[number]) => (extraKind(x.entity_id) === 'press' ? 0 : 1)
  const found = (q.trim() ? searchEntities(all, q.trim(), () => []) : all.filter(near).sort((a, b) => press(a) - press(b))).filter((x) => !list.some((l) => l.entity === x.entity_id)).slice(0, 8)
  const colourLight = id.startsWith('light.') && ((entities[id]?.attributes.supported_color_modes as string[] | undefined) ?? []).some((m) => m !== 'onoff' && m !== 'brightness')
  // Always build on what's saved right now, so quick edits never overwrite each other.
  const latest = () => useDockExtras.getState().extras[id] ?? defaultExtras(id)
  const move = (i: number, dir: -1 | 1) => {
    const next = [...latest()]
    ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
    setExtras(id, next)
  }
  return (
    <>
      {colourLight && (
        <Switch on={!noColour} onFlip={() => setNoColour(id, !noColour)} label="Colour dot" hint="A dot beside it that opens the colour picker." className="-mt-2 self-start" />
      )}
      <div className="flex flex-col gap-2 border-t border-[var(--t-border)] pt-5">
        <span className={ui.label}>Beside it</span>
        <span className="-mt-1 text-[13px] text-[var(--t-muted)]">Anything next to it on the card: a remote’s speed button, a switch, or a reading like the room’s temperature. Buttons press, switches toggle, the rest show their value.</span>
        {list.map((x, i) => {
          const be = entities[x.entity]
          const ha = String(be?.attributes.friendly_name ?? x.entity)
          return (
            <div key={x.entity} className={ROW}>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <LiveInput
                  value={x.label}
                  onValue={(v) => setExtras(id, latest().map((l) => (l.entity === x.entity ? { ...l, label: v.trim() ? v : l.label } : l)))}
                  placeholder={ha}
                  aria-label={`Name for ${ha}`}
                  title="the name on the card"
                  className={cn(input, 'h-9 w-full')}
                />
                <span className="truncate px-1 text-[12.5px] text-[var(--t-muted)]">
                  {extraKind(x.entity) === 'press' ? 'presses' : extraKind(x.entity) === 'toggle' ? 'switches' : 'shows'} {ha} · <span className="font-[family-name:var(--t-font)]">{x.entity}</span>
                </span>
              </span>
              <span className="flex shrink-0 items-center self-start pt-0.5">
                <button type="button" className={ui.icon} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${x.label} earlier`}>
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" className={ui.icon} disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${x.label} later`}>
                  <ArrowDown className="size-4" />
                </button>
                <button type="button" className={cn(ui.icon, 'hover:text-[var(--t-red)]')} onClick={() => setExtras(id, latest().filter((l) => l.entity !== x.entity))} aria-label={`Remove ${x.label}`}>
                  <X className="size-4" />
                </button>
              </span>
            </div>
          )
        })}
        {list.length > 1 && (
          <div className="flex flex-col gap-1.5 py-1">
            <span className={ui.label}>Between them</span>
            <span role="radiogroup" aria-label="Separator between the things beside it" className={ui.segGroup}>
              {EXTRA_SEPS.map((x) => (
                <button key={x || 'none'} type="button" role="radio" aria-checked={sep === x} onClick={() => setSep(id, x)} className={ui.seg(sep === x)}>
                  {x || 'space'}
                </button>
              ))}
            </span>
          </div>
        )}
        {adding ? (
          <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--t-cyan)] bg-[var(--t-surface)] p-3">
            <div className="flex items-center gap-2">
              <input autoFocus value={q} onChange={(ev) => setQ(ev.target.value)} onKeyDown={(ev) => ev.key === 'Escape' && (ev.stopPropagation(), setAdding(false))} placeholder="Search: a button, switch, sensor…" spellCheck={false} aria-label="Find something to put beside it" className={cn(input, 'h-10 min-w-0 flex-1')} />
              <button type="button" className={ui.icon} onClick={() => (setAdding(false), setQ(''))} aria-label="Cancel">
                <X className="size-4" />
              </button>
            </div>
            {!q.trim() && found.length > 0 && <span className="px-1 text-[12.5px] text-[var(--t-muted)]">Things that look like they belong to {deviceName || 'it'}:</span>}
            {found.map((x) => (
              <button
                key={x.entity_id}
                type="button"
                onClick={() => {
                  setExtras(id, [...latest(), { entity: x.entity_id, label: shortLabel(String(x.attributes.friendly_name ?? x.entity_id), deviceName) }])
                  setQ('')
                  setAdding(false)
                }}
                className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-hover)]"
              >
                <Plus className="size-4 shrink-0 text-[var(--t-muted)]" />
                <span className="min-w-0 flex-1 truncate text-[14px] text-[var(--t-text)]">{String(x.attributes.friendly_name ?? x.entity_id)}</span>
                <span className="truncate font-[family-name:var(--t-font)] text-[12.5px] text-[var(--t-muted)]">{x.entity_id}</span>
              </button>
            ))}
            {!found.length && <span className="px-1 text-[13px] text-[var(--t-muted)]">{q.trim() ? 'Nothing matches.' : 'Type to find a button, switch or sensor.'}</span>}
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex h-10 w-fit items-center gap-2 rounded-[var(--t-radius)] border border-dashed border-[var(--t-border-strong)] px-3.5 text-[14px] text-[var(--t-text)] outline-none hover:border-[var(--t-cyan)] hover:text-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
            <Plus className="size-4" /> Add something
          </button>
        )}
      </div>
    </>
  )
}

/** "+ add" in a group: filter by type and/or type to search (name, ID or type); click to add here. */

function AddSearch({ group, onClose }: { group: TopGroup; onClose: () => void }) {
  const entities = useHa((s) => s.entities)
  const add = useTopLayout((s) => s.add)
  const groups = useTopLayout((s) => s.groups)
  const [q, setQ] = useState('')
  const [chip, setChip] = useState('all')
  // The wall-screen controls ("Screen") sit alongside your HA entities as app.* items.
  const all = useMemo(() => [...Object.values(entities), ...APP_ITEMS.map((x) => ({ entity_id: x.id, state: '', attributes: { friendly_name: x.name }, last_changed: '', last_updated: '', context: { id: '', parent_id: null, user_id: null } }) as unknown as (typeof entities)[string])], [entities])
  const pool = useMemo(() => {
    const c = CHIPS.find((x) => x.id === chip)!
    return c.id === 'all' ? all : c.id === 'other' ? all.filter((e) => !LISTED.includes(e.entity_id.split('.')[0])) : all.filter((e) => c.domains.includes(e.entity_id.split('.')[0]))
  }, [all, chip])
  const fuse = useMemo(() => new Fuse(pool, { keys: ['entity_id', 'attributes.friendly_name'], threshold: 0.3, ignoreLocation: true }), [pool])
  const shown = new Set(groups.flatMap((g) => g.items))
  // A type chip with no words lists that type (by name); words search inside it.
  const matches = q.trim() ? searchEntities(pool, q.trim(), (x) => fuse.search(x).map((r) => r.item)) : chip === 'all' ? [] : [...pool].sort((x, y) => String(x.attributes.friendly_name ?? x.entity_id).localeCompare(String(y.attributes.friendly_name ?? y.entity_id)))
  const found = matches.slice(0, 12)
  const count = (c: (typeof CHIPS)[number]) => (c.id === 'all' ? all.length : c.id === 'other' ? all.filter((e) => !LISTED.includes(e.entity_id.split('.')[0])).length : all.filter((e) => c.domains.includes(e.entity_id.split('.')[0])).length)

  return (
    <div className="mt-2 flex flex-col gap-2 rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-cyan)] bg-[var(--t-raised)] p-3">
      <div className="flex items-center gap-2">
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose()
            if (e.key === 'Enter' && found[0]) {
              add(found[0].entity_id, group.id)
              setQ('')
            }
          }}
          placeholder={`Search to add to ${group.title}: a name, ID or type (battery, temperature…)`}
          spellCheck={false}
          aria-label={`Search entities to add to ${group.title}`}
          className={cn(input, 'flex-1')}
        />
        <button type="button" className={icon} onClick={onClose} aria-label="Close search">
          <X className="size-3.5" />
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Entity type">
        {CHIPS.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={chip === c.id}
            onClick={() => setChip(c.id)}
            className={cn('h-8 rounded-full border px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', chip === c.id ? 'border-[var(--t-cyan)] bg-[var(--t-sel)] text-[var(--t-text)]' : 'border-[var(--t-border-strong)] text-[var(--t-muted)] hover:text-[var(--t-text)]')}
          >
            {c.label} <span className="text-[var(--t-muted)]">{count(c)}</span>
          </button>
        ))}
      </div>
      <div className="flex max-h-80 flex-col overflow-y-auto">
        {found.map((e) => {
          const here = group.items.includes(e.entity_id)
          const elsewhere = !here && shown.has(e.entity_id)
          const v = formatValue(e)
          const k = entityKind(e)
          const ro = controllable(e.entity_id) && !approved(e.entity_id)
          return (
            <button
              key={e.entity_id}
              type="button"
              disabled={here}
              onClick={() => add(e.entity_id, group.id)}
              className="flex w-full items-center gap-3 rounded-[var(--t-radius)] px-3 py-2.5 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-hover)] disabled:opacity-50"
              title={elsewhere ? 'already in another section: this moves it here' : e.entity_id}
            >
              <Plus className={cn('size-3 shrink-0', here ? 'text-[var(--t-green)]' : 'text-[var(--t-cyan)]')} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[var(--t-text)]">{String(e.attributes.friendly_name ?? e.entity_id)}</span>
                <span className="block truncate text-[13.5px] text-[var(--t-muted)]">
                  <span className="text-[var(--t-violet)]">{k.label}</span>
                  {ro && ' · read-only'} · {e.entity_id}
                </span>
              </span>
              <span className={cn('max-w-[12ch] shrink-0 truncate text-[13px]', v.tone)}>{here ? 'added' : elsewhere ? 'move here' : v.text}</span>
            </button>
          )
        })}
        {matches.length > found.length && <div className={cn(T.dim, 'px-1.5 py-0.5 text-[13px]')}>{matches.length - found.length} more · type to narrow</div>}
        {q.trim() && !found.length && <div className={cn(T.dim, 'px-1.5 py-0.5 text-[13px]')}>no match</div>}
        {!q.trim() && chip === 'all' && <div className={cn(T.dim, 'px-1.5 py-0.5 text-[13px]')}>pick a type or type to search {all.length} entities · enter adds the first · esc closes</div>}
      </div>
    </div>
  )
}

/**
 * Which entities card you're editing, or making a new one (user 2026-11-21: "it's not clear if you're building a
 * new one or clicking between existing ones"): your cards as tiles, a dashed "+ New entities card" tile that opens
 * its own panel (a name, or build one from your rooms), then an "Editing <name>" bar with rename, Reset and Delete.
 */
export function DockPicker() {
  const docks = useTopLayout((s) => s.docks)
  const active = useTopLayout((s) => s.active)
  const st = useTopLayout()
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const current = docks.find((d) => d.id === active)
  const count = (d: (typeof docks)[number]) => {
    const items = d.groups.reduce((n, g) => n + g.items.length, 0)
    return `${d.groups.length} section${d.groups.length === 1 ? '' : 's'} · ${items} item${items === 1 ? '' : 's'}`
  }
  return (
    <div className="flex flex-col gap-4">
      <CollectionPicker
        label="Your entities cards"
        items={docks.map((d) => ({ id: d.id, name: d.name, short: d.groups.reduce((n, g) => n + g.items.length, 0), meta: count(d), dot: 'var(--t-cyan)' }))}
        active={active}
        onPick={(id) => {
          st.switchDock(id)
          setCreating(false)
        }}
        newLabel="New entities card"
        creating={creating}
        onNew={() => setCreating(true)}
        onCancelNew={() => setCreating(false)}
        newPanel={
          <>
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(ev) => {
                ev.preventDefault()
                if (!name.trim()) return
                st.addDock(name.trim())
                setName('')
                setCreating(false)
              }}
            >
              <input autoFocus value={name} onChange={(ev) => setName(ev.target.value)} placeholder="Name, e.g. security" aria-label="New card name" className={cn(input, 'w-64')} />
              <button type="submit" className={ui.primary} disabled={!name.trim()}>
                <Plus className="size-4" /> Create empty card
              </button>
            </form>
            <div className="flex flex-wrap items-center gap-3 border-t border-[var(--t-border)] pt-4">
              <span className="text-[var(--t-muted)]">or start from your home:</span>
              <DiscoverDock />
            </div>
          </>
        }
      />
      {current && !creating && (
        <EditingBar
          name={current.name}
          onRename={(n) => st.renameDock(current.id, n)}
          meta={count(current)}
          hint="put it on a view with the pencil, then Add"
          actions={
            <>
              <button type="button" onClick={st.reset} title="back to the original layout" className={barAction}>
                <RotateCcw className="size-3.5" /> Reset
              </button>
              {docks.length > 1 && (
                <button type="button" className={cn(barAction, 'hover:text-[var(--t-red)]')} onClick={() => st.removeDock(current.id)}>
                  <Trash2 className="size-3.5" /> Delete
                </button>
              )}
            </>
          }
        />
      )}
    </div>
  )
}
