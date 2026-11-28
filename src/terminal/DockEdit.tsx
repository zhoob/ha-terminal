// Building an entities card on the page (user 2026-11-16: "an edit toggle and build the dashboard from the
// GUI"). While a view is in edit mode (the pencil on the views bar) every entities card on it shows its
// groups with drag handles, + to add entities (a big, clean picker), a gear for each item's and group's
// settings, × to remove (with Undo) and "Add group". Nothing here acts on devices: items are drawn inert.
import { EDIT_TOOL, EDIT_TOOL_REMOVE } from './editUi'
import Fuse from 'fuse.js'
import type { EntitiesLook } from './dockLook'
import { asciiIcon } from './glanceIcons'
import type { HassEntity } from 'home-assistant-js-websocket'
import { Check, GripVertical, Plus, Search, Settings2, Trash2, X, FolderOpen } from 'lucide-react'
import { useEffect, useMemo, useState, type DragEvent, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { readRegistries, type Registries } from './areaNames'
import { GroupReadingEditor, HeadingReadings } from './GroupReading'
import { PageModal } from './PageModal'
import { ui } from './settingsUi'
import { T } from './theme'
import { CHIPS, LISTED } from './entityChips'
import { ItemDetails } from './TopEditor'
import { approved, controllable, defaultDockName, entityKind, formatValue, groupId, resolveShow, searchEntities, swapItem, useDockStyles, useTopLayout, type TopGroup } from './topLayout'
import { APP_ITEMS } from './wallStore'

const NONE: TopGroup[] = []

// --- pure edits on a card's groups
const without = (gs: TopGroup[], ids: string[]) => gs.map((g) => ({ ...g, items: g.items.filter((i) => !ids.includes(i)) }))
const addTo = (gs: TopGroup[], group: string, ids: string[]) => without(gs, ids).map((g) => (g.id === group ? { ...g, items: [...g.items, ...ids] } : g))
function placeItem(gs: TopGroup[], id: string, group: string, index: number) {
  const from = gs.find((g) => g.items.includes(id))
  const fromIndex = from ? from.items.indexOf(id) : -1
  const at = from?.id === group && fromIndex < index ? index - 1 : index
  return without(gs, [id]).map((g) => (g.id === group ? { ...g, items: [...g.items.slice(0, at), id, ...g.items.slice(at)] } : g))
}
function placeGroup(gs: TopGroup[], id: string, index: number) {
  const from = gs.findIndex((g) => g.id === id)
  if (from < 0) return gs
  const rest = gs.filter((g) => g.id !== id)
  const at = from < index ? index - 1 : index
  return [...rest.slice(0, at), gs[from], ...rest.slice(at)]
}

/** Remove something from an entities card, with an Undo toast that puts every card back as it was. */
function withUndo(what: string, fn: () => void) {
  const before = useTopLayout.getState().docks
  fn()
  toast(`Removed ${what}`, { duration: 8000, action: { label: 'Undo', onClick: () => useTopLayout.getState().restoreDocks(before) } })
}

// --- HA areas for the picker (read-only registry calls, read once; without admin rights we group by type)
let regPromise: Promise<Registries | null> | null = null
function useAreas() {
  const conn = useHa((s) => s.connection)
  const [reg, setReg] = useState<Registries | null>(null)
  useEffect(() => {
    if (!conn) return
    regPromise ??= readRegistries(conn).catch(() => null)
    let alive = true
    void regPromise.then((r) => alive && setReg(r))
    return () => {
      alive = false
    }
  }, [conn])
  return useMemo(() => {
    if (!reg) return null
    const areaName = new Map(reg.areas.map((a) => [a.area_id, a.name]))
    const devArea = new Map(reg.devices.map((d) => [d.id, d.area_id]))
    const area = new Map<string, string>()
    const tucked = new Set<string>()
    for (const e of reg.ents) {
      const a = e.area_id ?? (e.device_id ? devArea.get(e.device_id) : null)
      if (a && areaName.has(a)) area.set(e.entity_id, areaName.get(a)!)
      if (e.hidden_by || e.disabled_by || e.entity_category) tucked.add(e.entity_id)
    }
    return { area, tucked }
  }, [reg])
}

const nameOf = (e: HassEntity) => String(e.attributes.friendly_name ?? e.entity_id)
const appEntities = () => APP_ITEMS.map((x) => ({ entity_id: x.id, state: '', attributes: { friendly_name: x.name }, last_changed: '', last_updated: '', context: { id: '', parent_id: null, user_id: null } }) as unknown as HassEntity)
const SHOW_MAX = 400

/** The big "add entities" window: search, type chips, everything grouped by area; tick several, then Add. */
export function AddEntities({ dock, group, onClose }: { dock: string; group: TopGroup; onClose: () => void }) {
  const entities = useHa((s) => s.entities)
  const docks = useTopLayout((s) => s.docks)
  const editDock = useTopLayout((s) => s.editDock)
  const groups = docks.find((d) => d.id === dock)?.groups ?? NONE
  const areas = useAreas()
  const [q, setQ] = useState('')
  const [chip, setChip] = useState('all')
  const [picked, setPicked] = useState<string[]>([])
  const [everything, setEverything] = useState(false)

  const all = useMemo(() => [...Object.values(entities), ...appEntities()], [entities])
  const visible = useMemo(() => (everything || !areas ? all : all.filter((e) => !areas.tucked.has(e.entity_id))), [all, areas, everything])
  const inChip = (e: HassEntity, id: string) => {
    const c = CHIPS.find((x) => x.id === id)!
    const d = e.entity_id.split('.')[0]
    return c.id === 'all' || (c.id === 'other' ? !LISTED.includes(d) : c.domains.includes(d))
  }
  const pool = useMemo(() => visible.filter((e) => inChip(e, chip)), [visible, chip])
  const fuse = useMemo(() => new Fuse(pool, { keys: ['entity_id', 'attributes.friendly_name'], threshold: 0.3, ignoreLocation: true }), [pool])
  const areaOf = (id: string) => (id.startsWith('app.') ? 'This screen' : areas?.area.get(id))
  const words = q.trim().toLowerCase()
  const found = useMemo(() => {
    if (!words) return [...pool].sort((a, b) => nameOf(a).localeCompare(nameOf(b)))
    const hits = searchEntities(pool, words, (x) => fuse.search(x).map((r) => r.item))
    const seen = new Set(hits.map((e) => e.entity_id))
    // A room's name finds everything in it.
    const inArea = pool.filter((e) => !seen.has(e.entity_id) && (areaOf(e.entity_id) ?? '').toLowerCase().includes(words))
    return [...hits, ...inArea]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool, words, fuse, areas])
  const shown = found.slice(0, SHOW_MAX)

  // Sections: by area (or by type when areas can't be read). A search keeps its ranking in one list.
  const sections = useMemo(() => {
    if (words) return [{ title: `${found.length} found`, items: shown }]
    const by = new Map<string, HassEntity[]>()
    for (const e of shown) {
      const k = areas ? (areaOf(e.entity_id) ?? 'No area') : entityKind(e).label
      by.set(k, [...(by.get(k) ?? []), e])
    }
    // The room that matches the group's name comes first ("living" → Living Room), No area last.
    const g = group.title.toLowerCase()
    const rank = (t: string) => (t === 'No area' ? 2 : t.toLowerCase().includes(g) || g.includes(t.toLowerCase()) ? 0 : 1)
    return [...by.entries()].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b)).map(([title, items]) => ({ title, items }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, words, areas])

  const where = new Map(groups.flatMap((g) => g.items.map((i) => [i, g] as const)))
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const add = () => {
    if (!picked.length) return
    editDock(dock, (gs) => addTo(gs, group.id, picked))
    toast(`Added ${picked.length} to ${group.title}`)
    onClose()
  }
  const hiddenCount = areas ? all.filter((e) => areas.tucked.has(e.entity_id)).length : 0

  return createPortal(
    <div className="t-settings-host fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        data-card-size-menu
        role="dialog"
        aria-modal
        aria-label={`Add entities to ${group.title}`}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          e.stopPropagation()
          onClose()
        }}
        className="t-settings flex h-[min(820px,92vh)] w-[min(980px,100%)] flex-col overflow-hidden rounded-[calc(var(--t-radius)+4px)] border border-[var(--t-border-strong)] bg-[var(--t-pane)] font-sans text-[14.5px] text-[var(--t-text)] shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
      >
        <div className="flex items-start gap-4 px-8 pt-7 pb-5">
          <div className="min-w-0 flex-1">
            <h2 className="text-[22px] font-semibold">
              Add to <span className="text-[var(--t-cyan)]">{group.title}</span>
            </h2>
            <p className={ui.help}>Tick what you want on the card, then Add. Search by name, room, ID or type.</p>
          </div>
          <button type="button" className={ui.icon} onClick={onClose} aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="flex flex-col gap-4 px-8 pb-5">
          <label className="relative block">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-[var(--t-muted)]" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: kitchen, temperature, front door…" spellCheck={false} aria-label="Search entities" className={cn(ui.input, 'h-12 w-full pl-12 text-[16px]')} />
          </label>
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Entity type">
            {CHIPS.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={chip === c.id} onClick={() => setChip(c.id)} className={cn('h-9 rounded-full border-2 px-4 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', chip === c.id ? 'border-[var(--t-cyan)] bg-[var(--t-sel)] font-semibold' : 'border-[var(--t-border)] bg-[var(--t-raised)] hover:bg-[var(--t-hover)]')}>
                {c.label} <span className="text-[var(--t-muted)]">{visible.filter((e) => inChip(e, c.id)).length}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto border-y border-[var(--t-border)] px-6 pb-4">
          {sections.map((s) => (
            <section key={s.title} aria-label={s.title}>
              <h3 className="sticky top-0 z-10 bg-[var(--t-pane)] px-2 pt-5 pb-2 text-[15px] font-semibold">
                {s.title} <span className="font-normal text-[var(--t-muted)]">{s.items.length}</span>
              </h3>
              <div className="flex flex-col gap-1">
                {s.items.map((e) => {
                  const id = e.entity_id
                  const here = where.get(id)?.id === group.id
                  const elsewhere = !here ? where.get(id)?.title : undefined
                  const on = picked.includes(id)
                  const v = formatValue(e)
                  const ro = controllable(id) && !approved(id)
                  return (
                    <button
                      key={id}
                      type="button"
                      role="checkbox"
                      aria-checked={on || here}
                      disabled={here}
                      onClick={() => toggle(id)}
                      className={cn('flex w-full items-center gap-4 rounded-[calc(var(--t-radius)+2px)] border-2 px-4 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)] disabled:opacity-55', on ? 'border-[var(--t-cyan)] bg-[var(--t-sel)]' : 'border-transparent hover:bg-[var(--t-hover)]')}
                    >
                      <span className={cn('grid size-6 shrink-0 place-items-center rounded-[6px] border-2', on || here ? 'border-[var(--t-cyan)] bg-[var(--t-cyan)] text-[var(--t-pane-raw)]' : 'border-[var(--t-border-strong)]')}>{(on || here) && <Check className="size-4" strokeWidth={3} />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium">{nameOf(e)}</span>
                        <span className="block truncate text-[13.5px] text-[var(--t-muted)]">
                          {entityKind(e).label}
                          {ro && ' · view only'}
                          {words && areaOf(id) && ` · ${areaOf(id)}`} · <span className="font-[family-name:var(--t-font)] text-[13px]">{id}</span>
                        </span>
                      </span>
                      {here && <span className={ui.chip}>already here</span>}
                      {elsewhere && <span className={ui.chip}>in {elsewhere} · moves here</span>}
                      <span className={cn('hidden w-[14ch] shrink-0 truncate text-right text-[14px] sm:block', v.tone)}>{v.text}</span>
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
          {!found.length && <p className={cn(ui.help, 'px-2 py-10 text-center')}>Nothing matches. Try another word or the All chip.</p>}
          {found.length > SHOW_MAX && <p className={cn(ui.help, 'px-2 py-4')}>Showing the first {SHOW_MAX}. Search to narrow it down.</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3 px-8 py-5">
          {hiddenCount > 0 && (
            <button type="button" role="switch" aria-checked={everything} onClick={() => setEverything(!everything)} className={cn(ui.btn, everything && 'border-[var(--t-cyan)]')}>
              {everything ? 'Hide' : 'Show'} {hiddenCount} hidden and diagnostic
            </button>
          )}
          <span className="flex-1 text-[var(--t-muted)]">{picked.length ? `${picked.length} ticked` : ''}</span>
          {picked.length > 0 && (
            <button type="button" className={ui.btn} onClick={() => setPicked([])}>
              Clear
            </button>
          )}
          <button type="button" className={ui.btn} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={cn(ui.primary, 'h-11 px-5 text-[15px]')} disabled={!picked.length} onClick={add}>
            <Plus className="size-4" /> Add {picked.length || ''} to {group.title}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}


function EditBtn({ label, onClick, danger, children }: { label: string; onClick: (e: MouseEvent<HTMLButtonElement>) => void; danger?: boolean; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cn(danger ? EDIT_TOOL_REMOVE : EDIT_TOOL, '[&_svg]:size-4')}>
      {children}
    </button>
  )
}

type Drag = { kind: 'item' | 'group'; id: string } | null
type Over = { kind: 'item'; group: string; index: number } | { kind: 'group'; index: number } | null
const bar = 'pointer-events-none h-0.5 rounded-full bg-[var(--t-cyan)]'

/** An entities card in edit mode. */
/** look: the card's own look (tree, file names), kept while you edit it so it doesn't jump to a plain list. */
export function DockEditor({ dock, look = {} }: { dock: string; look?: EntitiesLook }) {
  const docks = useTopLayout((s) => s.docks)
  const editDock = useTopLayout((s) => s.editDock)
  const styles = useDockStyles((s) => s.styles)
  const labels = useDockStyles((s) => s.labels)
  const entities = useHa((s) => s.entities)
  const groups = docks.find((d) => d.id === dock)?.groups ?? NONE
  const [drag, setDrag] = useState<Drag>(null)
  const [over, setOver] = useState<Over>(null)
  const [adding, setAdding] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ kind: 'item' | 'group'; id: string } | null>(null)
  const edit = (fn: (gs: TopGroup[]) => TopGroup[]) => editDock(dock, fn)
  const end = () => {
    setDrag(null)
    setOver(null)
  }
  const drop = (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (drag?.kind === 'item' && over?.kind === 'item') edit((gs) => placeItem(gs, drag.id, over.group, over.index))
    if (drag?.kind === 'group' && over?.kind === 'group') edit((gs) => placeGroup(gs, drag.id, over.index))
    end()
  }
  const lower = (e: DragEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    return e.clientY > r.top + r.height / 2 ? 1 : 0
  }
  const nameFor = (id: string) => {
    const n = labels[id] ?? defaultDockName(id, entities[id])
    return look.files ? `${n}.${id.split('.')[0]}` : n
  }
  const addGroup = () => {
    const id = groupId('new section', groups)
    edit((gs) => [...gs, { id, title: 'new section', items: [] }])
    setRenaming(id)
  }
  const rename = (g: TopGroup, title: string) => {
    if (title.trim() && title.trim() !== g.title) edit((gs) => gs.map((x) => (x.id === g.id ? { ...x, title: title.trim().toLowerCase() } : x)))
    setRenaming(null)
  }
  const addingGroup = groups.find((g) => g.id === adding)
  const menuGroup = menu?.kind === 'group' ? groups.find((g) => g.id === menu.id) : undefined

  return (
    <div className="flex flex-col gap-2.5" onDragEnd={end}>
      {groups.map((g, gi) => (
        <div
          key={g.id}
          onDragOver={(e) => {
            if (!drag) return
            e.preventDefault()
            if (drag.kind === 'group') setOver({ kind: 'group', index: gi + lower(e) })
            // An item over the group's own space (not over another item) goes to its end.
            else if (e.target === e.currentTarget) setOver({ kind: 'item', group: g.id, index: g.items.length })
          }}
          onDrop={drop}
          className={cn('rounded-[var(--t-radius)] border border-dashed border-[var(--t-border-strong)] p-1.5', drag?.kind === 'group' && drag.id === g.id && 'opacity-40')}
        >
          {over?.kind === 'group' && over.index === gi && <div className={cn(bar, 'mb-1')} />}
          <div className="flex items-center gap-1">
            <span
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move'
                e.dataTransfer.setData('text/plain', g.id)
                setDrag({ kind: 'group', id: g.id })
              }}
              title="drag to move this section"
              className="grid size-7 shrink-0 cursor-grab place-items-center text-[var(--t-muted)] active:cursor-grabbing"
            >
              <GripVertical className="size-4" />
            </span>
            {look.tree && <FolderOpen aria-hidden className="size-[1.05em] shrink-0 text-[var(--t-amber)]" strokeWidth={1.75} />}
            {renaming === g.id ? (
              <input
                autoFocus
                defaultValue={g.title}
                onFocus={(e) => e.target.select()}
                onBlur={(e) => rename(g, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                  if (e.key === 'Escape') {
                    e.stopPropagation()
                    setRenaming(null)
                  }
                }}
                aria-label={`Name of section ${g.title}`}
                className="h-7 min-w-0 flex-1 rounded-[var(--t-radius)] border border-[var(--t-cyan)] bg-[var(--t-raised)] px-2 text-[var(--t-text)] outline-none"
              />
            ) : (
              <button type="button" onClick={() => setRenaming(g.id)} title="click to rename" className={cn(T.violet, 'min-w-0 flex-1 truncate text-left outline-none hover:underline focus-visible:underline')}>
                {g.title}
              </button>
            )}
            <HeadingReadings group={g} />
            <EditBtn label={`Add entities to ${g.title}`} onClick={() => setAdding(g.id)}>
              <Plus />
            </EditBtn>
            <EditBtn label={`Settings for the ${g.title} section`} onClick={() => setMenu({ kind: 'group', id: g.id, })}>
              <Settings2 />
            </EditBtn>
            <EditBtn label={`Remove the ${g.title} section`} danger onClick={() => withUndo(`the “${g.title}” section`, () => edit((gs) => gs.filter((x) => x.id !== g.id)))}>
              <Trash2 />
            </EditBtn>
          </div>
          <div className={look.tree ? 'ml-3 border-l border-[var(--t-border)] pl-1' : undefined}>
          {g.items.map((id, i) => {
            const button = resolveShow(id, entities[id], approved(id), styles).value === 'button'
            return (
              <div key={id}>
                {over?.kind === 'item' && over.group === g.id && over.index === i && <div className={bar} />}
                <div
                  draggable
                  onDragStart={(e) => {
                    e.stopPropagation()
                    e.dataTransfer.effectAllowed = 'move'
                    e.dataTransfer.setData('text/plain', id)
                    setDrag({ kind: 'item', id })
                  }}
                  onDragOver={(e) => {
                    if (drag?.kind !== 'item') return
                    e.preventDefault()
                    e.stopPropagation()
                    setOver({ kind: 'item', group: g.id, index: i + lower(e) })
                  }}
                  onDrop={drop}
                  className={cn('flex cursor-grab items-center gap-1 rounded-[var(--t-radius)] hover:bg-[var(--t-hover)] active:cursor-grabbing', drag?.id === id && 'opacity-40')}
                >
                  <GripVertical className="size-3.5 shrink-0 text-[var(--t-muted)]" />
                  {look.tree && <span aria-hidden className={cn(T.dim, 'w-[3.5ch] shrink-0 text-center')}>{asciiIcon(id, entities[id]).slice(0, 3)}</span>}
                  {/* While editing, an item is just its name and state: easy to read in a narrow column. */}
                  <span className="flex min-w-0 flex-1 items-baseline gap-2 py-1">
                    <span className={cn('min-w-0 truncate', T.cyan)}>{nameFor(id)}</span>
                    {button && <span className={cn(T.dim, 'shrink-0 text-[0.85em]')}>button</span>}
                    <span className={cn('ml-auto shrink-0 truncate text-[0.9em]', formatValue(entities[id]).tone)}>{formatValue(entities[id]).text}</span>
                  </span>
                  <EditBtn label={`Settings for ${nameFor(id)}`} onClick={() => setMenu({ kind: 'item', id, })}>
                    <Settings2 />
                  </EditBtn>
                  <EditBtn label={`Remove ${nameFor(id)}`} danger onClick={() => withUndo(nameFor(id), () => edit((gs) => without(gs, [id])))}>
                    <X />
                  </EditBtn>
                </div>
              </div>
            )
          })}
          </div>
          {over?.kind === 'item' && over.group === g.id && over.index === g.items.length && <div className={bar} />}
          {!g.items.length && (
            <button type="button" onClick={() => setAdding(g.id)} className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-[var(--t-radius)] border border-dashed border-[var(--t-border)] py-2 text-[var(--t-muted)] hover:border-[var(--t-cyan)] hover:text-[var(--t-text)]">
              <Plus className="size-3.5" /> add entities
            </button>
          )}
        </div>
      ))}
      {over?.kind === 'group' && over.index === groups.length && <div className={bar} />}
      <button type="button" onClick={addGroup} className="flex w-full items-center justify-center gap-1.5 rounded-[var(--t-radius)] border border-dashed border-[var(--t-cyan)] py-2.5 text-[var(--t-cyan)] outline-none hover:bg-[color-mix(in_oklab,var(--t-cyan)_10%,transparent)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
        <Plus className="size-4" /> add section
      </button>

      {addingGroup && <AddEntities dock={dock} group={addingGroup} onClose={() => setAdding(null)} />}
      {menu?.kind === 'item' && (
        <PageModal
          size="md"
          label={`Settings for ${nameFor(menu.id)}`}
          title={nameFor(menu.id)}
          onClose={() => setMenu(null)}
          footer={
            <>
              <button type="button" className={ui.danger} onClick={() => (withUndo(nameFor(menu.id), () => edit((gs) => without(gs, [menu.id]))), setMenu(null))}>
                <Trash2 className="size-4" /> Remove from this card
              </button>
              <span className="flex-1" />
              <button type="button" className={ui.primary} onClick={() => setMenu(null)}>
                Done
              </button>
            </>
          }
        >
          <ItemDetails id={menu.id} onEntity={(to) => (groups.some((g) => g.items.includes(to)) ? toast(`${nameFor(to)} is already on this card`) : (edit((gs) => swapItem(gs, menu.id, to)), setMenu({ kind: 'item', id: to })))} />
        </PageModal>
      )}
      {menuGroup && (
        <PageModal
          size="md"
          label={`Settings for the ${menuGroup.title} section`}
          title={<>Section <span className="text-[var(--t-cyan)]">{menuGroup.title}</span></>}
          onClose={() => setMenu(null)}
          footer={
            <>
              <span className="flex-1" />
              <button type="button" className={ui.primary} onClick={() => setMenu(null)}>
                Done
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-6">
            <label className="flex flex-col gap-2">
              <span className="text-[13.5px] font-semibold">Name</span>
              <input key={menuGroup.title} defaultValue={menuGroup.title} onBlur={(e) => rename(menuGroup, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} className={cn(ui.input, 'h-10 w-full')} />
            </label>
            <div className="flex flex-col gap-2">
              <span className="text-[13.5px] font-semibold">Reading in the heading</span>
              <span className={ui.hint}>A value shown on the right of the section’s name, like the room’s temperature.</span>
              <GroupReadingEditor group={menuGroup} dock={dock} />
            </div>
          </div>
        </PageModal>
      )}
    </div>
  )
}
