// The only Home Assistant actions this app may perform.
// APPROVED is this install's starting set (its config; empty in the shared example). On top of it, each user decides
// in Settings → Permissions which devices this browser may control (user decision, 2026-11-14): their
// ticks add devices (with the standard on/off/dim/colour services for that kind), their unticks remove
// approved ones. Every call still goes through callApproved() and confirms with a toast.
import { callService, type HassEntity } from 'home-assistant-js-websocket'
import { create } from 'zustand'
import { toast } from 'sonner'
import { getConnection } from './connection'
import { useHa } from './store'
import { approved } from '@/config/approved.config'

/** The starting set this install may control (config: src/config.local/approved.config.ts when present). */
export const APPROVED: Record<string, readonly string[]> = approved

/** Services a ticked device may use, by domain (only the everyday ones: never config or admin services). */
export const SERVICES_FOR: Record<string, string[]> = {
  light: ['light.turn_on', 'light.turn_off'],
  switch: ['switch.turn_on', 'switch.turn_off'],
  fan: ['fan.turn_on', 'fan.turn_off'],
  input_boolean: ['input_boolean.toggle'],
  scene: ['scene.turn_on'],
  // Added 2026-11-15 (user asked for media controls and per-item buttons like the fan's [spd] [swg]).
  button: ['button.press'],
  input_button: ['input_button.press'],
  // Added 2026-11-19 (user asked to use select entities on an entities card): only picking one of its options.
  select: ['select.select_option'],
  input_select: ['input_select.select_option'],
  // Added 2026-11-21 for the media player card: seek, mute, shuffle, repeat and picking a source too.
  media_player: [
    'media_player.media_play_pause',
    'media_player.media_next_track',
    'media_player.media_previous_track',
    'media_player.volume_set',
    'media_player.volume_mute',
    'media_player.media_seek',
    'media_player.shuffle_set',
    'media_player.repeat_set',
    'media_player.select_source',
    'media_player.turn_on',
    'media_player.turn_off',
  ],
}
export const CONTROL_DOMAINS = Object.keys(SERVICES_FOR)

const PERM_KEY = 'ha-permissions'
type Perms = { allow: string[]; deny: string[] }
const loadPerms = (): Perms => {
  try {
    const v = JSON.parse(localStorage.getItem(PERM_KEY) ?? 'null')
    return { allow: Array.isArray(v?.allow) ? v.allow : [], deny: Array.isArray(v?.deny) ? v.deny : [] }
  } catch {
    return { allow: [], deny: [] }
  }
}

/** Which devices this browser may control: the approved list, plus ticks, minus unticks. */
export const usePermissions = create<Perms & { set: (entity: string, allowed: boolean) => void; reset: () => void }>((set, get) => ({
  ...loadPerms(),
  set: (entity, allowed) => {
    const inApproved = Object.values(APPROVED).some((ids) => ids.includes(entity))
    const allow = get().allow.filter((e) => e !== entity)
    const deny = get().deny.filter((e) => e !== entity)
    if (allowed && !inApproved) allow.push(entity)
    if (!allowed && inApproved) deny.push(entity)
    const next = { allow, deny }
    try {
      localStorage.setItem(PERM_KEY, JSON.stringify(next))
    } catch {
      /* per-browser setting */
    }
    set(next)
  },
  reset: () => {
    try {
      localStorage.removeItem(PERM_KEY)
    } catch {
      /* per-browser setting */
    }
    set({ allow: [], deny: [] })
  },
}))

/** May this browser call `key` (e.g. "light.turn_on") on this entity? */
export function isAllowed(entity: string, key?: string) {
  const { allow, deny } = usePermissions.getState()
  if (deny.includes(entity)) return false
  if (key ? APPROVED[key]?.includes(entity) : Object.values(APPROVED).some((ids) => ids.includes(entity))) return true
  if (!allow.includes(entity)) return false
  return key ? (SERVICES_FOR[entity.split('.')[0]] ?? []).includes(key) : true
}

/** Was it on the owner's approved list (shown as "approved earlier" in Settings)? */
export const inApprovedList = (entity: string) => Object.values(APPROVED).some((ids) => ids.includes(entity))

export type ServiceCall = {
  domain: string
  service: string
  entityId: string
  data?: Record<string, unknown>
  /** Name used in the toast, e.g. "Office light". */
  label: string
  /** Toast text after the label on success, e.g. "off" or "40%". */
  successText: string
  /** Returns true once HA shows the change. Omit for stateless actions (scenes, buttons). */
  expect?: (entity: HassEntity | undefined) => boolean
}

const CONFIRM_TIMEOUT_MS = 6000

function waitFor(entityId: string, expect: (e: HassEntity | undefined) => boolean): Promise<boolean> {
  if (expect(useHa.getState().entities[entityId])) return Promise.resolve(true)
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      unsub()
      resolve(false)
    }, CONFIRM_TIMEOUT_MS)
    const unsub = useHa.subscribe((s) => {
      if (expect(s.entities[entityId])) {
        clearTimeout(timer)
        unsub()
        resolve(true)
      }
    })
  })
}

/**
 * Call an approved service and confirm the result with a Sonner toast.
 * Resolves true only when HA confirmed the change.
 */
export async function callApproved({ domain, service, entityId, data, label, successText, expect }: ServiceCall) {
  const key = `${domain}.${service}`
  if (!isAllowed(entityId, key)) {
    toast.error(`${label}: not allowed`, { description: `${key} isn't allowed for this device · settings → permissions` })
    return false
  }

  const conn = getConnection()
  if (!conn) {
    toast.error(`${label}: not connected`, { description: 'Home Assistant is offline.' })
    return false
  }

  try {
    await callService(conn, domain, service, data, { entity_id: entityId })
  } catch (err) {
    const message = (err as { message?: string })?.message ?? 'Home Assistant refused the request.'
    toast.error(`${label}: failed`, { description: message })
    return false
  }

  if (expect && !(await waitFor(entityId, expect))) {
    toast.error(`${label}: no response`, {
      description: 'Home Assistant accepted the request, but the device did not change.',
    })
    return false
  }

  toast.success(`${label} ${successText}`)
  return true
}
