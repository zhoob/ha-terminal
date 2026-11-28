// The section heading's options (user 2026-11-19), set in its card window and saved on the card (opts.heading).
// The words stay in the line (heading Outside), so typing still works.
import type { RowColour } from './glanceIcons'

export type HeadingOpts = {
  /** small, normal (default) or large text. */
  size?: 'small' | 'large'
  /** The text colour (default the normal text colour; the card's Highlight look still makes it the accent). */
  colour?: RowColour
  /** An ASCII icon before the words (none by default). */
  icon?: string
  /** IN CAPITALS, spaced out. */
  caps?: boolean
  /** The rule beside it (or, with no words, the whole divider): a line (default), dots, dashes, // or none. */
  rule?: 'dots' | 'dashes' | 'slashes' | 'none'
  /** Room above and below it (user 2026-11-21: "negative space below the divider"); left and right in a top / bottom dock. */
  above?: HeadingSpace
  below?: HeadingSpace
}

export type HeadingSpace = 'none' | 's' | 'm' | 'l' | 'xl'
export const HEADING_SPACE: { v: HeadingSpace; label: string; rem: number }[] = [
  { v: 'none', label: 'None', rem: 0 },
  { v: 's', label: 'S', rem: 0.5 },
  { v: 'm', label: 'M', rem: 1.25 },
  { v: 'l', label: 'L', rem: 2.5 },
  { v: 'xl', label: 'XL', rem: 4 },
]
const rem = (s?: HeadingSpace) => (s ? `${HEADING_SPACE.find((x) => x.v === s)?.rem ?? 0}rem` : undefined)
/** The padding a heading's Space settings ask for (only the ones set; the rest keep the default look). */
export const headingSpace = (o: HeadingOpts | undefined, across?: boolean) =>
  across ? { paddingLeft: rem(o?.above), paddingRight: rem(o?.below) } : { paddingTop: rem(o?.above), paddingBottom: rem(o?.below) }
