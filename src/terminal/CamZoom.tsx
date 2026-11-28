// Click a camera anywhere in the terminal (a card, a dock, a pin, the session) to see it full size in a
// centred window (user 2026-11-16). Esc, the × or a click outside closes it. Not while editing a view,
// where a click on a card is for arranging it.
import { Maximize2, X } from 'lucide-react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { LiveCamera } from '@/components/LiveCamera'
import { useCamZoom } from './camZoomStore'


/** The small "enlarge" mark shown on a camera picture when you hover it. */
export function ZoomMark() {
  return (
    <span aria-hidden className="pointer-events-none absolute top-2 right-2 z-10 grid size-8 place-items-center rounded-full bg-black/55 text-white opacity-0 transition-opacity group-hover/cam:opacity-100">
      <Maximize2 className="size-4" />
    </span>
  )
}

export function CamZoom() {
  const zoom = useCamZoom((s) => s.zoom)
  const close = useCamZoom((s) => s.close)
  useEffect(() => {
    if (!zoom) return
    // Capture first, so Escape closes this and doesn't also leave kiosk or edit mode.
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      e.preventDefault()
      close()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [zoom, close])
  if (!zoom) return null
  return createPortal(
    <div role="dialog" aria-modal aria-label={`Camera: ${zoom.label}`} data-card-size-menu className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-black/85 p-4 backdrop-blur-[3px] sm:p-8" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="flex w-full max-w-[min(100%,calc((100vh-7rem)*16/9))] items-center gap-3 font-sans text-[14px] text-white/85">
        <span className="min-w-0 flex-1 truncate">{zoom.label}</span>
        <button type="button" onClick={close} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-white outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white">
          <X className="size-5" />
        </button>
      </div>
      <div className="aspect-video w-full max-w-[min(100%,calc((100vh-7rem)*16/9))] overflow-hidden rounded-2xl border border-white/15 bg-black shadow-[0_32px_96px_rgba(0,0,0,0.6)]">
        <LiveCamera stream={zoom.stream} fallback={zoom.fallback} allowRetry fit="contain" className="size-full" />
      </div>
    </div>,
    document.body,
  )
}
