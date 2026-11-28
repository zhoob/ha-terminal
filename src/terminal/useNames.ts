// Keeps room and device names in step with Home Assistant: once connected (and whenever you change the
// choice in Settings → Command line), builds them from HA areas or uses this project's config.
import { useEffect } from 'react'
import { useHa } from '@/ha/store'
import { fromAreas, readRegistries, type Registries } from './areaNames'
import { autoSource, setRegistry, useRegistry } from './registry'
import { useTopLayout } from './topLayout'

let cached: Registries | null = null

export function useNames() {
  const conn = useHa((s) => s.connection)
  const ready = useHa((s) => Object.keys(s.entities).length > 0)
  const choice = useRegistry((s) => s.choice)
  const refresh = useRegistry((s) => s.refreshes)

  useEffect(() => {
    if (!conn || !ready) return
    const states = useHa.getState().entities
    const using = choice === 'auto' ? autoSource(states) : choice
    if (using === 'config') {
      setRegistry(null, 'config')
      return
    }
    let alive = true
    const load = refresh || !cached ? readRegistries(conn) : Promise.resolve(cached)
    load
      .then((reg) => {
        cached = reg
        if (!alive) return
        setRegistry(fromAreas(useHa.getState().entities, reg), 'areas')
        // A brand-new screen whose entities card lists none of this HA's entities: rebuild it from the rooms.
        const dock = useTopLayout.getState()
        const all = dock.docks.flatMap((d) => d.groups.flatMap((g) => g.items))
        if (!all.some((id) => useHa.getState().entities[id])) dock.reset()
      })
      .catch(() => {
        if (!alive) return
        // No admin rights to read areas: names still work, just without rooms.
        setRegistry(fromAreas(useHa.getState().entities, null), 'areas', 'Couldn’t read your areas (needs an admin user), so nothing is grouped into rooms.')
      })
    return () => {
      alive = false
    }
  }, [conn, ready, choice, refresh])
}
