// The history log card drawn from its line (log <entity> [hours]) and its options (opts.log). Only for entity
// ids; `log kettle` (a name) is drawn by the command as before.
import { useHa } from '@/ha/store'
import { EntityLog } from './Live'
import type { LogOpts } from './logOpts'

export function LogCard({ entity, hours, opts }: { entity: string; hours: number; opts?: LogOpts }) {
  const name = useHa((s) => s.entities[entity]?.attributes.friendly_name)
  return <EntityLog key={entity} entityId={entity} label={String(name ?? entity)} name={entity} hours={hours} look={opts} />
}
