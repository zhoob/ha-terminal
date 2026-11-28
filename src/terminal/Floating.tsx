// A popup that floats above everything (user 2026-11-21: the icon picker was cut off by the box it sits in). It's
// drawn at the top of the page (a portal), lined up with its anchor: below it, or above when there's more room there,
// kept on screen, scrolling when taller than the space. It follows the anchor while the page or a box scrolls.
// Pickers that close on a click outside must count `panelRef` as inside.
import { useLayoutEffect, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

type Props = {
  anchor: RefObject<HTMLElement | null>
  panelRef?: RefObject<HTMLDivElement | null>
  /** Line up with the anchor's left edge (start) or right edge (end). */
  align?: 'start' | 'end'
  /**
   * Wear the settings windows' look (palette, font, text colour), for popups opened from a settings or card window.
   * Outside the window it would otherwise inherit the page's own text colour.
   */
  settings?: boolean
  className?: string
  children: ReactNode
} & Omit<React.HTMLAttributes<HTMLDivElement>, 'className' | 'children'>

const GAP = 8
const EDGE = 12

export function Floating({ anchor, panelRef, align = 'start', settings, className, children, style, ...rest }: Props) {
  const [at, setAt] = useState<React.CSSProperties>({ visibility: 'hidden', top: 0, left: 0 })
  useLayoutEffect(() => {
    const place = () => {
      const a = anchor.current?.getBoundingClientRect()
      if (!a) return
      const panel = panelRef?.current
      const h = panel?.scrollHeight ?? 0
      const w = panel?.offsetWidth ?? 0
      const below = window.innerHeight - a.bottom - GAP - EDGE
      const above = a.top - GAP - EDGE
      const up = h > below && above > below
      let left = align === 'end' ? a.right - w : a.left
      left = Math.max(EDGE, Math.min(left, window.innerWidth - w - EDGE))
      setAt(up ? { left, bottom: window.innerHeight - a.top + GAP, maxHeight: above } : { left, top: a.bottom + GAP, maxHeight: below })
    }
    place()
    // Again once the panel has its real size, and whenever anything scrolls or the window changes.
    const raf = requestAnimationFrame(place)
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [anchor, panelRef, align])
  return createPortal(
    <div ref={panelRef} {...rest} style={{ ...style, ...at, position: 'fixed' }} className={cn('z-[65] overflow-y-auto', settings ? 't-settings font-sans text-[14.5px] text-[var(--t-text)]' : 'text-[var(--t-text)]', className)}>
      {children}
    </div>,
    document.body,
  )
}
