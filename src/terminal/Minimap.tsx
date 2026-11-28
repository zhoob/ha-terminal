// The minimap beside the session, like VS Code's (user 2026-11-20, IDE idea 3): the session's real text drawn
// tiny in its own colours, charts and cameras as faint blocks, and a box for the part on screen. Click or drag it
// to scroll. The text's shape is measured only when the session changes (throttled); scrolling just redraws.
import { useEffect, useRef, useState, type RefObject } from 'react'

type Mark = { x: number; y: number; w: number; h: number; c: string; block?: boolean }

const WIDTH = 64
/** Content pixels to minimap pixels, down the page (like VS Code: fixed, so the map keeps the text's shape). */
const SCALE = 0.13

export function Minimap({ scroller, content, on }: { scroller: RefObject<HTMLDivElement | null>; content: RefObject<HTMLDivElement | null>; on: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const marks = useRef<Mark[]>([])
  const [wide, setWide] = useState(true)

  useEffect(() => {
    const sc = scroller.current
    const box = content.current
    const cv = canvas.current
    if (!on || !sc || !box || !cv) return
    let frame = 0
    let timer = 0

    /** Where the map starts, so the part on screen is always in it (the map scrolls when it's taller than itself). */
    const mapTop = () => {
      const mapH = sc.scrollHeight * SCALE
      const room = cv.clientHeight
      if (mapH <= room) return 0
      const max = sc.scrollHeight - sc.clientHeight
      return max > 0 ? (sc.scrollTop / max) * (mapH - room) : 0
    }

    const draw = () => {
      frame = 0
      const dpr = window.devicePixelRatio || 1
      const W = cv.clientWidth
      const H = cv.clientHeight
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr)
        cv.height = Math.round(H * dpr)
      }
      const g = cv.getContext('2d')
      if (!g) return
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, W, H)
      const sx = W / Math.max(1, sc.clientWidth)
      const top = mapTop()
      for (const m of marks.current) {
        const y = m.y * SCALE - top
        if (y > H || y + m.h * SCALE < 0) continue
        g.globalAlpha = m.block ? 0.16 : 0.75
        g.fillStyle = m.c
        g.fillRect(m.x * sx, y, Math.max(1, m.w * sx), m.block ? Math.max(2, m.h * SCALE) : Math.max(1, m.h * SCALE * 0.55))
      }
      // The part on screen.
      const vy = sc.scrollTop * SCALE - top
      const vh = Math.max(12, sc.clientHeight * SCALE)
      const accent = getComputedStyle(cv).getPropertyValue('--t-cyan').trim() || '#7dd3fc'
      g.globalAlpha = 0.14
      g.fillStyle = accent
      g.fillRect(0, vy, W, vh)
      g.globalAlpha = 0.5
      g.strokeStyle = accent
      g.lineWidth = 1
      g.strokeRect(0.5, vy + 0.5, W - 1, vh - 1)
      g.globalAlpha = 1
    }
    const redraw = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }

    /** Measure every line of text (and each chart, camera or picture) in content coordinates. */
    const measure = () => {
      timer = 0
      const origin = sc.getBoundingClientRect()
      const ox = origin.left
      const oy = origin.top - sc.scrollTop
      const out: Mark[] = []
      const colour = new Map<Element, string>()
      const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
      const range = document.createRange()
      let n = 0
      for (let node = walker.nextNode(); node && n < 6000; node = walker.nextNode()) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          const el = node as Element
          if (el.matches('canvas, video, img, svg, .xterm')) {
            const r = el.getBoundingClientRect()
            if (r.width && r.height) out.push({ x: r.left - ox, y: r.top - oy, w: r.width, h: r.height, c: getComputedStyle(el).color, block: true })
          }
          continue
        }
        const text = node.textContent ?? ''
        if (!text.trim()) continue
        const parent = node.parentElement
        if (!parent || parent.closest('canvas, svg, .xterm')) continue
        let c = colour.get(parent)
        if (!c) {
          c = getComputedStyle(parent).color
          colour.set(parent, c)
        }
        range.selectNodeContents(node)
        for (const r of range.getClientRects()) {
          if (!r.width) continue
          out.push({ x: r.left - ox, y: r.top - oy, w: r.width, h: r.height, c })
          n++
        }
      }
      marks.current = out
      redraw()
    }
    const later = () => {
      if (!timer) timer = window.setTimeout(measure, 400)
    }

    measure()
    sc.addEventListener('scroll', redraw, { passive: true })
    const mo = new MutationObserver(later)
    mo.observe(box, { childList: true, subtree: true, characterData: true })
    const ro = new ResizeObserver(() => {
      setWide(sc.clientWidth >= 480)
      later()
    })
    ro.observe(sc)
    ro.observe(box)
    // Theme or text size changes recolour or reflow everything.
    const themeMo = new MutationObserver(later)
    themeMo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-term-mode'] })
    return () => {
      sc.removeEventListener('scroll', redraw)
      mo.disconnect()
      ro.disconnect()
      themeMo.disconnect()
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [on, scroller, content])

  if (!on) return null
  // Click or drag: centre the part on screen where you point.
  const scrollTo = (clientY: number) => {
    const sc = scroller.current
    const cv = canvas.current
    if (!sc || !cv) return
    const mapH = sc.scrollHeight * SCALE
    const room = cv.clientHeight
    const max = sc.scrollHeight - sc.clientHeight
    const top = mapH <= room || max <= 0 ? 0 : (sc.scrollTop / max) * (mapH - room)
    const y = clientY - cv.getBoundingClientRect().top + top
    sc.scrollTo({ top: Math.max(0, Math.min(max, y / SCALE - sc.clientHeight / 2)) })
  }
  return (
    <canvas
      ref={canvas}
      aria-hidden
      title="minimap: click or drag to scroll"
      style={{ width: WIDTH }}
      className={wide ? 'shrink-0 cursor-pointer self-stretch border-l border-[var(--t-border-soft)]' : 'hidden'}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        scrollTo(e.clientY)
      }}
      onPointerMove={(e) => e.buttons === 1 && scrollTo(e.clientY)}
    />
  )
}
