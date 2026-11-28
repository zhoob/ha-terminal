// Resizable pane groups (react-resizable-panels). Sizes are remembered per viewer.
import type { ReactNode } from 'react'
import { Group, Panel, Separator, useDefaultLayout, type LayoutStorage } from 'react-resizable-panels'
import { cn } from '@/lib/utils'
import { useFrozen } from './frozen'

// Storage can be blocked (private windows): sizes then just aren't remembered.
const storage: LayoutStorage = {
  getItem: (k) => {
    try {
      return localStorage.getItem(k)
    } catch {
      return null
    }
  },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v)
    } catch {
      /* not remembered */
    }
  },
}

type Dir = 'row' | 'col'

type SplitProps = { id: string; dir: Dir; panelIds?: string[]; className?: string; children: ReactNode }

/**
 * A group only reads its saved sizes when it first appears. Each id gets its own group (keyed by id), so switching
 * views (whose ids differ) shows that view's own sizes instead of keeping the last view's (user 2026-11-20).
 */
export function Split(p: SplitProps) {
  return <SplitGroup key={`${p.id}|${p.panelIds?.join(',') ?? ''}`} {...p} />
}

function SplitGroup({ id, dir, panelIds, className, children }: SplitProps) {
  const key = `ha-term-split-${id}`
  // panelIds: groups whose panes come and go keep one remembered layout per set.
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({ id: key, storage, panelIds })
  const frozen = useFrozen()
  return (
    <Group
      id={key}
      orientation={dir === 'row' ? 'horizontal' : 'vertical'}
      defaultLayout={defaultLayout}
      onLayoutChanged={onLayoutChanged}
      disabled={frozen}
      disableCursor={frozen}
      className={cn('min-h-0 min-w-0', className)}
    >
      {children}
    </Group>
  )
}

/** A pane in a Split. Sizes are percentages of the group. */
export function Area({ id, size, min = 12, children }: { id: string; size: number; min?: number; children: ReactNode }) {
  return (
    <Panel id={id} defaultSize={`${size}%`} minSize={`${min}%`} className="flex min-h-0 min-w-0 flex-col">
      {children}
    </Panel>
  )
}

/** Drag handle between panes: invisible gap until hovered, a thin line + grip while dragging. Double-click resets. */
export function Handle({ dir }: { dir: Dir }) {
  const row = dir === 'row'
  const frozen = useFrozen()
  return (
    <Separator
      disabled={frozen}
      // Frozen: the same gap, but no resize cursor and no hover line or grip.
      className={cn('group/sep relative flex shrink-0 items-center justify-center outline-none', row ? 'w-3' : 'h-3', frozen ? 'pointer-events-none [&>span]:hidden' : row ? 'cursor-col-resize' : 'cursor-row-resize')}
    >
      <span
        aria-hidden
        className={cn(
          'absolute bg-transparent transition-colors group-data-[separator=active]/sep:bg-[var(--t-border-hover)] group-data-[separator=focus]/sep:bg-[var(--t-cyan)] group-data-[separator=hover]/sep:bg-[var(--t-border-strong)]',
          row ? 'inset-y-2 left-1/2 w-px -translate-x-1/2' : 'inset-x-2 top-1/2 h-px -translate-y-1/2',
        )}
      />
      <span
        aria-hidden
        className={cn(
          'relative rounded-full bg-[var(--t-dot)] opacity-0 transition-opacity group-data-[separator=active]/sep:bg-[var(--t-border-hover)] group-data-[separator=active]/sep:opacity-100 group-data-[separator=hover]/sep:opacity-100',
          row ? 'h-8 w-1' : 'h-1 w-8',
        )}
      />
    </Separator>
  )
}
