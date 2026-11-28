// Alerts for the Terminal. A fresh install starts with no rules of its own: you add them in Settings → Alerts
// (saved in the browser), for any entity. The built-in ones come from what Home Assistant itself reports, so they
// work with anyone's setup. Read-only: alerts only watch state.
//
// trigger: on / off (turns on / off), change (any new state), above / below (a number crosses `value`).
// Each rule says how it reaches you: line (in the session), sound (a short beep), popup (a desktop notification).

export type AlertTrigger = 'on' | 'off' | 'change' | 'above' | 'below'

export type AlertRule = {
  id: string
  entity: string
  trigger: AlertTrigger
  value?: number
  /** Optional text; leave out for an automatic one ("Front door open", "Humidity above 70%"). */
  message?: string
  line: boolean
  sound: boolean
  popup: boolean
  enabled: boolean
}

/** Built-in watchers that aren't one entity, read from Home Assistant. Same three delivery switches. */
export type SystemAlert = { id: 'offline' | 'notify' | 'update' | 'battery' | 'zwave'; label: string; line: boolean; sound: boolean; popup: boolean; enabled: boolean }

/**
 * This project's own rules (one house's entities). Used once, so an install that had them keeps them as its own
 * saved rules; a fresh install never sees them. Safe to empty or delete when publishing.
 */
export const projectRules: AlertRule[] = []

export const alerts = {
  /** A fresh install starts with none. */
  rules: [] as AlertRule[],
  /** Labels read after "When …" in Settings → Alerts. */
  system: [
    { id: 'offline', label: 'something on your cards goes offline (or comes back)', line: true, sound: false, popup: false, enabled: true },
    { id: 'notify', label: 'Home Assistant shows a notification', line: true, sound: false, popup: false, enabled: true },
    { id: 'update', label: 'an update becomes available in Home Assistant', line: true, sound: false, popup: false, enabled: true },
    { id: 'battery', label: 'a battery drops below 15%', line: true, sound: false, popup: false, enabled: true },
    { id: 'zwave', label: 'a Z-Wave device stops responding (or comes back)', line: true, sound: false, popup: false, enabled: true },
  ] satisfies SystemAlert[] as SystemAlert[],
  /** Ignore repeats of the same alert within this many seconds (sensors can flap). */
  quietSeconds: 20,
}
