// The pin strip above the session. Pins size to their content: a camera pin takes exactly the width
// its 16:9 picture needs at the strip's height, everything else shares the rest. Drag a pin's header
// to reorder, collapse it to a slim card, send it to a tab, or pop a camera out into a floating window.
import { ChevronsLeftRight, ChevronsRightLeft, GripVertical, PictureInPicture2, Pin, X } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { cn } from '@/lib/utils'
import { T } from './theme'
import { useTabs } from './tabs'
import { useCardDrag } from './pageCards'
import { popOut, type PinView } from './pinStore'
import { cardLabel } from './cardLabel'
import { BODY, CARD, HEAD, HEAD_BTN, HEAD_META, HEAD_TITLE, HEAD_TOOLS } from './chrome'

const isCam = (line: string) => /^\s*cam\b/.test(line)
const icon = HEAD_BTN

export function PinStrip({ pins, setPins }: { pins: PinView[]; setPins: (f: (ps: PinView[]) => PinView[]) => void }) {
  const [drag, setDrag] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const move = (from: number, to: number) =>
    setPins((ps) => {
      const a = [...ps]
      const [p] = a.splice(from, 1)
      a.splice(from < to ? to - 1 : to, 0, p)
      return a
    })
  return (
    <div className="flex min-h-0 flex-1 items-stretch gap-2 overflow-x-auto p-2 pb-0 [scrollbar-width:thin]" onDragEnd={() => (setDrag(null), setOver(null))}>
      {pins.map((p, i) => (
        <PinCard
          key={p.id}
          p={p}
          i={i}
          dragging={drag === i}
          dropBefore={over === i && drag !== null && drag !== i && drag !== i - 1}
          onDragStart={() => {
            setDrag(i)
            // Dragging a pin opens the view for editing (unless it's locked) so it can land in a dock or the grid.
            const tabs = useTabs.getState()
            const view = tabs.tabs.find((t) => t.id === tabs.active)
            const auto = !!view && !view.locked && tabs.editing !== view.id
            if (view && !view.locked) {
              if (auto) tabs.setEditing(view.id)
              useCardDrag.getState().set({ from: 'pin', id: String(p.id), line: p.line, take: () => setPins((ps) => ps.filter((x) => x.id !== p.id)), autoEdit: auto })
            }
          }}
          onDragOver={(e) => {
            if (drag === null) return
            e.preventDefault()
            const r = e.currentTarget.getBoundingClientRect()
            setOver(e.clientX > r.left + r.width / 2 ? i + 1 : i)
          }}
          onDrop={(e) => {
            e.preventDefault()
            if (drag !== null && over !== null) move(drag, over)
            setDrag(null)
            setOver(null)
          }}
          onToggle={() => setPins((ps) => ps.map((x) => (x.id === p.id ? { ...x, collapsed: !x.collapsed } : x)))}
          onClose={() => setPins((ps) => ps.filter((x) => x.id !== p.id))}
          onResize={(size) => setPins((ps) => ps.map((x) => (x.id === p.id ? { ...x, ...size } : x)))}
        />
      ))}
      {drag !== null && over === pins.length && <div className="w-0.5 shrink-0 rounded-full bg-[var(--t-cyan)]" />}
    </div>
  )
}

function PinCard({ p, i, dragging, dropBefore, onDragStart, onDragOver, onDrop, onToggle, onClose, onResize }: { p: PinView; i: number; dragging: boolean; dropBefore: boolean; onDragStart: () => void; onDragOver: (e: DragEvent<HTMLElement>) => void; onDrop: (e: DragEvent<HTMLElement>) => void; onToggle: () => void; onClose: () => void; onResize: (size: { w?: number; h?: number }) => void }) {
  const box = useRef<HTMLElement>(null)
  const cam = isCam(p.line)
  const [camW, setCamW] = useState<number | null>(null)
  // Select the raw list and filter outside: a new array from the selector re-renders forever.
  const allTabs = useTabs((s) => s.tabs)
  // Locked views don't take new cards from here.
  const tabs = allTabs.filter((t) => !t.locked)
  const [resizing, setResizing] = useState(false)

  /** Drag an edge or the corner: width, height or both. Height stops at the strip's height. */
  const startResize = (e: React.PointerEvent<HTMLElement>, axis: 'x' | 'y' | 'xy') => {
    const el = box.current
    const strip = el?.parentElement
    if (!el || !strip) return
    e.preventDefault()
    e.stopPropagation()
    const r = el.getBoundingClientRect()
    const x0 = e.clientX
    const y0 = e.clientY
    const maxH = strip.clientHeight - 8
    setResizing(true)
    const move = (ev: PointerEvent) => {
      const size: { w?: number; h?: number } = {}
      if (axis !== 'y') size.w = Math.round(Math.max(200, r.width + ev.clientX - x0))
      if (axis !== 'x') size.h = Math.round(Math.max(120, Math.min(maxH, r.height + ev.clientY - y0)))
      onResize(size)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      setResizing(false)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up, { once: true })
  }
  const sized = !p.collapsed && (p.w !== undefined || p.h !== undefined)

  // Camera pins: width = what the 16:9 picture needs at this height (header, caption and padding aside).
  useEffect(() => {
    if (!cam || p.collapsed || !box.current) return
    const el = box.current
    // 86 px = the 36 px header, the one-line caption and the body padding.
    const ro = new ResizeObserver(() => setCamW(Math.max(220, Math.round((el.clientHeight - 86) * (16 / 9) + 26))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [cam, p.collapsed])

  return (
    <>
      {dropBefore && <div className="w-0.5 shrink-0 rounded-full bg-[var(--t-cyan)]" />}
      <section
        ref={box}
        aria-label={`Pinned: ${p.line}`}
        onDragOver={onDragOver}
        onDrop={onDrop}
        style={p.collapsed ? undefined : { width: p.w ?? (cam && camW ? camW : undefined), height: p.h }}
        className={cn(
          CARD,
          'relative',
          p.collapsed ? 'w-44 flex-none' : p.w !== undefined || cam ? 'flex-none' : 'min-w-[200px] flex-1',
          p.h !== undefined && 'self-start',
          dragging && 'opacity-40',
          resizing && 'ring-1 ring-[var(--t-cyan)]',
        )}
      >
        <header draggable onDragStart={(e) => (e.dataTransfer.setData('text/plain', p.line), (e.dataTransfer.effectAllowed = 'move'), onDragStart())} className={cn(HEAD, 'cursor-grab pl-2 active:cursor-grabbing')} title={`${p.line} · drag to reorder, or into a dock or the page`}>
          <GripVertical className={cn(T.dim, 'size-3.5 shrink-0')} aria-hidden />
          <Pin className={cn(T.violet, 'size-3.5 shrink-0')} strokeWidth={1.5} aria-hidden />
          <span className={HEAD_TITLE}>{cardLabel(p.line)}</span>
          <span className={cn(HEAD_META, 'tabular-nums')}>{i + 1}</span>
          <span className={HEAD_TOOLS}>
          {cam && !p.collapsed && (
            <button type="button" className={icon} onClick={() => void popOut(box.current)} aria-label="Pop out the camera" title="pop out: a floating window that stays on top">
              <PictureInPicture2 className="size-3.5" strokeWidth={1.5} />
            </button>
          )}
          {tabs.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                if (!e.target.value) return
                useTabs.getState().addView(e.target.value, p.line, cam ? 'wide' : 'medium')
                onClose()
              }}
              aria-label={`Add ${p.line} to a view`}
              title="add to a view as a card (and unpin)"
              className={cn(HEAD_BTN, 'w-7 cursor-pointer appearance-none bg-transparent text-center')}
            >
              <option value="">→</option>
              {tabs.map((t) => (
                <option key={t.id} value={t.id}>
                  add to view: {t.name}
                </option>
              ))}
            </select>
          )}
          <button type="button" className={icon} onClick={onToggle} aria-label={p.collapsed ? `Expand ${p.line}` : `Collapse ${p.line}`} title={p.collapsed ? 'expand' : 'collapse'}>
            {p.collapsed ? <ChevronsLeftRight className="size-3.5" strokeWidth={1.5} /> : <ChevronsRightLeft className="size-3.5" strokeWidth={1.5} />}
          </button>
          <button type="button" className={icon} onClick={onClose} aria-label={`Unpin ${p.line}`} title="unpin">
            <X className="size-3.5" strokeWidth={1.5} />
          </button>
          </span>
        </header>
        {p.collapsed ? (
          <button type="button" onClick={onToggle} className={cn(T.meta, 'flex-1 px-3 text-left outline-none hover:text-[var(--t-text)]')}>
            collapsed · click to show
          </button>
        ) : (
          // A camera pin: centred, as big as the pin's height allows (16:9), never stuck to the left.
          <div className={cn(BODY, cam && 't-pin-cam')}>{p.out}</div>
        )}
        {!p.collapsed && (
          <>
            {/* Resize: right edge = width, bottom edge = height, corner = both. Double-click resets. */}
            <span role="separator" aria-orientation="vertical" aria-label={`Resize the width of ${p.line}`} title="drag to resize · double-click to reset" onPointerDown={(e) => startResize(e, 'x')} onDoubleClick={() => onResize({ w: undefined, h: p.h })} className="group/rx absolute inset-y-6 right-0 z-10 flex w-2.5 cursor-ew-resize touch-none items-center justify-center">
              <span className="h-8 w-0.5 rounded-full bg-transparent group-hover/rx:bg-[var(--t-cyan)]" />
            </span>
            <span role="separator" aria-orientation="horizontal" aria-label={`Resize the height of ${p.line}`} title="drag to resize · double-click to reset" onPointerDown={(e) => startResize(e, 'y')} onDoubleClick={() => onResize({ w: p.w, h: undefined })} className="group/ry absolute inset-x-6 bottom-0 z-10 flex h-2.5 cursor-ns-resize touch-none items-center justify-center">
              <span className="h-0.5 w-8 rounded-full bg-transparent group-hover/ry:bg-[var(--t-cyan)]" />
            </span>
            <span aria-hidden title="drag to resize · double-click to reset" onPointerDown={(e) => startResize(e, 'xy')} onDoubleClick={() => onResize({ w: undefined, h: undefined })} className={cn('absolute right-0 bottom-0 z-10 size-4 cursor-nwse-resize touch-none', sized ? 'opacity-100' : 'opacity-40 hover:opacity-100')}>
              <svg viewBox="0 0 16 16" className="size-full text-[var(--t-dim)]">
                <path d="M14 6 L6 14 M14 10 L10 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </span>
            {resizing && (
              <span className="pointer-events-none absolute top-11 right-3 z-10 rounded-full bg-[var(--t-raised)] px-2 py-0.5 text-[length:calc(var(--t-size)*0.82)] text-[var(--t-text)] tabular-nums shadow">
                {p.w ?? 'auto'} × {p.h ?? 'auto'}
              </span>
            )}
          </>
        )}
      </section>
    </>
  )
}
