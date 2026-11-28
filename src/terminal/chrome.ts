// One look for every card and pane in the terminal: view cards, side columns and pins share the same
// frame, header height, title weight and controls. Controls stay quiet until you hover or focus the
// card (always shown on touch screens, where there's no hover).

/** The frame. Give it \`group/card\` so the header controls can appear on hover. */
export const CARD = 't-card group/card flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[var(--t-radius)] border border-[var(--t-border)] bg-[var(--t-pane)]'
export const HEAD = 'flex h-9 shrink-0 items-center gap-1.5 border-b border-[var(--t-border-soft)] pr-1 pl-3'
export const HEAD_TITLE = 'min-w-0 flex-1 truncate font-medium text-[var(--t-text)]'
/** Small info beside the title (a source, a count). */
export const HEAD_META = 'shrink-0 text-[length:calc(var(--t-size)*0.86)] text-[var(--t-dim)]'
export const HEAD_BTN = 'grid size-7 shrink-0 place-items-center rounded-[var(--t-radius)] text-[var(--t-dim)] outline-none hover:bg-[var(--t-hover)] hover:text-[var(--t-text)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)] disabled:opacity-25 disabled:hover:bg-transparent'
/** Wraps the header controls: hidden until the card is hovered or something in it has focus. */
export const HEAD_TOOLS = 'flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover/card:opacity-100 group-focus-within/card:opacity-100 [@media(hover:none)]:opacity-100 motion-reduce:transition-none'
/** Inside a card's body: where its content sits, across (align) and down (valign). Fills the body so it can centre. */
export const contentBox = (align?: 'start' | 'center' | 'end', valign?: 'start' | 'center' | 'end') =>
  [
    'flex min-h-full min-w-0 flex-col',
    align === 'center' ? 'items-center' : align === 'end' ? 'items-end' : 'items-stretch',
    valign === 'center' ? 'justify-center' : valign === 'end' ? 'justify-end' : 'justify-start',
  ].join(' ')
/**
 * A hidden title bar while editing: it floats over the top of the card instead of pushing the content down, so the
 * card looks and measures the same as outside edit mode (user 2026-11-20). The card needs `relative`.
 */
export const HEAD_FLOAT = 'absolute inset-x-0 top-0 z-20 border-dashed border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-raised)_88%,transparent)] backdrop-blur-sm'
/**
 * A Plain card while editing: its edge shows so you can see where it ends. Only colours change (the 1px border is
 * always there, just transparent outside edit mode), so nothing moves or resizes after Done (user 2026-11-20).
 */
export const EDIT_PLAIN = 'border-dashed border-[color-mix(in_oklab,var(--t-text)_45%,transparent)] bg-[color-mix(in_oklab,var(--t-text)_4%,transparent)]'
export const BODY ='min-h-0 flex-1 overflow-auto p-3 [scrollbar-color:var(--t-dot)_transparent] [scrollbar-width:thin]'
