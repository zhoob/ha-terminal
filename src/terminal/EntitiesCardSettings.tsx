// The entities card's own options in the card window (user 2026-11-17), laid out like the Glance editor and
// Home Assistant's: its sections, each with its entities as rows (name, entity id, state) with a pencil,
// ↑ ↓ and ×. A row's pencil opens the entity row editor page (name, how it shows, feature buttons); a
// section's pencil opens its name and heading reading. "Add entities" opens the big search window. The card
// edits the entities card it shows (an entities card can be on several views; changes show on all of them).
import { Switch } from './Switch'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from 'lucide-react'
import { LiveInput } from './LiveInput'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { AddEntities } from './DockEdit'
import { GroupReadingEditor, HeadingReadings } from './GroupReading'
import { ui } from './settingsUi'
import { CardSection } from './CardSection'
import { ChevronRight, FolderOpen, ListTree } from 'lucide-react'
import { cardOpts } from './cardOpts'
import { SubPage } from './SubPage'
import { paneKind } from './sidePanes'
import { useTabs, type Tab, type TabView } from './tabs'
import { ItemDetails } from './TopEditor'
import { defaultDockName, extraKind, formatValue, groupId, swapItem, useDockExtras, useDockStyles, useTopLayout, type TopGroup } from './topLayout'

const label = ui.label
const swap = <T,>(a: T[], i: number, j: number) => {
  if (j < 0 || j >= a.length) return a
  const b = [...a]
  ;[b[i], b[j]] = [b[j], b[i]]
  return b
}

/** Change an entities card, with an Undo toast for removals. */
function useDockEdits(dock: string) {
  const editDock = useTopLayout((s) => s.editDock)
  const edit = (fn: (gs: TopGroup[]) => TopGroup[]) => editDock(dock, fn)
  const remove = (what: string, fn: (gs: TopGroup[]) => TopGroup[]) => {
    const before = useTopLayout.getState().docks
    edit(fn)
    toast(`Removed ${what}`, { duration: 8000, action: { label: 'Undo', onClick: () => useTopLayout.getState().restoreDocks(before) } })
  }
  return { edit, remove }
}


export function EntitiesCardSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const st = useTabs()
  const docks = useTopLayout((s) => s.docks)
  const active = useTopLayout((s) => s.active)
  const k = paneKind(view)
  const dockId = (k.kind === 'dock' && k.dock) || active
  const dock = docks.find((d) => d.id === dockId)
  if (!dock) return null
  // A brand-new entities card for this card to show (the one in the switcher stays as it was).
  const newCard = () => {
    const before = useTopLayout.getState().active
    const id = useTopLayout.getState().addDock('new card')
    useTopLayout.getState().switchDock(before)
    st.setViewLine(tab.id, view.id, `dock show ${id}`)
  }
  return (
    <DockContents
      dockId={dockId}
      wrap={(body) => (
        <CardSection
          icon={ListTree}
          title={
            <>
              Entities card <span className="text-[var(--t-cyan)]">{dock.name}</span>
            </>
          }
          help={docks.length > 1 ? 'Its sections and entities. Changes here show wherever this entities card is used.' : 'Its sections and entities.'}
        >
          <button type="button" className={cn(ui.btn, 'self-start')} onClick={newCard} title="make a new, empty entities card for this card">
            <Plus className="size-4" /> New entities card
          </button>
          {body}
        </CardSection>
      )}
    />
  )
}

/**
 * One entities card's sections and entities: the editor used both in a card's window and in Settings → Entities
 * cards (user 2026-11-21: "these two menus should be the same… the popup one is better"). Sections as blocks with
 * their entities as rows (state chip, pencil, ↑ ↓ ×); a row's pencil opens its settings page, a section's its name
 * and heading readings; "Add entities" opens the big search window. startFolded: sections start folded (Settings).
 * wrap: put the list inside something (the card window's section); sub-pages show on their own.
 */
export function DockContents({ dockId, startFolded, wrap }: { dockId: string; startFolded?: boolean; wrap?: (body: ReactNode) => ReactNode }) {
  const docks = useTopLayout((s) => s.docks)
  const labels = useDockStyles((s) => s.labels)
  const entities = useHa((s) => s.entities)
  const dock = docks.find((d) => d.id === dockId)
  const { edit, remove } = useDockEdits(dockId)
  const [page, setPage] = useState<{ kind: 'item'; id: string } | { kind: 'section'; id: string } | null>(null)
  const [adding, setAdding] = useState<string | null>(null)
  const [opened, setOpened] = useState<string[]>([])
  const [closed, setClosed] = useState<string[]>([])
  if (!dock) return null
  const groups = dock.groups
  const nameOf = (id: string) => labels[id] ?? defaultDockName(id, entities[id])
  const isOpen = (id: string) => (startFolded ? opened.includes(id) : !closed.includes(id))
  const flip = (id: string) => (startFolded ? setOpened((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id])) : setClosed((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id])))

  if (page?.kind === 'item') {
    return (
      <SubPage title="Entity row editor" onBack={() => setPage(null)}>
        <ItemDetails id={page.id} onEntity={(to) => (groups.some((g) => g.items.includes(to)) ? toast(`${nameOf(to)} is already on this card`) : (edit((gs) => swapItem(gs, page.id, to)), setPage({ kind: 'item', id: to })))} />
        <button type="button" className={cn(ui.danger, 'self-start')} onClick={() => (remove(nameOf(page.id), (gs) => gs.map((g) => ({ ...g, items: g.items.filter((i) => i !== page.id) }))), setPage(null))}>
          <Trash2 className="size-4" /> Remove from this card
        </button>
      </SubPage>
    )
  }
  const section = page?.kind === 'section' ? groups.find((g) => g.id === page.id) : undefined
  if (section) {
    return (
      <SubPage title="Section" onBack={() => setPage(null)}>
        <label className="flex flex-col gap-2">
          <span className={label}>Name</span>
          <LiveInput value={section.title} onValue={(v) => v.trim() && edit((gs) => gs.map((g) => (g.id === section.id ? { ...g, title: v.trim().toLowerCase() } : g)))} className={cn(ui.input, 'h-10 w-full')} />
        </label>
        <div className="flex flex-col gap-2">
          <span className={label}>Reading in the heading</span>
          <span className={ui.hint}>A value shown on the right of the section’s name, like the room’s temperature.</span>
          <GroupReadingEditor group={section} dock={dockId} />
        </div>
      </SubPage>
    )
  }

  const allOpen = groups.every((g) => isOpen(g.id))
  const body = (
    <>
      {groups.length > 1 && (
        <button
          type="button"
          className={cn(ui.btn, 'self-end')}
          onClick={() => {
            if (startFolded) setOpened(allOpen ? [] : groups.map((g) => g.id))
            else setClosed(allOpen ? groups.map((g) => g.id) : [])
          }}
        >
          {allOpen ? 'Collapse all' : 'Expand all'}
        </button>
      )}
      {groups.map((g, gi) => (
        // A section reads as a block (user 2026-11-20: "more contrast"): a tinted header bar with a folder, its name in
        // full white and a count, over lighter entity rows with a clear edge and their state as a coloured chip.
        <div key={g.id} className="t-list flex flex-col overflow-hidden rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-pane)]">
          {/* The section: its name (and reading), then its entities. */}
          <div className={cn('flex items-center gap-1 t-list-head bg-[color-mix(in_oklab,var(--t-violet)_18%,var(--t-raised))] py-1.5 pr-1.5 pl-1.5', isOpen(g.id) && 'border-b border-[var(--t-border-strong)]')}>
            <button type="button" className={ui.icon} onClick={() => flip(g.id)} aria-expanded={isOpen(g.id)} aria-label={`${isOpen(g.id) ? 'Fold' : 'Open'} ${g.title}`}>
              <ChevronRight className={cn('size-4 transition-transform', isOpen(g.id) && 'rotate-90')} />
            </button>
            <FolderOpen className="mr-1 size-[18px] shrink-0 text-[var(--t-violet)]" strokeWidth={1.75} aria-hidden />
            <button type="button" onClick={() => setPage({ kind: 'section', id: g.id })} className="max-w-[55%] shrink-0 truncate rounded-lg py-1 text-left text-[15px] font-semibold text-[var(--t-text)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
              {g.title}
            </button>
            <span className="ml-1.5 shrink-0 rounded-full bg-[color-mix(in_oklab,var(--t-text)_12%,transparent)] px-2 text-[12px] font-medium text-[var(--t-text)]" title={`${g.items.length} entities`}>
              {g.items.length}
            </span>
            <span className="t-raw flex min-w-0 flex-1 justify-end overflow-hidden px-1 font-[family-name:var(--t-font)] text-[13px]">
              <HeadingReadings group={g} />
            </span>
            <button type="button" className={ui.icon} onClick={() => setPage({ kind: 'section', id: g.id })} aria-label={`Edit the ${g.title} section`} title="name and heading reading">
              <Pencil className="size-4" />
            </button>
            <button type="button" className={ui.icon} disabled={gi === 0} onClick={() => edit((gs) => swap(gs, gi, gi - 1))} aria-label={`Move ${g.title} up`}>
              <ArrowUp className="size-4" />
            </button>
            <button type="button" className={ui.icon} disabled={gi === groups.length - 1} onClick={() => edit((gs) => swap(gs, gi, gi + 1))} aria-label={`Move ${g.title} down`}>
              <ArrowDown className="size-4" />
            </button>
            <button type="button" className={cn(ui.icon, 'hover:text-[var(--t-red)]')} onClick={() => remove(`the “${g.title}” section`, (gs) => gs.filter((x) => x.id !== g.id))} aria-label={`Remove the ${g.title} section`}>
              <Trash2 className="size-4" />
            </button>
          </div>
          {isOpen(g.id) && (
          <div className="flex flex-col gap-1.5 p-2">
          {g.items.map((id, i) => {
            const v = formatValue(entities[id])
            return (
              <div key={id} className="t-row flex items-center gap-2 rounded-lg border border-[var(--t-border)] bg-[var(--t-raised)] py-1.5 pr-1.5 pl-3 hover:border-[var(--t-border-strong)]">
                <button type="button" onClick={() => setPage({ kind: 'item', id })} className="min-w-0 flex-1 rounded-lg px-1 text-left outline-none hover:text-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
                  <span className="block truncate text-[14.5px] font-medium text-[var(--t-text)]">{nameOf(id)}</span>
                  <span className="block truncate font-[family-name:var(--t-font)] text-[12px] text-[var(--t-muted)]">{id}</span>
                </button>
                <ItemExtras id={id} />
                <span className={cn('hidden max-w-[12ch] shrink-0 truncate rounded-full border border-current/35 bg-[color-mix(in_oklab,currentColor_12%,transparent)] px-2 py-0.5 font-[family-name:var(--t-font)] text-[12.5px] sm:block', v.tone)}>{v.text}</span>
                <span className="flex shrink-0 items-center">
                  <button type="button" className={ui.icon} onClick={() => setPage({ kind: 'item', id })} aria-label={`Edit ${nameOf(id)}`} title="name, how it shows, buttons">
                    <Pencil className="size-4" />
                  </button>
                  <button type="button" className={ui.icon} disabled={i === 0} onClick={() => edit((gs) => gs.map((x) => (x.id === g.id ? { ...x, items: swap(x.items, i, i - 1) } : x)))} aria-label={`Move ${nameOf(id)} up`}>
                    <ArrowUp className="size-4" />
                  </button>
                  <button type="button" className={ui.icon} disabled={i === g.items.length - 1} onClick={() => edit((gs) => gs.map((x) => (x.id === g.id ? { ...x, items: swap(x.items, i, i + 1) } : x)))} aria-label={`Move ${nameOf(id)} down`}>
                    <ArrowDown className="size-4" />
                  </button>
                  <button type="button" className={cn(ui.icon, 'hover:text-[var(--t-red)]')} onClick={() => remove(nameOf(id), (gs) => gs.map((x) => ({ ...x, items: x.items.filter((y) => y !== id) })))} aria-label={`Remove ${nameOf(id)}`}>
                    <X className="size-4" />
                  </button>
                </span>
              </div>
            )
          })}
          {!g.items.length && <span className="px-2 py-1 text-[13.5px] text-[var(--t-muted)]">No entities yet.</span>}
          <button type="button" onClick={() => setAdding(g.id)} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-dashed border-[color-mix(in_oklab,var(--t-cyan)_55%,transparent)] text-[13.5px] font-medium text-[var(--t-cyan)] outline-none hover:border-solid hover:bg-[color-mix(in_oklab,var(--t-cyan)_12%,transparent)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
            <Plus className="size-4" /> Add entities to {g.title}
          </button>
          </div>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => {
          const id = groupId('new section', groups)
          edit((gs) => [...gs, { id, title: 'new section', items: [] }])
          setPage({ kind: 'section', id })
        }}
        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--t-border-strong)] text-[14px] text-[var(--t-text)] outline-none hover:border-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]"
      >
        <Plus className="size-4" /> Add section
      </button>
      {adding && groups.find((g) => g.id === adding) && <AddEntities dock={dockId} group={groups.find((g) => g.id === adding)!} onClose={() => setAdding(null)} />}
    </>
  )
  return wrap ? <>{wrap(body)}</> : <div className="flex flex-col gap-3">{body}</div>
}

/**
 * What sits beside an item on the card ([spd] [swg], a reading…), drawn on its row in the editor like a section's
 * heading reading (user 2026-11-21). Look-only: buttons as [name], switches as [name] (green when on), anything
 * else as its name and live value, joined by the item's own separator.
 */
function ItemExtras({ id }: { id: string }) {
  const list = useDockExtras((s) => s.extras[id])
  const sep = useDockExtras((s) => s.seps[id] ?? ' ')
  const entities = useHa((s) => s.entities)
  if (!list?.length) return null
  return (
    <span className="t-raw flex min-w-0 shrink items-center justify-end overflow-hidden font-[family-name:var(--t-font)] text-[13px] whitespace-nowrap" title="beside it on the card">
      {list.map((x, i) => {
        const kind = extraKind(x.entity)
        const e = entities[x.entity]
        const v = formatValue(e)
        return (
          <span key={x.entity} className="flex items-center">
            {i > 0 && <span className="px-1 text-[var(--t-dim)]">{sep.trim() ? sep : ' '}</span>}
            {kind === 'value' ? (
              <>
                <span className="text-[var(--t-dim)]">{x.label}&nbsp;</span>
                <span className={v.tone}>{v.text}</span>
              </>
            ) : (
              <span className={kind === 'toggle' && e?.state === 'on' ? 'text-[var(--t-green)]' : 'text-[var(--t-dim)]'}>[{x.label}]</span>
            )}
          </span>
        )
      })}
    </span>
  )
}

/** A tiny drawing of each look, in the theme's colours. */
function LookArt({ tree }: { tree: boolean }) {
  const bar = (x: number, y: number, w: number, c: string) => <rect x={x} y={y} width={w} height={4} rx={2} fill={c} />
  return (
    <svg viewBox="0 0 88 52" className="h-11 w-[76px] shrink-0" aria-hidden>
      {tree ? (
        <>
          <path d="M5 6 l3 3 l3 -3" fill="none" stroke="var(--t-muted)" strokeWidth={1.4} />
          <rect x={14} y={4} width={8} height={6} rx={1} fill="var(--t-amber)" />
          {bar(26, 5, 30, 'var(--t-text)')}
          <rect x={9} y={14} width={1.2} height={34} fill="var(--t-border-strong)" />
          {[16, 25, 34].map((y, i) => (
            <g key={y}>
              {bar(14, y, 6, 'var(--t-muted)')}
              {bar(24, y, [34, 26, 30][i], 'var(--t-cyan)')}
            </g>
          ))}
          <path d="M5 45 l3 -3 l-3 -3" fill="none" stroke="var(--t-muted)" strokeWidth={1.4} />
          <rect x={14} y={40} width={8} height={6} rx={1} fill="var(--t-amber)" />
          {bar(26, 41, 24, 'var(--t-text)')}
        </>
      ) : (
        <>
          {bar(4, 5, 30, 'var(--t-violet)')}
          {[14, 23, 32].map((y, i) => (
            <g key={y}>{bar(4, y, [52, 44, 48][i], 'var(--t-cyan)')}</g>
          ))}
          {bar(4, 41, 26, 'var(--t-violet)')}
        </>
      )}
    </svg>
  )
}

/** This card's look, shown right under its title in the card window (user 2026-11-19): List or Tree as two
 *  small pictures, and file names. Only this card: the same entities card can look different elsewhere. */
export function EntitiesLookPicker({ tab, view }: { tab: Tab; view: TabView }) {
  const look = view.opts?.entities ?? {}
  const set = cardOpts(tab, view, 'entities').set
  return (
    <div className="flex flex-col gap-1.5">
      <span className={ui.label}>Style</span>
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Style" className="flex flex-wrap gap-2">
          {([false, true] as const).map((tree) => {
            const on = !!look.tree === tree
            return (
              <button
                key={String(tree)}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ tree: tree || undefined })}
                className={cn('flex items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', on ? 'border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_12%,transparent)]' : 'border-[var(--t-border-strong)] hover:bg-[var(--t-hover)]')}
              >
                <span className="t-raw rounded-md bg-[var(--t-pane)] p-1">
                  <LookArt tree={tree} />
                </span>
                <span className="flex flex-col leading-tight">
                  <span className={cn('text-[14px] font-medium', on ? 'text-[var(--t-text)]' : 'text-[var(--t-muted)]')}>{tree ? 'Tree' : 'List'}</span>
                  <span className="text-[12px] text-[var(--t-muted)]">{tree ? 'sections as folders' : 'sections over their rows'}</span>
                </span>
              </button>
            )
          })}
        </div>
        <Switch on={!!look.files} onFlip={() => set({ files: look.files ? undefined : true })} label="File names" hint="ceiling.light" className="ml-1" />
      </div>
    </div>
  )
}
