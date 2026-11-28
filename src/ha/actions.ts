// Named actions used by components and the command palette.
// Every action goes through callApproved().
import type { HassEntity } from 'home-assistant-js-websocket'
import { callApproved } from './services'
import { useHa } from './store'

const isOn = (e?: HassEntity) => e?.state === 'on'
const current = (id: string) => useHa.getState().entities[id]

/** HA brightness (0–255) to percent. */
export function toPct(brightness: unknown) {
  // Clamped: a few devices report brightness above 255.
  return typeof brightness === 'number' ? Math.min(100, Math.max(0, Math.round(brightness / 2.55))) : 0
}

export function toggleLight(entityId: string, label: string) {
  const on = isOn(current(entityId))
  return callApproved({
    domain: 'light',
    service: on ? 'turn_off' : 'turn_on',
    entityId,
    label,
    successText: on ? 'off' : 'on',
    expect: (e) => e?.state === (on ? 'off' : 'on'),
  })
}

export function setLightBrightness(entityId: string, label: string, pct: number) {
  if (pct <= 0) {
    return callApproved({
      domain: 'light',
      service: 'turn_off',
      entityId,
      label,
      successText: 'off',
      expect: (e) => e?.state === 'off',
    })
  }
  return callApproved({
    domain: 'light',
    service: 'turn_on',
    entityId,
    data: { brightness_pct: pct },
    label,
    successText: `${pct}%`,
    expect: (e) => isOn(e) && Math.abs(toPct(e?.attributes.brightness) - pct) <= 2,
  })
}

/** Pick one of a select's (or dropdown helper's) options. */
export function selectOption(entityId: string, label: string, option: string) {
  const domain = entityId.split('.')[0] === 'input_select' ? 'input_select' : 'select'
  return callApproved({
    domain,
    service: 'select_option',
    entityId,
    data: { option },
    label,
    successText: option,
    expect: (e) => e?.state === option,
  })
}

export type LightColour = { name: string; hs?: [number, number]; kelvin?: number }

export function setLightColour(entityId: string, label: string, colour: LightColour) {
  return callApproved({
    domain: 'light',
    service: 'turn_on',
    entityId,
    data: colour.kelvin ? { color_temp_kelvin: colour.kelvin } : { hs_color: colour.hs },
    label,
    successText: colour.name.toLowerCase(),
    expect: isOn,
  })
}

export function runScene(entityId: string, label: string) {
  return callApproved({ domain: 'scene', service: 'turn_on', entityId, label, successText: 'scene on' })
}

export function toggleBoolean(entityId: string, label: string) {
  const on = isOn(current(entityId))
  return callApproved({
    domain: 'input_boolean',
    service: 'toggle',
    entityId,
    label,
    successText: on ? 'off' : 'on',
    expect: (e) => e?.state === (on ? 'off' : 'on'),
  })
}

export function toggleSwitch(entityId: string, label: string) {
  const on = isOn(current(entityId))
  return callApproved({
    domain: 'switch',
    service: on ? 'turn_off' : 'turn_on',
    entityId,
    label,
    successText: on ? 'off' : 'on',
    expect: (e) => e?.state === (on ? 'off' : 'on'),
  })
}

export function toggleFan(entityId: string, label: string) {
  const on = isOn(current(entityId))
  return callApproved({
    domain: 'fan',
    service: on ? 'turn_off' : 'turn_on',
    entityId,
    label,
    successText: on ? 'off' : 'on',
    expect: (e) => e?.state === (on ? 'off' : 'on'),
  })
}

export function pressButton(entityId: string, label: string) {
  return callApproved({ domain: 'button', service: 'press', entityId, label, successText: 'sent' })
}

/** Press a button or input_button entity (approved / allowed only). */
export function pressAny(entityId: string, label: string) {
  const domain = entityId.split('.')[0]
  return callApproved({ domain, service: 'press', entityId, label, successText: 'pressed' })
}

export type MediaAction = 'play_pause' | 'next' | 'previous' | 'on' | 'off' | 'volume'

/** Media player controls (approved / allowed only). Volume is 0–100. */
export function mediaControl(entityId: string, label: string, action: MediaAction, volume?: number) {
  const map: Record<MediaAction, [string, string]> = {
    play_pause: ['media_play_pause', 'play / pause'],
    next: ['media_next_track', 'next track'],
    previous: ['media_previous_track', 'previous track'],
    on: ['turn_on', 'on'],
    off: ['turn_off', 'off'],
    volume: ['volume_set', `volume ${volume}%`],
  }
  const [service, text] = map[action]
  return callApproved({
    domain: 'media_player',
    service,
    entityId,
    data: action === 'volume' ? { volume_level: Math.max(0, Math.min(100, volume ?? 0)) / 100 } : undefined,
    label,
    successText: text,
    expect: action === 'on' ? (e) => e?.state !== 'off' : action === 'off' ? (e) => e?.state === 'off' : undefined,
  })
}

/**
 * The media player card's other controls (user 2026-11-21: "a working media player"). Allowed players only, like
 * every action. No "did it change" wait: players report these at their own pace.
 */
export function mediaSet(entityId: string, label: string, what: { seek: number } | { mute: boolean } | { shuffle: boolean } | { repeat: 'off' | 'all' | 'one' } | { source: string }) {
  const [service, data, text]: [string, Record<string, unknown>, string] =
    'seek' in what
      ? ['media_seek', { seek_position: Math.max(0, Math.round(what.seek)) }, `to ${Math.floor(what.seek / 60)}:${String(Math.round(what.seek % 60)).padStart(2, '0')}`]
      : 'mute' in what
        ? ['volume_mute', { is_volume_muted: what.mute }, what.mute ? 'muted' : 'unmuted']
        : 'shuffle' in what
          ? ['shuffle_set', { shuffle: what.shuffle }, what.shuffle ? 'shuffle on' : 'shuffle off']
          : 'repeat' in what
            ? ['repeat_set', { repeat: what.repeat }, `repeat ${what.repeat}`]
            : ['select_source', { source: what.source }, `source ${what.source}`]
  return callApproved({ domain: 'media_player', service, entityId, data, label, successText: text })
}
