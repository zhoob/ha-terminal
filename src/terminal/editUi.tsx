// The page's edit mode, one look everywhere (design pass, user 2026-11-23: "do the same design pass for the page edit
// mode stuff"). Cards in the main area and in docks, headings, dividers and spaces all use these pieces:
// - EDIT_OUTLINE: the dashed outline around anything you can edit;
// - EditCardButton: the one "Edit card" button in the middle of a card;
// - EDIT_TOOL / EDIT_TOOL_REMOVE: the small round header buttons (move, remove);
// - EditChip: the floating chip for things without a frame (headings, dividers, spaces): grip, name, move, Edit, ×;
// - EDIT_PILL / EDIT_BAR_BTN: pills for the toolbar and small actions (a tabs card's "+ tab", "Split").
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, GripVertical, SlidersHorizontal, X } from 'lucide-react'
import type { DragEvent, ReactNode } from 'react'
import { cn } from '@/lib/utils'

const focus = 'outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]'

export const EDIT_OUTLINE = 'rounded-[var(--t-radius)] outline outline-1 outline-offset-2 outline-dashed outline-[color-mix(in_oklab,var(--t-cyan)_70%,transparent)]'

export const EDIT_TOOL = `grid size-7 shrink-0 place-items-center rounded-full text-[var(--t-muted)] ${focus} hover:bg-[var(--t-hover)] hover:text-[var(--t-text)] disabled:opacity-30 disabled:hover:bg-transparent`
export const EDIT_TOOL_REMOVE = `${EDIT_TOOL} hover:text-[var(--t-red)]`

/** A small pill action while editing. */
export const EDIT_PILL = `t-settings inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--t-border-strong)] bg-[var(--t-raised)] px-2.5 font-sans text-[12.5px] font-medium text-[var(--t-text)] ${focus} hover:border-[var(--t-cyan)] hover:bg-[var(--t-hover)]`
/** The toolbar's buttons. */
export const EDIT_BAR_BTN = `t-settings inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[var(--t-border-strong)] bg-[var(--t-raised)] px-3.5 font-sans text-[14px] font-medium text-[var(--t-text)] ${focus} hover:bg-[var(--t-hover)]`
/** The toolbar's main button (Done) and the Edit buttons: cyan. */
export const EDIT_ACCENT = 'border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_24%,var(--t-pane))] hover:bg-[color-mix(in_oklab,var(--t-cyan)_36%,var(--t-pane))]'

/** The one "Edit card" button, in the middle of a card while editing. */
export function EditCardButton({ title, onClick }: { title: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-label={`Edit ${title}`}
      className={cn(EDIT_BAR_BTN, EDIT_ACCENT, 'absolute top-1/2 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2 shadow-[0_6px_24px_rgba(0,0,0,0.45)]')}
    >
      <SlidersHorizontal className="size-4" /> Edit card
    </button>
  )
}

/** Move earlier / later buttons (← → in the main area and top/bottom docks, ↑ ↓ in side docks); hidden when neither applies. */
export function MoveTools({ name, prev, next, across, small }: { name: string; prev?: () => void; next?: () => void; across: boolean; small?: boolean }) {
  if (!prev && !next) return null
  const [Back, Fwd] = across ? [ArrowLeft, ArrowRight] : [ArrowUp, ArrowDown]
  const words = across ? (['left', 'right'] as const) : (['up', 'down'] as const)
  const cls = small ? cn(EDIT_TOOL, 'size-6') : EDIT_TOOL
  return (
    <>
      <button type="button" disabled={!prev} onClick={prev} aria-label={`Move ${name} ${words[0]}`} title={`move ${words[0]}`} className={cls}>
        <Back className="size-3.5" />
      </button>
      <button type="button" disabled={!next} onClick={next} aria-label={`Move ${name} ${words[1]}`} title={`move ${words[1]}`} className={cls}>
        <Fwd className="size-3.5" />
      </button>
    </>
  )
}

export function RemoveTool({ name, onRemove, small }: { name: string; onRemove: () => void; small?: boolean }) {
  return (
    <button type="button" onClick={onRemove} aria-label={`Remove ${name}`} title="remove (you can undo)" className={small ? cn(EDIT_TOOL_REMOVE, 'size-6') : EDIT_TOOL_REMOVE}>
      <X className="size-3.5" />
    </button>
  )
}

/**
 * The chip for things without a frame (headings, dividers, spaces) while editing: grip, its name, move, Edit, ×.
 * `onDragStart` makes the grip a drag handle; `place` puts it in the middle or at the right end.
 */
export function EditChip({ name, label, grip, onDragStart, prev, next, across = false, onEdit, onRemove, place = 'middle' }: {
  name: string
  label: ReactNode
  /** Show the grip (when the whole thing is the drag handle, as on the page). */
  grip?: boolean
  onDragStart?: (e: DragEvent<HTMLSpanElement>) => void
  prev?: () => void
  next?: () => void
  across?: boolean
  onEdit: () => void
  onRemove: () => void
  place?: 'middle' | 'start' | 'end'
}) {
  return (
    <span
      className={cn(
        't-settings absolute z-20 flex max-w-[calc(100%-0.5rem)] min-w-0 items-center gap-0.5 rounded-full border border-[var(--t-border-strong)] bg-[var(--t-raised)] p-px pl-1 font-sans text-[12px] whitespace-nowrap text-[var(--t-muted)] shadow-[0_4px_16px_rgba(0,0,0,0.35)]',
        place === 'middle' ? 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2' : place === 'start' ? 'top-1/2 left-1 -translate-y-1/2' : 'top-1/2 right-1 -translate-y-1/2',
      )}
    >
      {onDragStart ? (
        <span draggable onDragStart={onDragStart} title="drag to move" className="grid size-6 cursor-grab place-items-center rounded-full hover:bg-[var(--t-hover)] active:cursor-grabbing">
          <GripVertical className="size-3.5" />
        </span>
      ) : (
        grip && <GripVertical className="mx-1.5 size-3.5 shrink-0 cursor-grab" aria-hidden />
      )}
      {/* The name gives way first when the space is narrow (a slim side dock). */}
      <span className="min-w-0 truncate px-1">{label}</span>
      <MoveTools name={name} prev={prev} next={next} across={across} small />
      <button type="button" onClick={onEdit} aria-haspopup="dialog" aria-label={`Edit ${name}`} className={cn(EDIT_PILL, EDIT_ACCENT, 'mx-0.5 h-6 px-2 text-[12px]')}>
        <SlidersHorizontal className="size-3" /> Edit
      </button>
      <RemoveTool name={name} onRemove={onRemove} small />
    </span>
  )
}
