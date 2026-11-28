// The Space card (user 2026-11-21: "a way to add negative space between cards without it being all fucky"): an
// empty gap of a chosen size between cards, on the page or in a dock. Its size lives in the line: a preset
// (space m) or any amount in rem (space 2.75; user: "adjustable beyond S M L"). Invisible outside edit mode, and
// like headings it doesn't count toward a dock's cards.

export type SpaceSize = 's' | 'm' | 'l' | 'xl'
export const SPACE_SIZES: { v: SpaceSize; label: string; rem: number }[] = [
  { v: 's', label: 'S', rem: 0.75 },
  { v: 'm', label: 'M', rem: 1.5 },
  { v: 'l', label: 'L', rem: 3 },
  { v: 'xl', label: 'XL', rem: 5 },
]
export const SPACE_MIN = 0.25
export const SPACE_MAX = 30

/** Snap to a quarter rem, within the limits. */
export const tidyRem = (n: number) => Math.min(SPACE_MAX, Math.max(SPACE_MIN, Math.round(n * 4) / 4))

/** The gap in rem: a preset's size, a number, or M. */
export function spaceRem(line: string): number {
  const v = line.trim().split(/\s+/)[1]
  const preset = SPACE_SIZES.find((x) => x.v === v)
  if (preset) return preset.rem
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? tidyRem(n) : 1.5
}

/** The preset it matches, if any. */
export const spacePreset = (line: string): SpaceSize | undefined => SPACE_SIZES.find((x) => x.rem === spaceRem(line))?.v

/** How to show its size: the preset's letter, or the amount. */
export const spaceLabel = (line: string) => {
  const p = spacePreset(line)
  return p ? p.toUpperCase() : `${spaceRem(line)}rem`
}

/** The line for a size: a preset's letter when it is one, else the number. */
export const spaceLine = (rem: number) => {
  const r = tidyRem(rem)
  return `space ${SPACE_SIZES.find((x) => x.rem === r)?.v ?? r}`
}

export const isSpaceLine = (line: string) => line.trim().split(/\s+/)[0] === 'space'
