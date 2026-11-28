// Shared look for the settings editors: calm panels, readable rows, clear buttons. The settings window
// uses a sans font and more contrast than the terminal itself (see .t-settings in index.css).
const r = 'rounded-[calc(var(--t-radius)+2px)]'
const focus = 'outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]'

export const ui = {
  /** A page-level box (one per view, one per log…). */
  panel: `t-panel ${r} border border-[var(--t-border)] bg-[var(--t-surface)]`,
  /** One item in a list: a card, a side column card. */
  row: `t-row ${r} flex flex-wrap items-center gap-4 border border-[var(--t-border)] bg-[var(--t-raised)] px-5 py-4`,
  btn: `${r} ${focus} inline-flex h-9 shrink-0 items-center gap-2 border border-[var(--t-border-strong)] bg-[var(--t-raised)] px-3.5 text-[14px] whitespace-nowrap text-[var(--t-text)] hover:bg-[var(--t-hover)] disabled:opacity-40`,
  /** The main action in a group. */
  primary: `t-primary ${r} ${focus} inline-flex h-9 shrink-0 items-center gap-2 border border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_30%,var(--t-pane))] px-3.5 text-[14px] font-semibold whitespace-nowrap text-[var(--t-text)] hover:bg-[color-mix(in_oklab,var(--t-cyan)_42%,var(--t-pane))] disabled:opacity-40`,
  danger: `${r} ${focus} inline-flex h-9 shrink-0 items-center gap-2 border border-[color-mix(in_oklab,var(--t-red)_50%,transparent)] px-3.5 text-[14px] whitespace-nowrap text-[var(--t-red)] hover:bg-[color-mix(in_oklab,var(--t-red)_12%,transparent)]`,
  icon: `${r} ${focus} grid size-9 shrink-0 place-items-center text-[var(--t-text)] hover:bg-[var(--t-hover)] hover:text-[var(--t-text)] disabled:opacity-25 disabled:hover:bg-transparent`,
  select: `${r} ${focus} h-9 border border-[var(--t-border-strong)] bg-[var(--t-raised)] px-2.5 text-[14px] text-[var(--t-text)]`,
  input: `${r} ${focus} h-9 border border-[var(--t-border-strong)] bg-[var(--t-raised)] px-3 text-[14px] text-[var(--t-text)] placeholder:text-[var(--t-muted)]`,
  h3: 'text-[16px] font-semibold text-[var(--t-text)]',
  help: 'text-[14.5px] leading-relaxed text-[var(--t-muted)]',
  chip: 'inline-flex items-center whitespace-nowrap rounded-full border border-[var(--t-border)] bg-[var(--t-raised)] px-2.5 py-0.5 text-[12.5px] text-[var(--t-text)]',
  // ---- The shared controls every settings page and card panel uses (design pass, user 2026-11-23: "all menus and
  // settings should present the same"). Use these instead of local copies.
  /** A field's or a group's label. */
  label: 'text-[14px] font-semibold text-[var(--t-text)]',
  /** The line of explanation under a field or a group. */
  hint: 'text-[13px] leading-snug text-[var(--t-muted)]',
  /** A segmented picker's box, and one of its buttons. */
  segGroup: `inline-flex w-fit max-w-full flex-wrap ${r} border border-[var(--t-border-strong)] p-0.5`,
  seg: (on: boolean) => `h-8 rounded-[var(--t-radius)] px-3 text-[13.5px] ${focus} disabled:opacity-40 ${on ? 'bg-[var(--t-sel)] font-semibold text-[var(--t-text)]' : 'text-[var(--t-muted)] hover:text-[var(--t-text)]'}`,
  /** A chip you switch on and off (which readings, which kinds…). */
  chipToggle: (on: boolean) => `h-8 max-w-full truncate rounded-full border px-3 text-[13.5px] ${focus} ${on ? 'border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_14%,transparent)] text-[var(--t-text)]' : 'border-[var(--t-border-strong)] text-[var(--t-muted)] hover:text-[var(--t-text)]'}`,
  /** Segmented choice: the chosen one is outlined in the accent. */
  choice: (on: boolean) => `${r} ${focus} flex flex-col items-center gap-2 border px-4 py-3 text-[13.5px] ${on ? 't-choice-on border-2 border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_22%,var(--t-pane))] font-semibold text-[var(--t-text)]' : 'border-2 border-[var(--t-border)] bg-[var(--t-raised)] text-[var(--t-text)] hover:border-[var(--t-border-strong)] hover:bg-[var(--t-hover)]'}`,
}
