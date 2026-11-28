// Pin persistence and the camera pop-out, shared by the pin strip and tab boards.
import type { ReactNode } from 'react'

/** w / h: your own size for this pin in px (drag its edges); unset = shares the strip as before. */
export type PinView = { id: number; line: string; out: ReactNode; collapsed?: boolean; w?: number; h?: number }

const KEY = 'ha-terminal-pins'
export const MAX_PINS = 4

/** Saved pins (lines only; they re-run on load). */
export function loadPins(): { line: string; collapsed?: boolean; w?: number; h?: number }[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((p) => typeof p?.line === 'string').slice(0, MAX_PINS) : []
  } catch {
    return []
  }
}
export function savePins(pins: PinView[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(pins.map((p) => ({ line: p.line, collapsed: p.collapsed || undefined, w: p.w, h: p.h }))))
  } catch {
    /* per-viewer convenience only */
  }
}

/** Pop the first video inside an element into the browser's picture-in-picture window. */
export async function popOut(el: HTMLElement | null) {
  const v = el?.querySelector('video')
  if (!v) return false
  try {
    if (document.pictureInPictureElement === v) await document.exitPictureInPicture()
    else await v.requestPictureInPicture()
    return true
  } catch {
    return false
  }
}

