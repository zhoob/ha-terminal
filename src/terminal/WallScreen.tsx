// Wall screen pieces: the dim overlay, the kiosk exit button, the text-bar slider (the same look as a
// light's brightness on an entities card), the "Screen" items an entities card can show, and
// Settings → Wall screen.
import { Switch } from './Switch'
import { JumpPage } from './JumpPage'
import { Maximize, Minimize, Monitor, Moon, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { ui } from './settingsUi'
import { useTabs } from './tabs'
import { T, bar, toggleFullscreen } from './theme'
import { APP_ITEMS, WALL_RANGES, markActive, useWall, type AppItemId } from './wallStore'

// ---------------------------------------------------------------- on screen

/** Darkens the screen while idle. The first tap only wakes it (it never reaches what's underneath). */
export function DimOverlay() {
  const dimmed = useWall((s) => s.dimmed)
  const level = useWall((s) => s.dimLevel)
  // Always mounted. After waking it stays visible (and catching taps) for 450 ms before hiding, so the
  // waking tap can't press a button underneath: visibility switches late via transition-delay.
  return (
    <div
      aria-hidden
      onPointerDown={(e) => {
        if (!dimmed) return
        e.preventDefault()
        e.stopPropagation()
        // The click that follows this tap must not press whatever is underneath once the overlay hides.
        const swallow = (ev: MouseEvent) => {
          ev.stopPropagation()
          ev.preventDefault()
        }
        window.addEventListener('click', swallow, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', swallow, true), 600)
        markActive()
      }}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
      }}
      className="fixed inset-0 z-[70] bg-black"
      style={{ opacity: dimmed ? level / 100 : 0, visibility: dimmed ? 'visible' : 'hidden', transition: `opacity 1.5s, visibility 0s linear ${dimmed ? '0s' : '450ms'}` }}
    />
  )
}

/** Kiosk mode's way out: a quiet button in the top-right corner that shows on hover or tap. */
export function KioskExit() {
  const setKiosk = useWall((s) => s.setKiosk)
  useEffect(() => {
    const esc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && !document.querySelector('[role=dialog]') && setKiosk(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [setKiosk])
  return (
    <button
      type="button"
      onClick={() => setKiosk(false)}
      title="leave kiosk mode (Esc)"
      className="fixed top-2 right-2 z-[60] flex items-center gap-1.5 rounded-[var(--t-radius)] border border-[var(--t-border-strong)] bg-[var(--t-raised)] px-2.5 py-1 text-[var(--t-text)] opacity-0 transition-opacity outline-none hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)] [@media(hover:none)]:opacity-60"
    >
      <Minimize className="size-3.5" /> exit kiosk
    </button>
  )
}

// ---------------------------------------------------------------- the text-bar slider

/** A value as a text bar you drag (or arrow-key), like a light's brightness on an entities card. */
export function TextSlider({ label, value, min, max, step, format, onChange, width = 12 }: { label: string; value: number; min: number; max: number; step: number; format: (v: number) => string; onChange: (v: number) => void; width?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [live, setLive] = useState<number | null>(null)
  const shown = live ?? value
  const snap = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step))
  const at = (x: number) => {
    const r = ref.current!.getBoundingClientRect()
    return snap(min + ((x - r.left) / r.width) * (max - min))
  }
  const down = (e: PointerEvent<HTMLSpanElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setLive(at(e.clientX))
  }
  const up = () => {
    if (live !== null && live !== value) onChange(live)
    setLive(null)
  }
  const key = (e: KeyboardEvent<HTMLSpanElement>) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : 0
    if (!d) return
    e.preventDefault()
    onChange(snap(value + d))
  }
  return (
    <span className="inline-flex items-center gap-2 whitespace-pre font-[family-name:var(--t-font)]">
      <span
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={shown}
        aria-valuetext={format(shown)}
        title="drag, or use the arrow keys"
        onPointerDown={down}
        onPointerMove={(e) => live !== null && setLive(at(e.clientX))}
        onPointerUp={up}
        onPointerCancel={() => setLive(null)}
        onKeyDown={key}
        className="cursor-ew-resize touch-none rounded-sm text-[var(--t-cyan)] outline-none select-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]"
      >
        {bar(((shown - min) / (max - min)) * 100, width)}
      </span>
      <span className={cn('tabular-nums', live !== null ? T.cyan : T.text)} style={{ minWidth: '5ch', textAlign: 'right' }}>
        {format(shown)}
      </span>
    </span>
  )
}

const fmtSeconds = (v: number) => (v >= 60 ? `${Math.floor(v / 60)}m${v % 60 ? ` ${v % 60}s` : ''}` : `${v}s`)
const fmtMinutes = (v: number) => `${v}m`
const fmtPct = (v: number) => `${v}%`

// ---------------------------------------------------------------- "Screen" items on an entities card

/** One wall setting as an entities card row: toggles like a switch row, sliders like a light row. */
/** Whether the page is full screen right now (follows Esc and the browser's own controls). */
const onFullscreen = (cb: () => void) => (document.addEventListener('fullscreenchange', cb), () => document.removeEventListener('fullscreenchange', cb))
const useFullscreen = () => useSyncExternalStore(onFullscreen, () => !!document.fullscreenElement)

export function AppItemRow({ id }: { id: string }) {
  const w = useWall()
  const full = useFullscreen()
  const item = APP_ITEMS.find((x) => x.id === id)
  if (!item) return null
  const row = 'flex w-full items-center gap-2 rounded px-1 whitespace-pre hover:bg-[var(--t-hover)]'
  const toggles: Partial<Record<AppItemId, [boolean, () => void]>> = {
    'app.kiosk': [w.kiosk, () => w.setKiosk(!w.kiosk)],
    'app.fullscreen': [full, () => void toggleFullscreen()],
    'app.rotate': [w.rotate, () => w.update({ rotate: !w.rotate })],
    'app.dim': [w.dim, () => w.update({ dim: !w.dim })],
  }
  const t = toggles[item.id]
  if (t) {
    return (
      <div className={row}>
        <button type="button" onClick={t[1]} className={cn('min-w-0 flex-1 truncate text-left outline-none focus-visible:text-[var(--t-cyan)]', t[0] ? T.text : T.muted)}>
          {item.name}
        </button>
        <span className={t[0] ? T.green : T.dim}>{t[0] ? '● on ' : '○ off'}</span>
      </div>
    )
  }
  const slider =
    item.id === 'app.rotate_seconds' ? (
      <TextSlider label="Rotate views every" value={w.rotateSeconds} {...WALL_RANGES.rotateSeconds} format={fmtSeconds} onChange={(v) => w.update({ rotateSeconds: v })} />
    ) : item.id === 'app.dim_after' ? (
      <TextSlider label="Dim after" value={w.dimAfter} {...WALL_RANGES.dimAfter} format={fmtMinutes} onChange={(v) => w.update({ dimAfter: v })} />
    ) : (
      <TextSlider label="Dim level" value={w.dimLevel} {...WALL_RANGES.dimLevel} format={fmtPct} onChange={(v) => w.update({ dimLevel: v })} />
    )
  return (
    <div className={row}>
      <span className={cn('min-w-0 flex-1 truncate', T.muted)}>{item.name}</span>
      {slider}
    </div>
  )
}

// ---------------------------------------------------------------- Settings → Wall screen

export function WallSettings() {
  const w = useWall()
  const tabs = useTabs((s) => s.tabs)
  const entities = useHa((s) => s.entities)
  const motions = Object.values(entities).filter((e) => e.entity_id.startsWith('binary_sensor.') && ['motion', 'occupancy', 'presence'].includes(String(e.attributes.device_class ?? '')))
  const row = 'flex flex-wrap items-center gap-x-6 gap-y-2'
  const lbl = 'w-48 text-[var(--t-text)]'
  const kiosk = (
      <div className="flex flex-col gap-3">
        <Switch on={w.kioskBar} onFlip={() => w.update({ kioskBar: !w.kioskBar })} label="Keep the views bar" hint="So people can still switch views. Settings, search and editing stay hidden." className="self-start" />
        <div>
          <button
            type="button"
            className={ui.primary}
            onClick={() => {
              useWall.getState().setKiosk(true)
              if (!document.fullscreenElement) void toggleFullscreen()
            }}
          >
            <Maximize className="size-4" /> Start kiosk mode
          </button>
        </div>
      </div>
  )
  const rotate = (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <Switch on={w.rotate} onFlip={() => w.update({ rotate: !w.rotate })} label={w.rotate ? 'On' : 'Off'} />
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Views to rotate through">
          {tabs.map((t) => {
            const on = w.rotateViews.includes(t.id)
            return (
              <button key={t.id} type="button" aria-pressed={on} onClick={() => w.update({ rotateViews: on ? w.rotateViews.filter((x) => x !== t.id) : tabs.map((x) => x.id).filter((x) => x === t.id || w.rotateViews.includes(x)) })} className={cn(ui.btn, on && 'border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_18%,transparent)]')}>
                {t.name}
              </button>
            )
          })}
        </div>
        {w.rotate && w.rotateViews.length < 2 && <p className="text-[13.5px] text-[var(--t-amber)]">Pick at least two views to rotate through.</p>}
        <div className={row}>
          <span className={lbl}>Change view every</span>
          <TextSlider label="Rotate views every" value={w.rotateSeconds} {...WALL_RANGES.rotateSeconds} format={fmtSeconds} onChange={(v) => w.update({ rotateSeconds: v })} width={20} />
        </div>
        <div className={row}>
          <span className={lbl}>Start again after no touch for</span>
          <TextSlider label="Start rotating again after nobody has touched the screen for" value={w.rotatePause} {...WALL_RANGES.rotatePause} format={fmtSeconds} onChange={(v) => w.update({ rotatePause: v })} width={20} />
        </div>
      </div>
  )
  const dim = (
      <div className="flex flex-col gap-4">
        <Switch on={w.dim} onFlip={() => w.update({ dim: !w.dim })} label={w.dim ? 'On' : 'Off'} className="self-start" />
        <div className={row}>
          <span className={lbl}>Dim after</span>
          <TextSlider label="Dim after" value={w.dimAfter} {...WALL_RANGES.dimAfter} format={fmtMinutes} onChange={(v) => w.update({ dimAfter: v })} width={20} />
        </div>
        <div className={row}>
          <span className={lbl}>How dark</span>
          <TextSlider label="Dim level" value={w.dimLevel} {...WALL_RANGES.dimLevel} format={fmtPct} onChange={(v) => w.update({ dimLevel: v })} width={20} />
        </div>
        <label className={row}>
          <span className={lbl}>Motion also counts</span>
          <select value={w.motion ?? ''} onChange={(e) => w.update({ motion: e.target.value || null })} className={cn(ui.select, 'min-w-64')}>
            <option value="">No sensor (just this screen)</option>
            {motions.map((e) => (
              <option key={e.entity_id} value={e.entity_id}>
                {String(e.attributes.friendly_name ?? e.entity_id)}
              </option>
            ))}
          </select>
        </label>
        <div>
          <button type="button" className={ui.btn} onClick={() => useWall.getState().setDimmed(true)}>
            <Monitor className="size-4" /> Try it now
          </button>
        </div>
        <p className="border-t border-[var(--t-border)] pt-4 text-[13px] text-[var(--t-muted)]">
          These controls can also sit on an entities card: Settings → Entities cards → Add to a group → <b className="text-[var(--t-text)]">Screen</b>.
        </p>
      </div>
  )
  // One page with a sticky jump bar (user 2026-11-21: like Appearance).
  return (
    <JumpPage
      page="wall"
      sections={[
        { id: 'kiosk', label: 'Kiosk', icon: Maximize, title: 'Kiosk mode', help: 'Only the cards, full screen: no status bar or window frame, nothing can be edited, dragged or resized. Leave with Esc or the button in the top-right corner.', body: kiosk },
        { id: 'rotate', label: 'Rotate views', icon: RefreshCw, title: 'Rotate views', help: 'Shows each chosen view in turn. It stops as soon as someone touches the screen (or moves the mouse, scrolls or types), and starts again once nobody has for the time below. It also waits while a window is open.', body: rotate },
        { id: 'dim', label: 'Dim', icon: Moon, title: 'Dim when nobody’s using it', help: 'Darkens the screen after a while with no mouse, touch or keys in this window. The first tap just wakes it.', body: dim },
      ]}
    />
  )
}
