// `ents`: browse every entity in Home Assistant. No query: domains with counts (click one).
// With a query: fuzzy matches by entity ID and name, grouped by domain, live values, and a
// [+] / [✓] to put each one in the dock. Read-only: browsing never changes anything.
import Fuse from 'fuse.js'
import type { HassEntity } from 'home-assistant-js-websocket'
import { useMemo } from 'react'
import { useEntitiesById, useEntityIds, useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { Fill } from './Out'
import { T, usePromptInsert } from './theme'
import { approved, controllable, entityKind, formatValue, searchEntities, useTopLayout } from './topLayout'

const MAX = 60

export function EntityBrowser({ query }: { query: string }) {
  // Searched once per set of entities (not on every state update); the rows shown follow their own states below.
  const ids = useEntityIds()
  const groups = useTopLayout((s) => s.groups)
  const inTop = useMemo(() => new Set(groups.flatMap((g) => g.items)), [groups])
  const all = useMemo(() => Object.values(useHa.getState().entities), [ids]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!query) {
    const counts = new Map<string, number>()
    for (const e of all) counts.set(e.entity_id.split('.')[0], (counts.get(e.entity_id.split('.')[0]) ?? 0) + 1)
    const rows = [...counts].sort((a, b) => b[1] - a[1])
    return (
      <div>
        <div>
          <span className={T.violet}>ents</span>
          <span className={T.dim}> · {all.length} entities in {rows.length} domains · click a domain, or ents &lt;words&gt;</span>
        </div>
        <div className="mt-1 grid grid-cols-[repeat(auto-fill,minmax(22ch,1fr))] gap-x-4">
          {rows.map(([d, n]) => (
            <button key={d} type="button" onClick={() => usePromptInsert.getState().fill(`ents ${d}.`)} className="flex justify-between gap-2 text-left whitespace-pre outline-none hover:text-[var(--t-cyan)] focus-visible:text-[var(--t-cyan)]">
              <span className={T.cyan}>{d}</span>
              <span className={T.dim}>{n}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  return <Results query={query} all={all} inTop={inTop} />
}

function Results({ query, all, inTop }: { query: string; all: HassEntity[]; inTop: Set<string> }) {
  const add = useTopLayout((s) => s.add)
  const remove = useTopLayout((s) => s.remove)
  const q = query.trim().toLowerCase()
  // eslint-disable-next-line react/preserve-manual-memoization -- the search over every entity must not rerun on each render
  const found = useMemo(() => {
    // "light." lists a whole domain; "light.tv" narrows inside it; anything else is fuzzy.
    const dom = /^([a-z_]+)\.(.*)$/.exec(q)
    if (dom && all.some((e) => e.entity_id.startsWith(`${dom[1]}.`))) {
      return all.filter((e) => e.entity_id.startsWith(`${dom[1]}.`) && (!dom[2] || e.entity_id.includes(dom[2]) || String(e.attributes.friendly_name ?? '').toLowerCase().includes(dom[2])))
    }
    const fuse = new Fuse(all, { keys: ['entity_id', 'attributes.friendly_name'], threshold: 0.3, ignoreLocation: true })
    return searchEntities(all, q, (x) => fuse.search(x).map((r) => r.item))
  }, [all, q])
  const live = useEntitiesById(found.slice(0, MAX).map((e) => e.entity_id))
  const shown = found.slice(0, MAX).map((e) => live[e.entity_id] ?? e)
  const byDomain = new Map<string, HassEntity[]>()
  for (const e of shown) {
    const d = e.entity_id.split('.')[0]
    byDomain.set(d, [...(byDomain.get(d) ?? []), e])
  }
  const idW = Math.min(44, Math.max(...shown.map((e) => e.entity_id.length), 10) + 1)

  return (
    <div>
      <div>
        <span className={T.violet}>ents</span> <span className={T.text}>{query}</span>
        <span className={T.dim}>
          {' '}
          · {found.length} match{found.length === 1 ? '' : 'es'}
          {found.length > MAX ? ` · first ${MAX}, narrow it down` : ''} · [+] adds to top · ctl = controllable here · ro = needs approval to control
        </span>
      </div>
      {!found.length && <div className={T.dim}>nothing matches · try a domain like ents sensor. or a word like ents battery</div>}
      {[...byDomain].map(([d, list]) => (
        <div key={d} className="mt-1">
          <div className={T.violet}>
            # {entityKind(list[0]).type.toLowerCase()} <span className={T.dim}>{d}</span>
          </div>
          {list.map((e) => {
            const v = formatValue(e)
            const on = inTop.has(e.entity_id)
            const ok = approved(e.entity_id)
            return (
              <div key={e.entity_id} className="flex items-baseline gap-2 whitespace-pre">
                <button
                  type="button"
                  onClick={() => (on ? remove(e.entity_id) : add(e.entity_id))}
                  title={on ? 'on your entities card · click to remove' : 'add to your entities card (last group)'}
                  className={cn('w-[3ch] shrink-0 outline-none hover:text-[var(--t-cyan)] focus-visible:text-[var(--t-cyan)]', on ? T.green : T.dim)}
                >
                  {on ? '[✓]' : '[+]'}
                </button>
                <span style={{ width: `${idW}ch` }} className="shrink-0 truncate">
                  <Fill path={e.entity_id} className={T.cyan} />
                </span>
                <span className={cn(T.muted, 'min-w-0 flex-1 truncate')}>{String(e.attributes.friendly_name ?? '')}</span>
                <span className={cn('w-[3ch] shrink-0', ok ? T.green : T.dim)}>{ok ? 'ctl' : controllable(e.entity_id) ? 'ro' : ''}</span>
                <span className={cn('w-[16ch] shrink-0 truncate text-right', v.tone)}>{v.text}</span>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
