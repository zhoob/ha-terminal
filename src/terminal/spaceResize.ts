// Drag a Space card's edge to size it (user 2026-11-21: "adjustable beyond S M L"): its bottom edge, or its right
// edge in a top or bottom dock. The size follows the pointer in quarter rems and is saved as you go.
import type { PointerEvent } from 'react'
import { spaceLine } from './space'
import { useTabs } from './tabs'

/** While an edge is being dragged, the card itself mustn't start a move. */
export const spaceResizing = { on: false }

export function startSpaceResize(e: PointerEvent<HTMLElement>, tab: string, id: string, across: boolean) {
  const box = e.currentTarget.parentElement?.getBoundingClientRect()
  if (!box) return
  e.preventDefault()
  e.stopPropagation()
  spaceResizing.on = true
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  let last = ''
  const move = (ev: globalThis.PointerEvent) => {
    const px = across ? ev.clientX - box.left : ev.clientY - box.top
    const line = spaceLine(px / rem)
    if (line !== last) {
      last = line
      useTabs.getState().setViewLine(tab, id, line)
    }
  }
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    spaceResizing.on = false
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
