import type { Connection, HassEntities, HassEntity } from 'home-assistant-js-websocket'
import { useRef } from 'react'
import { create } from 'zustand'
import { useShallow } from 'zustand/react/shallow'

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'no-token' | 'error'

type HaState = {
  status: ConnectionStatus
  error?: string
  entities: HassEntities
  connection?: Connection
  setStatus: (status: ConnectionStatus, error?: string) => void
  setEntities: (entities: HassEntities) => void
}

export const useHa = create<HaState>((set) => ({
  status: 'idle',
  entities: {},
  setStatus: (status, error) => set({ status, error }),
  setEntities: (entities) => set({ entities }),
}))

/** Subscribe to one entity. Re-renders only when that entity changes. */
export function useEntity(entityId: string): HassEntity | undefined {
  return useHa((s) => s.entities[entityId])
}

/*
 * Narrow subscriptions (performance review 2026-11-21). Home Assistant sends a new entities map several times a
 * second, but keeps the same object for every entity that didn't change. A component that takes the whole map
 * re-renders on every update; these re-render only when what the component actually uses changes.
 */

/** The entities with these ids (missing ones left out). Re-renders only when one of them changes. */
export function useEntitiesById(ids: readonly string[]): HassEntities {
  return useHa(
    useShallow((s) => {
      const out: HassEntities = {}
      for (const id of ids) if (s.entities[id]) out[id] = s.entities[id]
      return out
    }),
  )
}

/** The entities whose id passes the test (e.g. one domain). Re-renders only when one of those changes, or one comes or goes. */
export function useEntitiesWhere(test: (id: string) => boolean): HassEntities {
  return useHa(
    useShallow((s) => {
      const out: HassEntities = {}
      for (const id in s.entities) if (test(id)) out[id] = s.entities[id]
      return out
    }),
  )
}

/** Every entity id. Re-renders only when entities are added or removed. */
export function useEntityIds(): string[] {
  return useHa(useShallow((s) => Object.keys(s.entities)))
}

/**
 * Anything worked out from the entities (a count, a few strings, a list of rows). Re-renders only when the result
 * is different, compared by value (plain objects and arrays deeply; anything else, entity objects included, by identity).
 */
export function useHaSelect<T>(select: (entities: HassEntities) => T): T {
  const last = useRef<{ v: T } | null>(null)
  return useHa((s) => {
    const v = select(s.entities)
    if (last.current && same(last.current.v, v)) return last.current.v
    last.current = { v }
    return v
  })
}

const plain = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype
function same(a: unknown, b: unknown, depth = 0): boolean {
  if (Object.is(a, b)) return true
  if (depth > 6) return false
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i], depth + 1))
  // Entity objects are compared by identity (HA replaces them when they change), other plain objects by value.
  if (plain(a) && plain(b) && !('entity_id' in a)) {
    const ka = Object.keys(a)
    return ka.length === Object.keys(b).length && ka.every((k) => same(a[k], b[k], depth + 1))
  }
  return false
}

export function isUnavailable(entity: HassEntity | undefined) {
  return !entity || entity.state === 'unavailable' || entity.state === 'unknown'
}
