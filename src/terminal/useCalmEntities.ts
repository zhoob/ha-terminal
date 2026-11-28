// Home Assistant's entities, but updated at most once every `ms` (user 2026-11-18: QoL #9). A busy house sends
// several updates a second; cards that redo a lot of work per update (the live health check) look the same
// refreshed every few seconds, and stay light on a wall tablet. The last change always lands (trailing update).
import { useEffect, useState } from 'react'
import type { HassEntities } from 'home-assistant-js-websocket'
import { useHa } from '@/ha/store'

export function useCalmEntities(ms = 5000): HassEntities {
  const [entities, setEntities] = useState(() => useHa.getState().entities)
  useEffect(() => {
    let last = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const unsub = useHa.subscribe((s, prev) => {
      if (s.entities === prev.entities) return
      const wait = last + ms - Date.now()
      if (wait <= 0) {
        last = Date.now()
        setEntities(s.entities)
      } else if (!timer) {
        timer = setTimeout(() => {
          timer = undefined
          last = Date.now()
          setEntities(useHa.getState().entities)
        }, wait)
      }
    })
    return () => {
      unsub()
      if (timer) clearTimeout(timer)
    }
  }, [ms])
  return entities
}
