// "Day Log": one day of the flat on a shared 24-hour timeline. Read-only (recorder history).
// Each group is a card; each lane is a row. Edit here to add, remove or reorder lanes.
//
// Lane kinds:
//   onoff   bars while the entity is on (lights use their live colour; the recorder keeps no colour history)
//   events  marks at each off→on (or each change, for scenes) with a bar while on
//   line    numeric sensor as a smooth line with min/max
//   step    numeric count as steps

export type Lane =
  | { kind: 'onoff'; entity: string; label: string; colour?: string; light?: boolean }
  | { kind: 'events'; entity: string; label: string; colour: string; changes?: boolean; word?: string }
  | { kind: 'line'; entity: string; label: string; colour: string; unit: string; decimals?: number }
  | { kind: 'step'; entity: string; label: string; colour: string; unit?: string }

export type LaneGroup = { title: string; lanes: Lane[] }

export const daylog = {
  /** How many days back you can page (keep within the recorder's purge_keep_days, default 10). */
  maxDaysBack: 9,
  sun: 'sun.sun',
  /** Named groups of lanes for the day timeline (optional; without them it shows your everyday things). */
  groups: [] as LaneGroup[],
}
