// The Explorer (user 2026-11-19: "the folder tree thing in VS Code"): your home as a folder tree, read from
// Home Assistant's own registries. Areas are folders, devices are folders inside them, entities are the files,
// each with its live state on the right. Chevrons open and close folders, indent guides show the depth, a filter
// box narrows it down (folders with a match open by themselves), and there's collapse / expand all. Tap an entity
// for its more-info window. Read-only. Used by the `tree` command and the Explorer card (opts.tree).
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Folder, FolderOpen } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { HassEntities } from 'home-assistant-js-websocket'
import { useEntitiesById, useEntityIds, useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import type { ExplorerOpts } from './explorerOpts'
import { asciiIcon } from './glanceIcons'
import { useMoreInfo } from './tapAction'
import { T } from './theme'
import { entityKind, formatValue } from './topLayout'

type Area = { area_id: string; name: string }
type Device = { id: string; name: string | null; name_by_user: string | null; area_id: string | null }
type Ent = { entity_id: string; area_id: string | null; device_id: string | null; disabled_by: string | null; hidden_by: string | null; entity_category: string | null }
type Reg = { areas: Area[]; devices: Device[]; ents: Ent[] }

/** A folder: its name, its sub-folders and its entities. */
type Node = { key: string; name: string; folders: Node[]; files: string[] }

function useRegistries() {
  const conn = useHa((s) => s.connection)
  const [reg, setReg] = useState<Reg | null>(null)
  useEffect(() => {
    if (!conn) return
    Promise.all([
      conn.sendMessagePromise<Area[]>({ type: 'config/area_registry/list' }),
      conn.sendMessagePromise<Device[]>({ type: 'config/device_registry/list' }),
      conn.sendMessagePromise<Ent[]>({ type: 'config/entity_registry/list' }),
    ])
      .then(([areas, devices, ents]) => setReg({ areas, devices, ents }))
      .catch(() => setReg({ areas: [], devices: [], ents: [] }))
  }, [conn])
  return reg
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

/** The whole tree: by area (with devices inside) or by kind of thing. */
function build(reg: Reg, entities: HassEntities, o: ExplorerOpts): Node[] {
  const ents = new Map(reg.ents.map((e) => [e.entity_id, e]))
  const devices = new Map(reg.devices.map((d) => [d.id, d]))
  const shown = Object.keys(entities).filter((id) => {
    const r = ents.get(id)
    return !r || (!r.disabled_by && !r.hidden_by && (o.extras || !r.entity_category))
  })
  const label = (id: string) => String(entities[id]?.attributes.friendly_name ?? id)
  const sortIds = (ids: string[]) => ids.sort((a, b) => label(a).localeCompare(label(b)))
  if (o.group === 'domain') {
    const by = new Map<string, string[]>()
    for (const id of shown) by.set(id.split('.')[0], [...(by.get(id.split('.')[0]) ?? []), id])
    return [...by.entries()].map(([d, ids]) => ({ key: `d:${d}`, name: d.replace(/_/g, ' '), folders: [], files: sortIds(ids) })).sort(byName)
  }
  const areaOf = (id: string) => {
    const r = ents.get(id)
    return r?.area_id ?? (r?.device_id ? devices.get(r.device_id)?.area_id : null) ?? null
  }
  const folders: Node[] = []
  const place = (areaId: string | null, name: string) => {
    const ids = shown.filter((id) => areaOf(id) === areaId)
    if (!ids.length) return
    if (o.devices === false) return void folders.push({ key: `a:${areaId}`, name, folders: [], files: sortIds(ids) })
    // Inside an area: one folder per device, and entities without a device loose in the area.
    const perDevice = new Map<string, string[]>()
    const loose: string[] = []
    for (const id of ids) {
      const dev = ents.get(id)?.device_id
      if (dev && devices.has(dev)) perDevice.set(dev, [...(perDevice.get(dev) ?? []), id])
      else loose.push(id)
    }
    const sub: Node[] = [...perDevice.entries()]
      .map(([dev, list]) => ({ key: `v:${dev}`, name: devices.get(dev)!.name_by_user ?? devices.get(dev)!.name ?? dev, folders: [], files: sortIds(list) }))
      .sort(byName)
    folders.push({ key: `a:${areaId}`, name, folders: sub, files: sortIds(loose) })
  }
  for (const a of [...reg.areas].sort(byName)) place(a.area_id, a.name)
  place(null, 'No area')
  return folders
}

/** Does this folder (or anything in it) match the filter? */
const keep = (n: Node, entities: HassEntities, f: string): Node | null => {
  if (!f) return n
  const hit = (id: string) => id.includes(f) || String(entities[id]?.attributes.friendly_name ?? '').toLowerCase().includes(f)
  if (n.name.toLowerCase().includes(f)) return n
  const folders = n.folders.map((x) => keep(x, entities, f)).filter((x): x is Node => !!x)
  const files = n.files.filter(hit)
  return folders.length || files.length ? { ...n, folders, files } : null
}
const allKeys = (ns: Node[]): string[] => ns.flatMap((n) => [n.key, ...allKeys(n.folders)])

export function Explorer({ opts = {}, filterBox = true }: { opts?: ExplorerOpts; filterBox?: boolean }) {
  const ids = useEntityIds()
  const reg = useRegistries()
  const [filter, setFilter] = useState('')
  const [open, setOpen] = useState<Set<string> | null>(null)
  // Only re-sorted when the registries, the options or the set of entities change, not on every state update.
  const tree = useMemo(() => (reg ? build(reg, useHa.getState().entities, opts) : []), [reg, opts, ids]) // eslint-disable-line react-hooks/exhaustive-deps -- rebuilt when entities are added or removed
  const f = filter.trim().toLowerCase()
  const shown = useMemo(() => tree.map((n) => keep(n, useHa.getState().entities, f)).filter((x): x is Node => !!x), [tree, f])
  const opened = open ?? new Set(opts.open ? allKeys(tree) : [])
  const isOpen = (k: string) => !!f || opened.has(k)
  const flip = (k: string) => {
    const next = new Set(opened)
    if (next.has(k)) next.delete(k)
    else next.add(k)
    setOpen(next)
  }
  // Live states only for the files you can see (inside open folders): closed folders don't redraw the tree.
  const visible: string[] = []
  const walk = (n: Node) => {
    if (!isOpen(n.key)) return
    n.folders.forEach(walk)
    visible.push(...n.files)
  }
  shown.forEach(walk)
  const entities = useEntitiesById(visible)
  if (!reg) return <div className={T.dim}>reading your areas and devices…</div>

  const guides = (depth: number) =>
    Array.from({ length: depth }, (_, i) => <span key={i} aria-hidden className="inline-block w-[1.6ch] shrink-0 self-stretch border-l border-[var(--t-border)] ml-[0.55ch]" />)

  const file = (id: string, depth: number): ReactNode => {
    const e = entities[id]
    const v = formatValue(e)
    return (
      <button
        key={id}
        type="button"
        onClick={() => useMoreInfo.getState().open(id)}
        title={`${entityKind(e ?? ({ entity_id: id, attributes: {} } as never)).label} · ${id}`}
        className="flex w-full min-w-0 items-stretch rounded px-1 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-sel)]"
      >
        {guides(depth)}
        <span className="w-[1.4ch] shrink-0" />
        <span className={cn('w-[3.5ch] shrink-0 text-center', T.dim)}>{asciiIcon(id, e).slice(0, 3)}</span>
        <span className="min-w-0 flex-1 truncate text-[var(--t-text2)]">{String(e?.attributes.friendly_name ?? id)}</span>
        {opts.states !== false && <span className={cn('ml-2 max-w-[14ch] shrink-0 truncate', v.tone)}>{v.text}</span>}
      </button>
    )
  }
  const folder = (n: Node, depth: number): ReactNode => {
    const o = isOpen(n.key)
    const count = n.files.length + n.folders.reduce((s, x) => s + x.files.length, 0)
    const Icon = o ? FolderOpen : Folder
    return (
      <div key={n.key}>
        <button type="button" onClick={() => flip(n.key)} aria-expanded={o} className="flex w-full min-w-0 items-stretch rounded px-1 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-sel)]">
          {guides(depth)}
          <span className="flex w-[1.4ch] shrink-0 items-center text-[var(--t-dim)]">{o ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}</span>
          <span className="flex w-[3.5ch] shrink-0 items-center justify-center text-[var(--t-amber)]">
            <Icon className="size-[1.05em]" strokeWidth={1.75} />
          </span>
          <span className={cn('min-w-0 flex-1 truncate', depth ? 'text-[var(--t-text)]' : 'font-semibold text-[var(--t-text)]')}>{n.name}</span>
          <span className={cn('ml-2 shrink-0', T.dim)}>{count}</span>
        </button>
        {o && (
          <div>
            {n.folders.map((x) => folder(x, depth + 1))}
            {n.files.map((id) => file(id, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-center gap-1">
        <span className={cn(T.dim, 'mr-auto text-[0.85em] tracking-[0.12em] uppercase')}>explorer</span>
        <button type="button" onClick={() => setOpen(new Set(allKeys(tree)))} title="expand all" aria-label="Expand all" className="grid size-6 place-items-center rounded text-[var(--t-dim)] outline-none hover:bg-[var(--t-hover)] hover:text-[var(--t-text)]">
          <ChevronsUpDown className="size-3.5" />
        </button>
        <button type="button" onClick={() => setOpen(new Set())} title="collapse all" aria-label="Collapse all" className="grid size-6 place-items-center rounded text-[var(--t-dim)] outline-none hover:bg-[var(--t-hover)] hover:text-[var(--t-text)]">
          <ChevronsDownUp className="size-3.5" />
        </button>
      </div>
      {filterBox && (
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="filter: kitchen, light., motion…"
          spellCheck={false}
          aria-label="Filter the explorer"
          className="w-full rounded-[var(--t-radius)] border border-[var(--t-border)] bg-transparent px-2 py-0.5 text-[var(--t-text)] outline-none placeholder:text-[var(--t-dim)] focus:border-[var(--t-cyan)]"
        />
      )}
      <div className="min-w-0">
        {shown.map((n) => folder(n, 0))}
        {!shown.length && <div className={T.dim}>{f ? 'nothing matches' : 'no areas or entities found'}</div>}
      </div>
    </div>
  )
}
