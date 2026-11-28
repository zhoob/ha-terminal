// The colour a light really emits, from its Home Assistant state (shared by the dashboards and the Terminal).
import { converter } from 'culori'
import type { HassEntity } from 'home-assistant-js-websocket'

type RGB = [number, number, number]
const toRgb = converter('rgb')

/** Approximate black-body colour for a colour temperature (Tanner Helland). */
export function kelvinToRgb(k: number): RGB {
  const t = k / 100
  const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332)
  const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755)
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04
  const c = (v: number) => Math.min(1, Math.max(0, v / 255))
  return [c(r), c(g), c(b)]
}

export const WARM: RGB = kelvinToRgb(2700)

/** The colour a light actually emits. */
export function lightColour(e?: HassEntity): RGB {
  if (!e || e.state !== 'on') return WARM
  const hs = e.attributes.hs_color as [number, number] | null | undefined
  if (e.attributes.color_mode === 'color_temp' && typeof e.attributes.color_temp_kelvin === 'number') {
    return kelvinToRgb(e.attributes.color_temp_kelvin)
  }
  if (hs) {
    const rgb = toRgb({ mode: 'hsv', h: hs[0], s: Math.min(1, hs[1] / 100 + 0.1), v: 1 })
    return [rgb.r, rgb.g, rgb.b]
  }
  return WARM
}

