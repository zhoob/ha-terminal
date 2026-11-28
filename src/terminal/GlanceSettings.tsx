// The glance card's own options in the card window, laid out like Home Assistant's editor: columns, colour,
// show name / icon / state, then the entities as rows (icon, name, entity id). A row's pencil opens the
// entity row editor (name, icon, colour, show state / last changed) on its own page, with a back arrow.
import { Switch } from './Switch'
import { ArrowDown, ArrowUp, Pencil, X } from 'lucide-react'
import { cardOpts } from './cardOpts'
import { useState } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { parseLine, withEntities } from './cardLabel'
import { EntityRowEditor } from './EntityRowEditor'
import { asciiIcon, rowOf, type GlanceOpts, type RowOpts } from './glanceIcons'
import { ui } from './settingsUi'
import { CardList, CardSection, ROW, ROW_ID, ROW_NAME, StateChip } from './CardSection'
import { LayoutGrid } from 'lucide-react'
import { useTabs, type Tab, type TabView } from './tabs'

const label = ui.label
const seg = ui.seg

export function GlanceSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const st = useTabs()
  const entities = useHa((s) => s.entities)
  const [editing, setEditing] = useState<string | null>(null)
  const g: GlanceOpts = view.opts?.glance ?? {}
  // Read and save through cardOpts (always what's saved right now, so quick edits never overwrite each other).
  const { card: latest, set } = cardOpts(tab, view, 'glance')
  const setRow = (id: string, patch: Partial<RowOpts>) => {
    const cur = latest()?.opts?.glance
    const row = { ...rowOf(cur, id), ...patch }
    for (const k of Object.keys(row) as (keyof RowOpts)[]) if (row[k] === undefined) delete row[k]
    const names = { ...(cur?.names ?? {}) }
    const icons = { ...(cur?.icons ?? {}) }
    delete names[id]
    delete icons[id]
    set({ rows: { ...(cur?.rows ?? {}), [id]: row }, names, icons })
  }
  const { ids } = parseLine(view.line)
  const reorder = (i: number, dir: -1 | 1) => {
    const next = [...ids]
    ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
    st.setViewLine(tab.id, view.id, withEntities(view.line, next))
  }
  const remove = (id: string) => st.setViewLine(tab.id, view.id, withEntities(view.line, ids.filter((x) => x !== id)))
  // Swapping an entity keeps its row settings.
  const swap = (from: string, to: string) => {
    if (ids.includes(to)) return
    st.setViewLine(tab.id, view.id, withEntities(view.line, ids.map((x) => (x === from ? to : x))))
    const cur = latest()?.opts?.glance
    const rows = { ...(cur?.rows ?? {}) }
    rows[to] = rowOf(cur, from)
    delete rows[from]
    set({ rows })
    setEditing(to)
  }

  if (editing && ids.includes(editing)) {
    return (
      <EntityRowEditor entity={editing} row={rowOf(g, editing)} onRow={(p) => setRow(editing, p)} onEntity={(to) => swap(editing, to)} onBack={() => setEditing(null)} />
    )
  }

  const toggle = (k: 'showName' | 'showIcon' | 'showState', text: string) => {
    const on = g[k] !== false
    return (
      <Switch on={on} onFlip={() => set({ [k]: !on })} label={text} />
    )
  }

  return (
    <CardSection icon={LayoutGrid} title="Glance options" help="Columns, colours, what each shows, and the entities as rows.">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1.5">
          <span className={label}>Columns</span>
          <select value={g.columns ?? ''} onChange={(e) => set({ columns: e.target.value ? Number(e.target.value) : undefined })} className={cn(ui.select, 'w-40')}>
            <option value="">As many as fit</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1.5">
          <span className={label}>Colour</span>
          <span role="radiogroup" aria-label="Icon and state colours" className="inline-flex w-fit rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border-strong)] p-0.5">
            <button type="button" role="radio" aria-checked={g.colour !== 'plain'} onClick={() => set({ colour: undefined })} className={seg(g.colour !== 'plain')}>
              State colour
            </button>
            <button type="button" role="radio" aria-checked={g.colour === 'plain'} onClick={() => set({ colour: 'plain' })} className={seg(g.colour === 'plain')}>
              Plain
            </button>
          </span>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {toggle('showName', 'Show name')}
        {toggle('showIcon', 'Show icon')}
        {toggle('showState', 'Show state')}
      </div>
      <CardList title="Entities" count={ids.length} empty="Add entities above.">
        {ids.map((id, i) => {
          const e = entities[id]
          const row = rowOf(g, id)
          const ha = String(e?.attributes.friendly_name ?? id)
          return (
            <div key={id} className={ROW}>
              <span className="w-10 shrink-0 text-center font-[family-name:var(--t-font)] text-[15px] font-semibold text-[var(--t-text)]" aria-hidden>
                {row.icon ?? asciiIcon(id, e)}
              </span>
              <button type="button" onClick={() => setEditing(id)} className="min-w-0 flex-1 rounded-lg px-1 py-0.5 text-left outline-none hover:text-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
                <span className={ROW_NAME}>{row.name ?? ha}</span>
                <span className={ROW_ID}>{id}</span>
              </button>
              <StateChip e={e} />
              <span className="flex shrink-0 items-center">
                <button type="button" className={ui.icon} onClick={() => setEditing(id)} aria-label={`Edit ${ha}`} title="edit: name, icon, colour…">
                  <Pencil className="size-4" />
                </button>
                <button type="button" className={ui.icon} disabled={i === 0} onClick={() => reorder(i, -1)} aria-label={`Move ${ha} earlier`}>
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" className={ui.icon} disabled={i === ids.length - 1} onClick={() => reorder(i, 1)} aria-label={`Move ${ha} later`}>
                  <ArrowDown className="size-4" />
                </button>
                <button type="button" className={cn(ui.icon, 'hover:text-[var(--t-red)]')} onClick={() => remove(id)} aria-label={`Remove ${ha}`}>
                  <X className="size-4" />
                </button>
              </span>
            </div>
          )
        })}
      </CardList>
    </CardSection>
  )
}
