// The chart card drawn from its line (sensors, hours) and its options (style, height, stats, each sensor's
// name and colour). The plain `chart` command draws the same with the defaults.
import { useEntitiesById } from '@/ha/store'
import { chartLine, seriesColour, type ChartOpts } from './chartOpts'
import { Chart, Err } from './Out'

export function ChartCard({ line, opts = {} }: { line: string; opts?: ChartOpts }) {
  const { ids, hours } = chartLine(line)
  const entities = useEntitiesById(ids)
  if (!ids.length) return <Err>No sensors yet · add some in the card's options</Err>
  const series = ids.map((id, i) => {
    const e = entities[id]
    const row = opts.rows?.[id] ?? {}
    return {
      entity: id,
      label: row.name ?? String(e?.attributes.friendly_name ?? id).toLowerCase(),
      colour: seriesColour(row.colour, i),
      unit: (e?.attributes.unit_of_measurement as string | undefined) ?? '',
    }
  })
  return <Chart hours={hours} series={series} look={opts} />
}
