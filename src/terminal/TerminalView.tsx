// "Terminal": the house as a modern CLI. Commands produce blocks (Warp-style) with
// rich output; a live top-style pane and an xterm.js event tail sit alongside.
import { EDIT_OUTLINE, EDIT_PILL, EDIT_TOOL, EditCardButton, EditChip } from './editUi'
import { spaceResizing, startSpaceResize } from './spaceResize'
import { isSpaceLine, spaceLabel, spaceRem } from './space'
import { Positioned } from './Positioned'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { dockWords } from './dockedName'
import { Check, Copy, GripVertical, LayoutGrid, Maximize2, Minimize2, Pin, Plus, RotateCw, Settings2 } from 'lucide-react'
import { toast } from 'sonner'
import { cardLabel, moduleFor } from './cardLabel'
import { useHotkeys } from 'react-hotkeys-hook'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { COMMANDS, PINNABLE, find, tokenize, type Ctx, type Result } from './commands'
import { expand, isChain, type Step } from './aliases'
import { useAmbientAccent } from './ambient'
import { deliver, detect, useAlertFeed, watchNotifications, type Alert } from './alerts'
import { startSync } from './sync'
import { loadLightRules } from './houseSources'
import { ActionPalette } from './ActionPalette'
import { Breadcrumbs } from './Breadcrumbs'
import { Minimap } from './Minimap'
import { BootLog } from './BootLog'
import { crumbFrom, useCrumbs } from './crumbStore'
import { usePalette, useProblemsPanel } from './paletteStore'
import { ProblemsPanel } from './ProblemsPanel'
import { CrtScreen } from './CrtScreen'
import { useApplyMenuStyle } from './menuStyle'
import { Err, Hint } from './Out'
import { Prompt } from './Prompt'
import { Tail } from './Tail'
import { useNames } from './useNames'
import { Area, Handle, Split } from './Split'
import { SettingsPopup } from './Settings'
import { T, THEMES, applyTheme, bezelFor, frameFor, fxFor, useCurrentSlot, shownMode, stepSize, toggleFullscreen, useLastRun, usePromptInsert, usePromptPrefs, useTermSettings, useTermTheme } from './theme'
import { Top } from './Top'
import { paneKind, type DockSide, type SidePane } from './sidePanes'
import { Divider, HeadingText } from './Heading'
import { headingSpace } from './headingOpts'
import { CardOutput, SideCardTools } from './SideCard'
import { useDockEdit } from './useDockEdit'
import { useCardDrag, useEditingPage, usePageCards, useDockHot } from './pageCards'
import { DockDropZones } from './DockDropZones'
import { SOURCE_SHORT, logById, useEvents } from './eventsStore'
import { StatusLine } from './StatusBar'
import { useTopLayout } from './topLayout'
import { PinStrip } from './Pins'
import { MAX_PINS, loadPins, savePins, type PinView } from './pinStore'
import { sides, useTabs, isHeadingPane } from './tabs'
import { useViewRunner } from './viewRunner'
import { useWall, useWallScreen } from './wallStore'
import { DimOverlay, KioskExit } from './WallScreen'
import { PageCardDialogs } from './PageCardDialogs'
import { CamZoom } from './CamZoom'
import { MoreInfo } from './MoreInfo'
import { cardWithOpts } from './cardWithOpts'
import { BODY, CARD, EDIT_PLAIN, HEAD, HEAD_FLOAT, HEAD_META, HEAD_TITLE } from './chrome'
import { Board, EditBar, TabStrip, ViewEditButton } from './Workspace'

type Block = {
  id: number
  line: string
  cwd: string | null
  at: number
  status: 'running' | 'ok' | 'error' | 'skipped'
  ms?: number
  /** Alias this step came from, and its place in a chain. */
  via?: string
  op?: Step['op']
  out?: ReactNode
  /** A live alert line (door, driveway, offline…) instead of a command. */
  alert?: Alert
}


const HISTORY_KEY = 'ha-terminal-history'
const loadHistory = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as string[]
  } catch {
    return []
  }
}

function Pane({ title, aside, tools, className, look, noHeader, dragId, align, valign, crumb, line, onEdit, children }: { line?: string; onEdit?: () => void; title: ReactNode; aside?: ReactNode; tools?: ReactNode; className?: string; look?: 'normal' | 'plain' | 'accent'; noHeader?: boolean; dragId?: string; align?: 'start' | 'center' | 'end'; valign?: 'start' | 'center' | 'end'; crumb?: { id: string; where: string; name: string }; children: ReactNode }) {
  // Docked cards only get tools while their view is being edited.
  const editing = !!tools
  return (
    <section aria-label={typeof title === 'string' ? title : 'docked card'} data-card={crumb?.id} data-where={crumb?.where} data-title={crumb?.name} className={cn(CARD, 'relative', look === 'plain' && 'border-transparent bg-transparent', look === 'plain' && editing && EDIT_PLAIN, look === 'accent' && 'border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_6%,var(--t-pane))]', editing && EDIT_OUTLINE, className)}>
      {(!noHeader || tools) && (
        <header
          className={cn(HEAD, noHeader && HEAD_FLOAT, dragId && 'cursor-grab active:cursor-grabbing')}
          draggable={!!dragId}
          onDragStart={(e) => {
            if (!dragId) return
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData('text/plain', dragId)
            useCardDrag.getState().set({ from: 'dock', id: dragId })
          }}
          title={dragId ? 'drag to another dock or into the page' : undefined}
        >
          {dragId && <GripVertical className="-ml-1 size-3.5 shrink-0 text-[var(--t-dim)]" aria-hidden />}
          <span className={HEAD_TITLE}>{title}</span>
          {aside && <span className={HEAD_META}>{aside}</span>}
          {tools}
        </header>
      )}
      {editing && onEdit && <EditCardButton title={typeof title === 'string' ? title : (crumb?.name ?? 'this card')} onClick={onEdit} />}
      <div className={BODY}>
        {align || valign ? (
          <Positioned line={line ?? ''} align={align} valign={valign}>
            {children}
          </Positioned>
        ) : (
          children
        )}
      </div>
    </section>
  )
}

/** The dock's title: just "dock", or the names of your docks to switch between when there are several. */
function DockSwitcher() {
  const docks = useTopLayout((s) => s.docks)
  const active = useTopLayout((s) => s.active)
  const switchDock = useTopLayout((s) => s.switchDock)
  if (docks.length < 2) return <>{docks[0]?.name ?? 'entities'}</>
  return (
    <span className="flex flex-wrap gap-1" role="tablist" aria-label="Entities cards">
      {docks.map((d) => (
        <button
          key={d.id}
          type="button"
          role="tab"
          aria-selected={d.id === active}
          onClick={() => switchDock(d.id)}
          className={cn('rounded-[var(--t-radius)] px-1.5 outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]', d.id === active ? 'bg-[var(--t-sel)] text-[var(--t-text)]' : 'text-[var(--t-dim)] hover:text-[var(--t-text)]')}
        >
          {d.name}
        </button>
      ))}
    </span>
  )
}

/**
 * A dock while editing. Docks are added to from the toolbar's Add menu (user 2026-11-20: the floating button in each
 * dock felt offset); pointing at a dock there lights this dock up (a solid outline, a tint over its cards and a
 * label saying where the new card goes), so it's obvious which dock it means. It takes no room of its own.
 */
function DockAddFrame({ side, words, dir, children }: { side: DockSide; words: string; dir: 'row' | 'col'; children: ReactNode }) {
  const hot = useDockHot((s) => s.side === side)
  return (
    <div className={cn('relative flex min-h-0 min-w-0 flex-1 rounded-[calc(var(--t-radius)+4px)] outline-2 outline-offset-2 transition-[outline-color] duration-150', dir === 'col' ? 'flex-col' : 'flex-row', hot ? 'outline-solid outline-[var(--t-cyan)]' : 'outline-dashed outline-transparent')}>
      {children}
      {hot && (
        <div aria-hidden className="pointer-events-none absolute inset-0 z-20 grid place-items-center rounded-[calc(var(--t-radius)+4px)] bg-[color-mix(in_oklab,var(--t-cyan)_12%,transparent)]">
          <span className="t-settings rounded-full border border-[var(--t-cyan)] bg-[var(--t-raised)] px-3 py-1 font-sans text-[13px] font-medium text-[var(--t-text)] shadow-lg">
            New card goes at the end of the {words}
          </span>
        </div>
      )}
    </div>
  )
}

/** A stack of side cards, resizable between each other. */
function PaneStack({ panes, dir, id, run }: { panes: SidePane[]; dir: 'row' | 'col'; id: string; run: (line: string) => void }) {
  // Headings and dividers take no share of the dock (user 2026-11-21: "a tiny box"): each rides along with the card
  // after it (or, at the end, the card before it), so only real cards split the space.
  const isHeading = isHeadingPane
  const groups: SidePane[][] = []
  let lead: SidePane[] = []
  for (const p of panes) {
    if (isHeading(p)) lead.push(p)
    else {
      groups.push([...lead, p])
      lead = []
    }
  }
  if (lead.length) {
    if (groups.length) groups[groups.length - 1].push(...lead)
    else groups.push(lead)
  }
  return (
    <Split id={id} dir={dir} className="flex-1">
      {groups.map((g, i) => {
        const main = g.find((p) => !isHeading(p)) ?? g[0]
        return (
          <Fragment key={main.id}>
            {i > 0 && <Handle dir={dir} />}
            <Area id={main.id} size={Math.round(100 / groups.length)} min={10}>
              {g.length === 1 ? (
                <SidePaneView pane={main} run={run} />
              ) : (
                <div className={cn('flex min-h-0 min-w-0 flex-1 gap-2', dir === 'col' ? 'flex-col' : 'flex-row')}>
                  {g.map((p) => (
                    <SidePaneView key={p.id} pane={p} run={run} />
                  ))}
                </div>
              )}
            </Area>
          </Fragment>
        )
      })}
    </Split>
  )
}

/** A side card's name for tabs and labels: your title, else what it shows. */
function usePaneName(p: SidePane) {
  const docks = useTopLayout((s) => s.docks)
  const logs = useEvents((s) => s.logs)
  if (p.title?.trim()) return p.title.trim()
  const k = paneKind(p)
  if (k.kind === 'tabs') return 'tabs'
  if (k.kind === 'events') return logById(logs, k.log).name
  if (k.kind === 'dock') return k.dock ? (docks.find((d) => d.id === k.dock)?.name ?? 'entities') : 'entities'
  return cardLabel(p.line)
}

function PaneTab({ p, on, onPick }: { p: SidePane; on: boolean; onPick: () => void }) {
  const name = usePaneName(p)
  const k = paneKind(p).kind
  return (
    <button
      type="button"
      role="tab"
      aria-selected={on}
      onClick={onPick}
      className={cn('flex shrink-0 items-center gap-1.5 rounded-[var(--t-radius)] border px-3 py-1 outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]', on ? 'border-[var(--t-border-strong)] bg-[var(--t-pane)] text-[var(--t-text)]' : 'border-transparent text-[var(--t-dim)] hover:text-[var(--t-text)]')}
    >
      <span aria-hidden className={cn('size-1.5 rounded-full', k === 'events' ? 'bg-[var(--t-amber)]' : k === 'dock' ? 'bg-[var(--t-cyan)]' : 'bg-[var(--t-violet)]')} />
      {name}
    </button>
  )
}

/** Tall screens with three or more side cards: one at a time, chosen by tabs. */
/** The tab each tabs card last showed (by card id, so it survives reordering and reloads). Per browser. */
const PICKS_KEY = 'ha-terminal-tab-picks'
const loadPick = (id: string) => {
  try {
    return (JSON.parse(localStorage.getItem(PICKS_KEY) ?? '{}') as Record<string, string>)[id]
  } catch {
    return undefined
  }
}
const savePick = (id: string, card: string) => {
  try {
    const all = JSON.parse(localStorage.getItem(PICKS_KEY) ?? '{}') as Record<string, string>
    localStorage.setItem(PICKS_KEY, JSON.stringify({ ...all, [id]: card }))
  } catch {
    /* per-viewer convenience only */
  }
}

function SideTabs({ id, panes, run, extra }: { id: string; panes: SidePane[]; run: (line: string) => void; extra?: ReactNode }) {
  const [pick, setPickState] = useState(() => loadPick(id))
  const setPick = (k: number) => {
    setPickState(panes[k].id)
    savePick(id, panes[k].id)
  }
  const i = Math.max(0, panes.findIndex((p) => p.id === pick))
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div role="tablist" aria-label="Cards in this tabs card" className="flex shrink-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
        {panes.map((p, k) => (
          <PaneTab key={p.id} p={p} on={k === i} onPick={() => setPick(k)} />
        ))}
        {extra}
      </div>
      <SidePaneView key={panes[i].id} pane={panes[i]} run={run} nested />
    </div>
  )
}

/** One side card: an entities card or events log (live), or any other card run like a grid card. */
function SidePaneView({ pane, run, nested }: { pane: SidePane; run: (line: string) => void; nested?: boolean }) {
  const docks = useTopLayout((s) => s.docks)
  const editing = useEditingPage()
  const name = usePaneName(pane)
  const k = paneKind(pane)
  const tools = editing ? <SideCardTools pane={pane} nested={nested} /> : undefined
  const common = { line: pane.line, onEdit: editing ? () => usePageCards.getState().show({ kind: 'card', tab: useTabs.getState().active, view: pane.id }) : undefined, tools, look: pane.look, noHeader: pane.noHeader, align: pane.align, valign: pane.valign, className: 'flex-1', dragId: editing && !nested ? pane.id : undefined, crumb: { id: pane.id, where: pane.side, name } }
  if (pane.tabs) {
    // A tabs card: its cards one at a time. While editing: add another tab, or split them back into cards.
    const cards = pane.tabs.map((c) => ({ ...c, side: pane.side }))
    const extra = editing && (
      <span className="ml-auto flex shrink-0 items-center gap-1 pl-1">
        <span
          draggable
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData('text/plain', pane.id)
            useCardDrag.getState().set({ from: 'dock', id: pane.id })
          }}
          title="drag this tabs card to another dock"
          className={cn(EDIT_TOOL, 'cursor-grab active:cursor-grabbing')}
        >
          <GripVertical className="size-3.5" />
        </span>
        <button type="button" onClick={() => usePageCards.getState().show({ kind: 'add', tab: useTabs.getState().active, into: pane.id })} className={EDIT_PILL}>
          <Plus className="size-3.5" /> tab
        </button>
        <button type="button" onClick={() => useTabs.getState().splitTabsCard(useTabs.getState().active, pane.id)} title="split back into separate cards" className={EDIT_PILL}>
          Split
        </button>
      </span>
    )
    return <SideTabs key={pane.id} id={pane.id} panes={cards} run={run} extra={extra} />
  }
  if (k.kind === 'events') {
    return (
      <Pane title={pane.title?.trim() || <EventsTitle log={k.log} />} aside={editing ? undefined : <EventsAside log={k.log} />} {...common}>
        <Tail log={k.log} />
      </Pane>
    )
  }
  if (k.kind === 'dock') {
    const fixed = k.dock ? docks.find((d) => d.id === k.dock) : undefined
    return (
      <Pane title={pane.title?.trim() || (fixed ? fixed.name : <DockSwitcher />)} {...common}>
        <Top run={(l) => void run(l)} dock={fixed?.id} look={pane.opts?.entities} />
      </Pane>
    )
  }
  if (isSpaceLine(pane.line)) return <DockSpace pane={pane} editing={editing} nested={nested} dragId={common.dragId} crumb={common.crumb} />
  if (pane.line.trim().split(/\s+/)[0] === 'heading') return <DockHeading pane={pane} editing={editing} nested={nested} dragId={common.dragId} crumb={common.crumb} />
  return (
    <Pane title={name} {...common}>
      {(() => {
        const own = cardWithOpts(pane.line, pane.opts)
        return own ? <div className="t-card-fill flex min-w-0 flex-col">{own}</div> : <CardOutput line={pane.line} />
      })()}
    </Pane>
  )
}

/**
 * A heading in a dock (user 2026-11-21): no card frame, just its words and rule, or with no words a divider between
 * the cards around it (up and down in a top or bottom dock). While editing: a dashed outline, a grip to drag it and
 * the usual Edit / remove.
 */
/** A drag handle's start for a docked piece (headings, dividers, spaces). */
const dockDragStart = (dragId: string) => (e: React.DragEvent) => {
  if (spaceResizing.on) return void e.preventDefault()
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', dragId)
  useCardDrag.getState().set({ from: 'dock', id: dragId })
}

function DockSpace({ pane, editing, nested, dragId, crumb }: { pane: SidePane; editing: boolean; nested?: boolean; dragId?: string; crumb: { id: string; where: string; name: string } }) {
  const across = pane.side === 'top' || pane.side === 'bottom'
  const rem = `${spaceRem(pane.line)}rem`
  const d = useDockEdit(pane, nested)
  return (
    <section
      aria-label="space"
      data-card={crumb.id}
      data-where={crumb.where}
      data-title={crumb.name}
      style={across ? { width: rem } : { height: rem }}
      className={cn('relative shrink-0', editing && EDIT_OUTLINE)}
    >
      {editing && (
        <span
          role="separator"
          aria-orientation={across ? 'vertical' : 'horizontal'}
          aria-label="Drag to change the space's size"
          title="drag to change the size"
          draggable={false}
          onPointerDown={(e) => startSpaceResize(e, useTabs.getState().active, pane.id, across)}
          className={cn('group/h absolute z-10 flex items-center justify-center', across ? '-right-1.5 inset-y-0 w-3 cursor-ew-resize' : 'inset-x-0 -bottom-1.5 h-3 cursor-ns-resize')}
        >
          <span className={cn('rounded-full bg-[color-mix(in_oklab,var(--t-cyan)_55%,transparent)] transition-colors group-hover/h:bg-[var(--t-cyan)]', across ? 'h-12 w-1' : 'h-1 w-12')} />
        </span>
      )}
      {editing && <EditChip name="the space" label={`space · ${spaceLabel(pane.line)}`} onDragStart={dragId ? dockDragStart(dragId) : undefined} prev={d.prev} next={d.next} across={across} onEdit={d.edit} onRemove={d.remove} />}
    </section>
  )
}

function DockHeading({ pane, editing, nested, dragId, crumb }: { pane: SidePane; editing: boolean; nested?: boolean; dragId?: string; crumb: { id: string; where: string; name: string } }) {
  const text = pane.title?.trim() || pane.line.trim().split(/\s+/).slice(1).join(' ')
  const across = pane.side === 'top' || pane.side === 'bottom'
  const d = useDockEdit(pane, nested)
  return (
    <section
      aria-label={text || 'divider'}
      data-card={crumb.id}
      data-where={crumb.where}
      data-title={crumb.name}
      style={headingSpace(pane.opts?.heading, across)}
      className={cn('relative flex min-w-0 shrink-0 gap-2', across ? 'items-stretch' : 'items-end', editing && cn(EDIT_OUTLINE, 'px-1.5 py-1'))}
    >
      <div className={cn('flex min-w-0 flex-1 gap-3', across ? 'justify-center' : 'items-end', !text && !across && 'items-center')}>
        {text ? <HeadingText text={text} opts={pane.opts?.heading} accent={pane.look === 'accent'} /> : <Divider opts={pane.opts?.heading} vertical={across} />}
      </div>
      {editing && (
        <EditChip
          name={text ? `the “${text}” heading` : 'the divider'}
          label={text ? 'heading' : 'divider'}
          onDragStart={dragId ? dockDragStart(dragId) : undefined}
          prev={d.prev}
          next={d.next}
          across={across}
          place={text && !across ? 'end' : 'middle'}
          onEdit={d.edit}
          onRemove={d.remove}
        />
      )}
    </section>
  )
}

function EventsTitle({ log }: { log?: string }) {
  const logs = useEvents((s) => s.logs)
  return <>{logById(logs, log).name}</>
}

/** An events log's corner: where its changes come from; click for its settings. */
function EventsAside({ log }: { log?: string }) {
  const logs = useEvents((s) => s.logs)
  return (
    <button type="button" onClick={() => useTermSettings.getState().show('events')} title="change what this events log shows (settings → events logs)" className={cn(T.dim, 'outline-none hover:text-[var(--t-text)] focus-visible:text-[var(--t-text)]')}>
      {SOURCE_SHORT[logById(logs, log).source]}
    </button>
  )
}

const ALERT_TONE = { warn: T.amber, info: T.cyan, bad: T.red, ok: T.green } as const
const ALERT_MARK = { warn: '!', info: '·', bad: '✗', ok: '✓' } as const

/** A live alert: one compact line, time first, like a log. */
function AlertLine({ a }: { a: Alert }) {
  return (
    <div role="status" className="flex gap-3 px-3 py-0.5 whitespace-pre">
      <span className={T.dim}>{new Date(a.at).toLocaleTimeString(undefined, { hour12: false })}</span>
      <span className={ALERT_TONE[a.level]}>{ALERT_MARK[a.level]}</span>
      <span className={a.level === 'info' ? T.muted : T.text}>{a.text}</span>
      {a.kind !== 'test' && <span className={cn(T.dim, 'opacity-60')}>settings → alerts to change</span>}
    </div>
  )
}

/** The thin bar down a block's left edge: how the command went. */
const BLOCK_BAR = {
  running: 'bg-[var(--t-cyan)] animate-pulse motion-reduce:animate-none',
  ok: 'bg-[color-mix(in_oklab,var(--t-green)_55%,transparent)]',
  error: 'bg-[var(--t-red)]',
  skipped: 'bg-[var(--t-border-strong)]',
} as const
const blockBtn = cn(T.dim, 'grid size-6 shrink-0 place-items-center rounded-[var(--t-radius)] outline-none hover:bg-[var(--t-sel)] hover:text-[var(--t-text)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]')

function BlockView({ b, onPin, onRerun, onAddToView, viewName }: { b: Block; onPin?: () => void; onRerun?: () => void; onAddToView?: () => void; viewName?: string }) {
  const symbol = usePromptPrefs((s) => s.symbol)
  const [copied, setCopied] = useState(false)
  const time = new Date(b.at).toLocaleTimeString(undefined, { hour12: false })
  if (b.alert) return <AlertLine a={b.alert} />
  const copy = (e: React.MouseEvent) => {
    e.stopPropagation()
    void navigator.clipboard?.writeText(b.line).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }
  return (
    <article className="group relative rounded-[var(--t-radius)] py-2.5 pr-3 pl-5 hover:bg-[var(--t-hover)] focus-within:bg-[var(--t-hover)]">
      <span aria-hidden className={cn('absolute inset-y-2.5 left-1.5 w-[3px] rounded-full', BLOCK_BAR[b.status])} />
      {/* Sticky, like an editor's sticky scroll (user 2026-11-19): while you scroll through a long output, its
          command stays pinned at the top of the session, so you always know what you're looking at. */}
      <header className="sticky -top-2 z-10 -mx-3 -ml-5 flex items-center gap-2 rounded-t-[var(--t-radius)] bg-[var(--t-surface)] py-0.5 pr-3 pl-5 group-hover:bg-[color-mix(in_oklab,var(--t-text)_4%,var(--t-surface))]">
        <span aria-hidden className={cn('absolute inset-y-1 left-1.5 w-[3px] rounded-full', BLOCK_BAR[b.status])} />
        <span className={T.violet}>{b.cwd ? `~/${b.cwd}` : '~'}</span>
        <span className={T.green}>{symbol}</span>
        <span className={cn(b.status === 'skipped' ? T.dim : T.text, 'min-w-0 flex-1 truncate')}>
          {b.op && b.op !== ';' && <span className={T.amber}>{b.op} </span>}
          {b.line}
          {b.via && <span className={T.dim}> · alias {b.via}</span>}
        </span>
        {/* Time and actions appear on hover (or when a button has focus). */}
        <span className="flex items-center gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
          <span className={cn(T.meta, 'mr-1 tabular-nums')}>
            {b.ms !== undefined ? `${b.ms < 1000 ? `${Math.round(b.ms)}ms` : `${(b.ms / 1000).toFixed(1)}s`} · ` : ''}
            {time}
          </span>
          <button type="button" onClick={copy} title={copied ? 'copied' : 'copy the command'} aria-label={`Copy ${b.line}`} className={blockBtn}>
            {copied ? <Check className="size-3.5 text-[var(--t-green)]" strokeWidth={2} /> : <Copy className="size-3.5" strokeWidth={1.5} />}
          </button>
          {onRerun && b.status !== 'running' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onRerun()
              }}
              title="run again"
              aria-label={`Run ${b.line} again`}
              className={blockBtn}
            >
              <RotateCw className="size-3.5" strokeWidth={1.5} />
            </button>
          )}
          {onAddToView && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onAddToView()
              }}
              title={`add to the ${viewName} view as a card (stays until you remove it)`}
              aria-label={`Add ${b.line} to the ${viewName} view`}
              className={blockBtn}
            >
              <LayoutGrid className="size-3.5" strokeWidth={1.5} />
            </button>
          )}
          {onPin && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onPin()
              }}
              title="pin above the session for now"
              aria-label={`Pin ${b.line}`}
              className={blockBtn}
            >
              <Pin className="size-3.5" strokeWidth={1.5} />
            </button>
          )}
        </span>
        {b.status === 'running' ? (
          <span className="size-2 animate-pulse rounded-full bg-[var(--t-cyan)]" aria-label="running" />
        ) : b.status === 'ok' ? (
          <span className={T.green} aria-label="succeeded">✓</span>
        ) : b.status === 'skipped' ? (
          <span className={T.dim} aria-label="skipped">↷</span>
        ) : (
          <span className={T.red} aria-label="failed">✗</span>
        )}
      </header>
      {b.out && <div className="mt-2 overflow-x-auto pl-3">{b.out}</div>}
    </article>
  )
}


export function TerminalView() {
  const [blocks, setBlocks] = useState<Block[]>([])
  const [cwd, setCwd] = useState<string | null>(null)
  const [history, setHistory] = useState<string[]>(loadHistory)
  const [pins, setPins] = useState<PinView[]>([])
  const nextId = useRef(1)
  const scroller = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  /** Set when a command runs: the next output always scrolls into view. */
  const stick = useRef(true)
  /** Content height at the last pin, to tell whether we were at the bottom. */
  const lastHeight = useRef(0)
  /** Visible height at the last pin (panes being dragged change it). */
  const lastClient = useRef(0)
  /** Until this time (ms), keep the newest output in view no matter how it grows. */
  const followUntil = useRef(0)
  const input = useRef<HTMLInputElement>(null)
  const booted = useRef(false)
  const cwdRef = useRef(cwd)
  useEffect(() => {
    cwdRef.current = cwd
  })
  const conn = useHa((s) => s.connection)
  const count = useHa((s) => Object.keys(s.entities).length)
  const themeName = useTermTheme((s) => s.name)
  const mode = useTermTheme((s) => s.mode)
  const custom = useTermTheme((s) => s.custom)
  const parts = useTermTheme((s) => s.parts)
  // The frame and screen effect in use: this theme's own, or whatever you chose for it (any theme, any of them).
  const slot = useCurrentSlot()
  const theme = { ...THEMES[themeName], frame: frameFor(themeName, mode, parts, slot), fx: fxFor(themeName, mode, parts, slot) }
  const light = shownMode(themeName, mode) === 'light'
  // Variables go on <html> so the drawer, palette and toasts (portals) match too.
  useEffect(() => applyTheme(themeName, mode, custom, slot), [themeName, mode, custom, slot])
  // Menus and windows: the contrast or soft style (menuStyle.ts).
  useApplyMenuStyle()
  // Ambient accent: tint the accents with the lights' colour (after the theme so it wins).
  useAmbientAccent()
  // Room and device names from HA areas (or the config), kept in step with the connection.
  useNames()
  // Wall screen: activity, dimming when idle, rotating views.
  useWallScreen()
  const kiosk = useWall((s) => s.kiosk)
  const kioskBar = useWall((s) => s.kioskBar)
  const showSettings = useTermSettings((s) => s.show)
  const [full, setFull] = useState(false)
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  // Editor conventions: Ctrl+, settings, Ctrl+= / Ctrl+- text size (also while typing in the prompt).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // F1, Ctrl+Shift+P: the command palette in actions mode; Ctrl+P: go to a view or entity (like VS Code).
      if (e.key === 'F1' || ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p')) {
        e.preventDefault()
        return usePalette.getState().show('>')
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault()
        return useProblemsPanel.getState().toggle()
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault()
        return usePalette.getState().show('')
      }
      // Alt+1…9: jump to that view (not while kiosk mode hides the views).
      if (e.altKey && !e.ctrlKey && !e.metaKey && /^[1-9]$/.test(e.key) && !useWall.getState().kiosk) {
        const t = useTabs.getState().tabs[Number(e.key) - 1]
        if (t) {
          e.preventDefault()
          useTabs.getState().setActive(t.id)
        }
        return
      }
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      // Ctrl+R anywhere in the Terminal searches history instead of reloading the page.
      // (Ctrl+Shift+R still hard-reloads.) If the prompt already handled it, just stop the reload.
      if (e.key.toLowerCase() === 'r' && !e.shiftKey) {
        const handled = e.defaultPrevented && document.activeElement === input.current
        e.preventDefault()
        if (!handled) usePromptInsert.getState().startSearch()
        return
      }
      if (e.key === ',') showSettings()
      else if (e.key === '=' || e.key === '+') stepSize(1)
      else if (e.key === '-') stepSize(-1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showSettings])
  useHotkeys('slash', (e) => {
    e.preventDefault()
    input.current?.focus()
  })

  /** Pin to the bottom for the next 2 s (late data, fonts, video), checking every 100 ms. */
  function follow() {
    followUntil.current = Date.now() + 2000
    const tick = () => {
      const el = scroller.current
      if (!el || Date.now() > followUntil.current) return
      el.scrollTop = el.scrollHeight
      lastHeight.current = el.scrollHeight
      lastClient.current = el.clientHeight
      setTimeout(tick, 100)
    }
    setTimeout(tick, 0)
  }

  const update = (id: number, patch: Partial<Block>) => setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)))

  const addPin = (line: string, out: ReactNode, collapsed?: boolean, size?: { w?: number; h?: number }) =>
    setPins((ps) => [...ps, { id: nextId.current++, line, out, collapsed, w: size?.w, h: size?.h }].slice(-MAX_PINS))
  // Pins are remembered: saved on every change, but only once the saved ones were restored.
  const pinsRestored = useRef(false)
  useEffect(() => {
    if (pinsRestored.current) savePins(pins)
  }, [pins])

  /** Build the context a command runs with. */
  const page = useTabs((s) => s.tabs.find((t) => t.id === s.active) ?? s.tabs[0])
  // This page's side columns: entities cards and events logs, left or right (portrait puts them all underneath).
  // Docks: left and right edges, and full-width top and bottom docks (a view can have all four).
  const { left: leftPanes, right: rightPanes, top: topPanes, bottom: bottomPanes } = sides(page)
  const hasCards = page.views.length > 0
  const showSession = page.terminal !== 'none'
  const editingPage = useTabs((s) => s.editing === page.id)
  const place = page.terminal
  // Settings' card editor previews cards with the same runner.
  useEffect(() => {
    useViewRunner.setState({ run: runView, act: (line) => void run(line) })
  })
  /** Run a look-only command for a tab's view (like a pin). */
  function runView(line: string): Promise<Result> {
    const words = tokenize(line)
    const cmd = find(words[0] ?? '')
    if (!cmd || !PINNABLE.includes(cmd.name)) return Promise.resolve({ ok: false, out: <Err>not a view: {line} · views can be {PINNABLE.join(' ')}</Err> })
    return Promise.resolve(cmd.run(makeCtx(words.slice(1), null, line)))
  }

  function makeCtx(args: string[], here: string | null, line: string, signal: AbortSignal = new AbortController().signal): Ctx {
    return {
      args,
      line,
      signal,
      run: (l) => void run(l),
      cwd: here,
      setCwd: (c) => {
        cwdRef.current = c
        setCwd(c)
      },
      entities: useHa.getState().entities,
      clear: () => setBlocks([]),
      history: [...history, line],
      setTail: (m) => useEvents.getState().update(useEvents.getState().logs[0].id, { source: m === 'all' ? 'all' : 'cards' }),
      pin: async (inner) => {
        const words = tokenize(inner)
        const cmd = find(words[0] ?? '')
        if (!cmd || !PINNABLE.includes(cmd.name)) {
          return { ok: false, out: <Err>only views can be pinned: {PINNABLE.join(' ')}</Err> }
        }
        const res: Result = await cmd.run(makeCtx(words.slice(1), cwdRef.current, inner))
        if (!res.ok) return res
        addPin(inner, res.out)
        return { ok: true, out: <Hint>pinned “{inner}” above · unpin to remove</Hint> }
      },
      unpin: (which) => {
        if (!pins.length) return { ok: true, out: <Hint>nothing pinned</Hint> }
        if (which === 'all') {
          setPins([])
          return { ok: true, out: <Hint>unpinned everything</Hint> }
        }
        const i = which ? parseInt(which, 10) - 1 : pins.length - 1
        if (!(i >= 0 && i < pins.length)) return { ok: false, out: <Err>pins: 1–{pins.length} or all</Err> }
        const gone = pins[i]
        setPins((ps) => ps.filter((p) => p.id !== gone.id))
        return { ok: true, out: <Hint>unpinned “{gone.line}”</Hint> }
      },
    }
  }

  /** Chains in flight; Ctrl+C aborts them all (a sleeping step stops, later steps don't run). */
  const chains = useRef(new Set<AbortController>())
  function cancelChains() {
    if (!chains.current.size) return false
    for (const c of chains.current) c.abort()
    chains.current.clear()
    return true
  }

  async function run(line: string) {
    stick.current = true // running a command always brings you back down
    follow()
    setHistory((h) => {
      const next = [...h.filter((x) => x !== line), line].slice(-200)
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
      } catch {
        /* storage blocked: history stays in memory */
      }
      return next
    })
    let steps: Step[]
    try {
      steps = isChain(line) ? expand(line) : [{ line, op: ';' }]
    } catch (e) {
      const id = nextId.current++
      setBlocks((bs) => [...bs.slice(-150), { id, line, cwd: cwdRef.current, at: Date.now(), status: 'error', ms: 0, out: <Err>{(e as Error).message}</Err> }])
      return
    }
    const ctl = new AbortController()
    chains.current.add(ctl)
    const chained = steps.length > 1
    let ok = true
    for (const step of steps) {
      if (ctl.signal.aborted) break
      // Shell rules: && runs only after success, || only after failure; a skipped step keeps the last result.
      if ((step.op === '&&' && !ok) || (step.op === '||' && ok)) {
        // Build the block now: React runs the updater later, after ok may have changed.
        const block: Block = { id: nextId.current++, line: step.line, cwd: cwdRef.current, at: Date.now(), status: 'skipped', via: step.via, op: step.op, out: <Hint>skipped · the step before {ok ? 'worked' : 'failed'}</Hint> }
        setBlocks((bs) => [...bs.slice(-150), block])
        continue
      }
      ok = await runOne(step.line, ctl.signal, chained ? step : { ...step, op: ';' })
    }
    chains.current.delete(ctl)
  }

  /** Run one command into its own block. Resolves true when it worked. */
  async function runOne(line: string, signal: AbortSignal, step?: Step): Promise<boolean> {
    const words = tokenize(line)
    const cmd = find(words[0] ?? '')
    if (cmd?.name === 'clear') {
      setBlocks([])
      return true
    }
    const id = nextId.current++
    const here = cwdRef.current
    setBlocks((bs) => [...bs.slice(-150), { id, line, cwd: here, at: Date.now(), status: 'running', via: step?.via, op: step?.op }])
    if (!cmd) {
      const close = COMMANDS.filter((c) => c.name.startsWith((words[0] ?? '').slice(0, 2))).map((c) => c.name)
      update(id, {
        status: 'error',
        ms: 0,
        out: (
          <>
            <Err>command not found: {words[0]}</Err>
            <Hint>{close.length ? `did you mean: ${close.join('  ')}` : 'try help'}</Hint>
          </>
        ),
      })
      return false
    }
    const t0 = performance.now()
    try {
      const res = await cmd.run(makeCtx(words.slice(1), here, line, signal))
      const ms = performance.now() - t0
      update(id, { status: res.ok ? 'ok' : 'error', ms, out: res.out })
      useLastRun.getState().set(res.ok, ms)
      return res.ok
    } catch (e) {
      update(id, { status: 'error', ms: performance.now() - t0, out: <Err>{(e as Error)?.message ?? 'failed'}</Err> })
      useLastRun.getState().set(false, performance.now() - t0)
      return false
    }
  }

  // Live alerts: compare each HA update with the last, and feed what matters into the session.
  useEffect(() => useHa.subscribe((s, prev) => {
    if (s.entities === prev.entities) return
    for (const a of detect(prev.entities, s.entities)) deliver(a)
  }), [])
  // Home Assistant's own notifications, as they appear (built-in alert, read-only).
  useEffect(() => (conn ? watchNotifications(conn) : undefined), [conn])
  // The same dashboard on every screen: settings kept in Home Assistant for your user (Settings → Sync & backup).
  useEffect(() => (conn ? startSync(conn) : undefined), [conn])
  // Which lights count in "lights on" (skips Z-Wave Basic, hidden and config lights).
  useEffect(() => {
    if (conn) void loadLightRules(conn)
  }, [conn])
  const unread = useRef(0)
  useEffect(() => {
    const title = document.title
    const onVisible = () => {
      if (document.hidden) return
      unread.current = 0
      document.title = title
    }
    document.addEventListener('visibilitychange', onVisible)
    const unsub = useAlertFeed.subscribe((s, prev) => {
      if (s.n === prev.n || !s.last) return
      const a = s.last
      setBlocks((bs) => [...bs.slice(-150), { id: nextId.current++, line: a.text, cwd: null, at: a.at, status: 'ok', alert: a }])
      // Background tab: count unread alerts in the title, like a chat app.
      if (document.hidden) {
        unread.current += 1
        document.title = `(${unread.current}) ${title}`
      }
    })
    return () => {
      unsub()
      document.removeEventListener('visibilitychange', onVisible)
      document.title = title
    }
  }, [])

  // Greeting + an initial status once the house is loaded.
  useEffect(() => {
    if (booted.current || !conn || !count) return
    booted.current = true
    setBlocks([
      {
        id: nextId.current++,
        line: '',
        cwd: null,
        at: Date.now(),
        status: 'ok',
        out: (
          <div>
            <div className={T.text}>
              home <span className={T.dim}>·</span> <span className={T.muted}>connected to Home Assistant {conn.haVersion}</span>{' '}
              <span className={T.dim}>·</span> <span className={T.muted}>{count} entities</span>
            </div>
            <Hint>
              try <span className="text-[var(--t-cyan)]">status</span>, <span className="text-[var(--t-cyan)]">cd living</span>,{' '}
              <span className="text-[var(--t-cyan)]">dim ceiling 40</span>, <span className="text-[var(--t-cyan)]">cam</span>,{' '}
              <span className="text-[var(--t-cyan)]">net 72</span> · <span className="text-[var(--t-cyan)]">help</span> lists everything
            </Hint>
          </div>
        ),
      },
    ])
    void run('status')
    // Bring back the pins from last time (they re-run, so they're live).
    void (async () => {
      for (const p of loadPins()) {
        const res = await runView(p.line).catch(() => null)
        if (res?.ok) addPin(p.line, res.out, p.collapsed, { w: p.w, h: p.h })
      }
      pinsRestored.current = true
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn, count])

  // Stick to the bottom: output that grows after it renders (charts, video, history)
  // keeps the view pinned, unless you've scrolled up to read something.
  // Decided from positions, not scroll events (those pause in background tabs):
  // were we at the bottom of the content as it was *before* this growth?
  useEffect(() => {
    const el = scroller.current
    const body = content.current
    if (!el || !body) return
    const pin = () => {
      const wasAtBottom = el.scrollTop + (lastClient.current || el.clientHeight) >= lastHeight.current - 48
      if (stick.current || wasAtBottom) el.scrollTop = el.scrollHeight
      stick.current = false
      lastHeight.current = el.scrollHeight
      lastClient.current = el.clientHeight
    }
    // ResizeObserver catches size-only changes (video getting its real shape);
    // MutationObserver catches new output even when the tab isn't rendering.
    const ro = new ResizeObserver(pin)
    ro.observe(body)
    ro.observe(el) // the pane itself resizing (pins opening, dragging a divider)
    const mo = new MutationObserver(pin)
    mo.observe(body, { childList: true, subtree: true, characterData: true, attributes: true })
    pin()
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [])
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    if (stick.current || el.scrollTop + el.clientHeight >= lastHeight.current - 48) el.scrollTop = el.scrollHeight
    stick.current = false
    lastHeight.current = el.scrollHeight
    lastClient.current = el.clientHeight
  }, [blocks])

  const picker = (
    <button
      type="button"
      onClick={() => showSettings()}
      title="settings: look, panes, alerts, aliases, dashboards (Ctrl+,)"
      aria-label="Settings"
      className={cn(T.dim, 'flex items-center gap-1.5 rounded-[var(--t-radius)] px-1.5 outline-none hover:text-[var(--t-text)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]')}
    >
      <Settings2 className="size-3.5" strokeWidth={1.5} />
      <span>settings</span>
    </button>
  )
  // Header controls, left to right: edit pencil · search · settings · full screen (always far right). Dashboards live in Settings.
  // In kiosk mode (with the views bar kept) only the views show: no edit, search, settings or full screen.
  const links = kiosk ? null : (
    <>
      {/* The edit pencil sits on the right, where Home Assistant has it. */}
      <ViewEditButton />
      <button type="button" onClick={() => usePalette.getState().show('')} title="go to a view or entity (Ctrl+P) · type > for actions (Ctrl+Shift+P)" className={cn(T.dim, 'outline-none hover:text-[var(--t-text)] focus-visible:text-[var(--t-text)]')}>
        search
      </button>
      {picker}
      <button
        type="button"
        onClick={() => void toggleFullscreen()}
        aria-label={full ? 'Exit full screen' : 'Full screen'}
        title={full ? 'exit full screen (or type fs)' : 'full screen (or type fs)'}
        className={cn(T.dim, 'outline-none hover:text-[var(--t-text)] focus-visible:text-[var(--t-text)]')}
      >
        {full ? <Minimize2 className="size-3.5" strokeWidth={1.5} /> : <Maximize2 className="size-3.5" strokeWidth={1.5} />}
      </button>
    </>
  )

  const header =
    theme.frame === 'macos' ? (
      <header className="relative flex items-center gap-4 border-b border-[var(--t-border-soft)] px-4 py-2.5">
        <span className="flex gap-2" aria-hidden>
          <span className="size-3 rounded-full bg-[#ff5f57]" />
          <span className="size-3 rounded-full bg-[#febc2e]" />
          <span className="size-3 rounded-full bg-[#28c840]" />
        </span>
        <TabStrip />
        <span className={cn(T.muted, 'pointer-events-none absolute left-1/2 hidden -translate-x-1/2 font-[system-ui] text-[13px] font-medium xl:inline')}>
          home — ha-shell — zsh
        </span>
        <span className="flex-1" />
        {links}
      </header>
    ) : theme.frame === 'vscode' ? (
      <header className="flex items-stretch gap-5 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-4 text-[length:calc(var(--t-size)*0.85)] tracking-wide uppercase">
        <TabStrip vscode />
        <span className="flex-1" />
        <span className="flex items-center gap-4 normal-case tracking-normal">
          <span className={T.muted}>zsh</span>
          {links}
        </span>
      </header>
    ) : (
      <header className="flex items-center gap-4 px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-[var(--t-dot)]" />
          <span className="size-2.5 rounded-full bg-[var(--t-dot)]" />
          <span className="size-2.5 rounded-full bg-[var(--t-dot)]" />
        </span>
        <span className={cn(T.muted, 'hidden lg:inline')}>
          home <span className={T.dim}>—</span> ha-shell
        </span>
        <TabStrip />
        <span className="flex-1" />
        {links}
      </header>
    )

  // The one session (history, pins, the prompt): shown in whichever page has a terminal section.
  const session = (
          <section aria-label="Session" className="flex min-h-0 flex-1 flex-col rounded-[var(--t-radius)] border border-[var(--t-border)] bg-[var(--t-surface)]">
            {/* Pins and the log share the session: drag the line between them. */}
            <Split id="session" dir="col" panelIds={pins.length ? ['pins', 'log'] : ['log']} className="flex-1">
              {pins.length > 0 && (
                <>
                  <Area id="pins" size={42} min={15}>
                    <PinStrip pins={pins} setPins={setPins} />
                  </Area>
                  <Handle dir="col" />
                </>
              )}
              <Area key="log" id="log" size={58} min={20}>
              <div className="flex min-h-0 flex-1">
              <div
                ref={scroller}
                className="min-h-0 min-w-0 flex-1 overflow-y-auto p-2 [scrollbar-color:var(--t-dot)_transparent] [scrollbar-width:thin]"
                onWheel={(e) => {
                  if (e.deltaY < 0) followUntil.current = 0
                }}
                onTouchMove={() => {
                  followUntil.current = 0
                }}
                onClick={() => {
                  if (!window.getSelection()?.toString()) input.current?.focus()
                }}
              >
                <div ref={content} className="space-y-1.5">
                  {blocks.map((b) => (
                    <BlockView
                      key={b.id}
                      b={b}
                      onPin={
                        b.status === 'ok' && b.out && PINNABLE.includes(find(tokenize(b.line)[0] ?? '')?.name ?? '')
                          ? () => {
                              // Move the view up (don't re-run): the block keeps a note instead.
                              addPin(b.line, b.out)
                              update(b.id, { out: <Hint>pinned above ↑</Hint> })
                            }
                          : undefined
                      }
                      onRerun={() => void run(b.line)}
                      viewName={page.name}
                      onAddToView={
                        !page.locked && b.status === 'ok' && b.out && PINNABLE.includes(find(tokenize(b.line)[0] ?? '')?.name ?? '')
                          ? () => {
                              // A proper card on this view: saved, locked like any other, removable with undo.
                              const before = useTabs.getState().tabs
                              useTabs.getState().addView(page.id, b.line, moduleFor(b.line)?.size ?? 'half')
                              toast(`Added ${cardLabel(b.line)} to ${page.name}`, { duration: 8000, action: { label: 'Undo', onClick: () => useTabs.getState().restoreTabs(before) } })
                            }
                          : undefined
                      }
                    />
                  ))}
                </div>
              </div>
              <Minimap scroller={scroller} content={content} on={!page.noMinimap} />
              </div>
              </Area>
            </Split>
            <div className="p-2 pt-0">
              <Prompt ref={input} cwd={cwd} history={history} onRun={(l) => void run(l)} onClear={() => setBlocks([])} onCancel={cancelChains} />
            </div>
          </section>
  )
  const board = <Board key={page.id} tab={page} runView={runView} />

  const body = (
    <>
      {(!kiosk || kioskBar) && header}
      {!kiosk && <Breadcrumbs />}
      {kiosk && <KioskExit />}
      <DimOverlay />
      <PageCardDialogs />
      <CamZoom />
      <MoreInfo />
      <ActionPalette />
      <BootLog />
      <ProblemsPanel />
      <CrtScreen />
      {editingPage && <EditBar tab={page} />}
      {/* Every page is built the same way: left column · cards and/or the terminal · right column. */}
      <main
        className="relative flex min-h-0 flex-1 px-3 pb-3"
        // The breadcrumbs follow the card you point at or click (only when it changes).
        onPointerOver={(e) => {
          const c = crumbFrom(e.target, page.id)
          const now = useCrumbs.getState().at
          if (c && (c.id !== now?.id || c.name !== now.name)) useCrumbs.getState().set(c)
        }}
        onFocusCapture={(e) => {
          const c = crumbFrom(e.target, page.id)
          if (c) useCrumbs.getState().set(c)
        }}
      >
        {editingPage && <DockDropZones page={page} />}
        {(() => {
          // One dock: its cards side by side (each resizable), or one at a time with tabs if you chose that.
          const dock = (panes: SidePane[], d: DockSide, dir: 'row' | 'col') => {
            const stack = <PaneStack panes={panes} dir={dir} id={`${page.id}-${d}-${panes.map((x) => x.id).join('-')}`} run={run} />
            if (!editingPage) return stack
            // While editing: the dock lights up when the toolbar's Add menu points at it.
            return (
              <DockAddFrame side={d} words={dockWords(d)} dir={dir}>
                {stack}
              </DockAddFrame>
            )
          }
          const center =
            hasCards && showSession ? (
              // Cards and the terminal share the middle: drag the line between them.
              <Split id={`page-${page.id}-center-${place}`} dir={place === 'below' ? 'col' : 'row'} panelIds={place === 'left' ? ['terminal', 'cards'] : ['cards', 'terminal']} className="flex-1">
                {place === 'left' && (
                  <>
                    <Area id="terminal" size={38} min={15}>
                      {session}
                    </Area>
                    <Handle dir="row" />
                  </>
                )}
                <Area id="cards" size={place === 'below' ? 64 : 62} min={20}>
                  {board}
                </Area>
                {place !== 'left' && (
                  <>
                    <Handle dir={place === 'below' ? 'col' : 'row'} />
                    <Area id="terminal" size={place === 'below' ? 36 : 38} min={15}>
                      {session}
                    </Area>
                  </>
                )}
              </Split>
            ) : showSession ? (
              session
            ) : (
              board
            )
          const body = (
            <Split id={`page-${page.id}-wide`} dir="row" panelIds={[...(leftPanes.length ? ['left'] : []), 'center', ...(rightPanes.length ? ['side'] : [])]} className="flex-1">
              {leftPanes.length > 0 && (
                <>
                  <Area id="left" size={24} min={12}>
                    {dock(leftPanes, 'left', 'col')}
                  </Area>
                  <Handle dir="row" />
                </>
              )}
              <Area id="center" size={70} min={30}>
                {center}
              </Area>
              {rightPanes.length > 0 && (
                <>
                  <Handle dir="row" />
                  <Area id="side" size={30} min={12}>
                    {dock(rightPanes, 'right', 'col')}
                  </Area>
                </>
              )}
            </Split>
          )
          if (!topPanes.length && !bottomPanes.length) return body
          // The top and bottom docks: drag the line between a dock and the page to make it taller or shorter. With
          // only one of them the group keeps the id it had when there was one strip, so saved heights carry over.
          const both = topPanes.length > 0 && bottomPanes.length > 0
          const topId = both ? 'top' : 'strip'
          const bottomId = both ? 'bottom' : 'strip'
          const groupId = both ? `page-${page.id}-docks-tb` : `page-${page.id}-strip-${topPanes.length ? 'top' : 'bottom'}`
          return (
            <Split id={groupId} dir="col" panelIds={[...(topPanes.length ? [topId] : []), 'body', ...(bottomPanes.length ? [bottomId] : [])]} className="flex-1">
              {topPanes.length > 0 && (
                <>
                  <Area id={topId} size={both ? 25 : 30} min={12}>
                    {dock(topPanes, 'top', 'row')}
                  </Area>
                  <Handle dir="col" />
                </>
              )}
              <Area id="body" size={both ? 50 : 70} min={25}>
                {body}
              </Area>
              {bottomPanes.length > 0 && (
                <>
                  <Handle dir="col" />
                  <Area id={bottomId} size={both ? 25 : 30} min={12}>
                    {dock(bottomPanes, 'bottom', 'row')}
                  </Area>
                </>
              )}
            </Split>
          )
        })()}
      </main>

      {!kiosk && <StatusLine cwd={cwd} />}
      <SettingsPopup />
    </>
  )

  const shellCls = cn('relative flex flex-col leading-relaxed', T.text, T.font, theme.fx === 'phosphor' && 'tele-crt', theme.fx === 'vapor' && 'tele-vapor')

  // The window frame, the bezel and the screen (with its effect) combine freely (user 2026-11-20). The three layers
  // are always there, in the same order, and only their look changes: switching effect or frame used to change the
  // nesting, which made React rebuild everything inside, the open Settings window included (it jumped to the
  // top; user 2026-11-21).
  const vapor = theme.fx === 'vapor'
  const bezel = vapor && bezelFor(parts, slot)
  const mac = theme.frame === 'macos'
  return (
    <div
      className={cn(
        'flex h-screen items-stretch',
        mac &&
          (light
            ? 'bg-[radial-gradient(ellipse_at_20%_10%,#d9ccff_0%,transparent_55%),radial-gradient(ellipse_at_85%_90%,#b7e3f7_0%,transparent_50%),linear-gradient(160deg,#f1f1fb,#dfe4ee)]'
            : 'bg-[radial-gradient(ellipse_at_20%_10%,#3a2a6b_0%,transparent_55%),radial-gradient(ellipse_at_85%_90%,#0e4b6e_0%,transparent_50%),linear-gradient(160deg,#141022,#06070c)]'),
      )}
    >
      {/* The bezel: a monitor frame round a curved screen (vapor), or nothing at all. */}
      <div className={cn('flex min-h-0 min-w-0 flex-1', bezel && cn('p-1.5', light ? 'bg-[#d6cfbf]' : 'bg-black', mac && 'rounded-[12px]'))}>
        <div className={cn(shellCls, 'min-h-0 min-w-0 flex-1 overflow-hidden', bezel && 'rounded-[28px/22px]', !vapor && mac ? cn('backdrop-blur-2xl', light ? 'bg-[rgba(248,248,250,0.66)]' : 'bg-[rgba(22,22,24,0.72)]') : T.bg)}>
          {body}
          {vapor && <div aria-hidden className={cn('tele-vapor-screen pointer-events-none absolute inset-0 z-10', bezel && 'rounded-[28px/22px]')} />}
          {theme.fx === 'phosphor' && <div aria-hidden className="tele-scanlines pointer-events-none absolute inset-0 z-10" />}
        </div>
      </div>
    </div>
  )
}
