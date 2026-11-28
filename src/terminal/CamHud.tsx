// The camera card's HUD style (user 2026-11-17, like the Telemetry stage): corner brackets and a
// crosshair, a label top left, LIVE and a clock top right, your chosen entities as readouts along the
// bottom ("PERSONS 0 · VEHICLES 3 · DOOR CLEAR"), and the stream's resolution bottom right. Readouts use
// the same row settings as Glance (name, icon, colour, tap); tapping one doesn't enlarge the camera.
import { useEffect, useRef, useState } from 'react'
import { useHa } from '@/ha/store'
import { useNow } from '@/ha/useData'
import { cn } from '@/lib/utils'
import type { CameraOpts } from './camOpts'
import { asciiIcon, type RowOpts } from './glanceIcons'
import { tap } from './tapAction'
import { formatValue } from './topLayout'

const hud = 'font-[family-name:var(--t-font)] text-[11px] font-medium tracking-[0.22em] uppercase'
const FIXED: Partial<Record<NonNullable<RowOpts['colour']>, string>> = { cyan: 'text-[#7dd3fc]', violet: 'text-[#c4b5fd]', green: 'text-[#86efac]', amber: 'text-[#fcd34d]', red: 'text-[#fda4af]', pink: 'text-[#f9a8d4]' }

function Readout({ id, row }: { id: string; row: RowOpts }) {
  const e = useHa((s) => s.entities[id])
  const v = formatValue(e)
  const name = row.name ?? String(e?.attributes.friendly_name ?? id)
  const icon = row.icon === 'auto' ? asciiIcon(id, e) : row.icon // no icon unless you pick one (HUD stays clean)
  const kind = row.tap ?? 'info'
  // Values stay white on the picture; "by state" lights things that are on (motion, open doors) in orange.
  const tone = row.colour && FIXED[row.colour] ? FIXED[row.colour] : row.colour === 'plain' ? 'text-white' : ['on', 'open', 'detected', 'home'].includes(e?.state ?? '') ? 'text-[#ff7a59]' : 'text-white'
  return (
    <button
      type="button"
      onClick={(ev) => {
        ev.stopPropagation()
        if (kind !== 'none') tap(id, row)
      }}
      className={cn('pointer-events-auto flex items-baseline gap-2 rounded px-1 py-0.5 text-white/70 outline-none hover:bg-white/10 focus-visible:ring-1 focus-visible:ring-white/60', kind === 'none' && 'pointer-events-none')}
      title={`${String(e?.attributes.friendly_name ?? id)} · ${id}`}
    >
      {icon && <span className={tone}>{icon}</span>}
      {name}
      {row.state !== false && <span className={tone}>{v.text}</span>}
    </button>
  )
}

export function CamHud({ label, opts }: { label: string; opts: CameraOpts }) {
  const box = useRef<HTMLDivElement>(null)
  const now = useNow(1000)
  const [res, setRes] = useState('')
  // The stream's real resolution, read from the video once it plays.
  useEffect(() => {
    const t = setInterval(() => {
      const v = box.current?.parentElement?.querySelector('video')
      if (v?.videoWidth) setRes(`${v.videoWidth}×${v.videoHeight}`)
    }, 2000)
    return () => clearInterval(t)
  }, [])
  const time = new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
  const c = 'absolute size-6 border-white/60'
  const rows = opts.rows ?? {}
  return (
    <div ref={box} className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.45),transparent_22%,transparent_72%,rgba(0,0,0,0.6))]" />
      <div className="absolute inset-3 sm:inset-4" aria-hidden>
        <span className={cn(c, 'top-0 left-0 border-t border-l')} />
        <span className={cn(c, 'top-0 right-0 border-t border-r')} />
        <span className={cn(c, 'bottom-0 left-0 border-b border-l')} />
        <span className={cn(c, 'right-0 bottom-0 border-r border-b')} />
        {opts.crosshair !== false && (
          <>
            <span className="absolute top-1/2 left-1/2 h-px w-4 -translate-x-1/2 bg-white/30" />
            <span className="absolute top-1/2 left-1/2 h-4 w-px -translate-y-1/2 bg-white/30" />
          </>
        )}
      </div>
      <div className={cn(hud, 'absolute top-6 left-7 max-w-[55%] truncate text-white/85 sm:top-7 sm:left-8')}>{opts.hudLabel?.trim() || label}</div>
      {opts.clock !== false && (
        <div className={cn(hud, 'absolute top-6 right-7 flex items-center gap-2 text-white/85 sm:top-7 sm:right-8')}>
          <span className={cn('size-1.5 rounded-full', res ? 'animate-pulse bg-[#ff7a59]' : 'bg-white/40')} />
          {res ? 'Live' : 'Linking'} {time}
        </div>
      )}
      {(opts.readouts ?? []).length > 0 && (
        <div className={cn(hud, 'absolute bottom-5 left-6 flex max-w-[70%] flex-wrap gap-x-4 gap-y-1 sm:bottom-6 sm:left-7')}>
          {(opts.readouts ?? []).map((id) => (
            <Readout key={id} id={id} row={rows[id] ?? {}} />
          ))}
        </div>
      )}
      {opts.resolution !== false && res && <div className={cn(hud, 'absolute right-7 bottom-6 text-white/50 sm:right-8 sm:bottom-7')}>{res} · WebRTC</div>}
    </div>
  )
}
