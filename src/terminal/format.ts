// Small text helpers shared by terminal blocks and the event tail.

/** Numbers with at most 2 decimals (20.7999992370605 → 20.8); non-numbers unchanged. */
export function tidy(state: string) {
  const n = Number(state)
  return Number.isFinite(n) && /\.\d{3,}/.test(state) ? String(Math.round(n * 100) / 100) : state
}
