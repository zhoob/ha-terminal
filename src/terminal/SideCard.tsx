// Side column pieces shared by the page: a card's live output (any look-only line, like a grid card) and
// the edit-mode controls on a side card's header.
import { useEffect, useState, type ReactNode } from 'react'
import { MoveTools, RemoveTool } from './editUi'
import { useDockEdit } from './useDockEdit'
import { Err, Loading } from './Out'
import type { SidePane } from './sidePanes'
import { useViewRunner } from './viewRunner'

// Snapshot cards re-run every 30 s (the same set the grid refreshes); live ones update themselves.
const REFRESH = new Set(['doctor', 'status', 'ls', 'notify', 'cal', 'weather'])

/** Runs a card's line the way a grid card does and returns what it shows. */
export function CardOutput({ line }: { line: string }) {
  const run = useViewRunner((s) => s.run)
  const [out, setOut] = useState<ReactNode>(<Loading />)
  const [tick, setTick] = useState(0)
  const cmd = line.trim().split(/\s+/)[0]
  useEffect(() => {
    if (!run) return
    let alive = true
    run(line)
      .then((r) => alive && setOut(r.out ?? null))
      .catch((e: Error) => alive && setOut(<Err>{e.message}</Err>))
    return () => {
      alive = false
    }
  }, [line, tick, run])
  useEffect(() => {
    if (!REFRESH.has(cmd)) return
    const t = setInterval(() => setTick((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [cmd])
  // Cameras and charts fill the column's width.
  return <div className="t-card-fill flex min-w-0 flex-col">{out}</div>
}

/** Move and remove, on a docked card's header while the page is edited (its "Edit card" button sits in the middle). */
export function SideCardTools({ pane, nested }: { pane: SidePane; nested?: boolean }) {
  const d = useDockEdit(pane, nested)
  return (
    <span className="flex shrink-0 items-center gap-0.5">
      <MoveTools name={d.name} prev={d.prev} next={d.next} across={d.across} />
      <RemoveTool name={d.name} onRemove={d.remove} />
    </span>
  )
}
