// How many monospace characters fit across an element, kept up to date as it resizes. Text charts and
// the day timeline use it to fill the card or pane they're in instead of a fixed width.
import { useLayoutEffect, useRef, useState } from 'react'

export function useColumns() {
  const ref = useRef<HTMLDivElement>(null)
  const [cols, setCols] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // A hidden run of zeros in the element's own font gives one character's width.
    const probe = document.createElement('span')
    probe.textContent = '0'.repeat(50)
    probe.setAttribute('aria-hidden', 'true')
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;pointer-events:none'
    el.appendChild(probe)
    const measure = () => {
      const ch = probe.getBoundingClientRect().width / 50 || 8
      setCols(Math.floor(el.clientWidth / ch))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => {
      ro.disconnect()
      probe.remove()
    }
  }, [])
  return [ref, cols] as const
}
