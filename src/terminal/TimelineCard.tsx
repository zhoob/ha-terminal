// The day timeline card drawn from its line (day, groups, entities) and its options (opts.timeline).
// The plain `history` command draws the same with the defaults.
import { useMemo } from 'react'
import { useHa } from '@/ha/store'
import { DayHistory } from './History'
import { timelineGroups, timelineLine, type TimelineOpts } from './timelineOpts'

export function TimelineCard({ line, opts = {} }: { line: string; opts?: TimelineOpts }) {
  // Lanes depend on what each entity is (light, door, sensor), not its every update, so this only watches
  // for the entities arriving; the card itself re-reads the day once a minute.
  const ready = useHa((s) => Object.keys(s.entities).length > 0)
  const { day } = timelineLine(line)
  const groups = useMemo(() => (ready ? timelineGroups(line, opts, useHa.getState().entities) : []), [line, opts, ready])
  return <DayHistory offset={day} groups={groups} look={opts} />
}
