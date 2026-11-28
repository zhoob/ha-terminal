// The live value card drawn from its line (watch sensor.x) and its options (opts.watch). Only for entity ids;
// `watch net`, `watch temp` and `watch kettle` (a name) are drawn by the command as before.
import { useHa } from '@/ha/store'
import { WatchEntity } from './Live'
import type { WatchOpts } from './watchOpts'

export function WatchCard({ entity, opts }: { entity: string; opts?: WatchOpts }) {
  const name = useHa((s) => s.entities[entity]?.attributes.friendly_name)
  return <WatchEntity key={entity} entityId={entity} label={String(name ?? entity)} look={opts} />
}
