// A slider drawn in text (user 2026-11-21: the media card's ASCII look, "an option to scrub"): ████████░░░░ across
// its width (or a fixed number of characters). Click or drag along it to set a value, or focus it and use the arrow
// keys (Shift for bigger steps), Home and End. Disabled: drawn dim, does nothing.
import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { cn } from '@/lib/utils'
import { useColumns } from './fit'

export function AsciiSlider({ value, max, onChange, disabled, label, valueText, step, chars, tone = 'var(--t-cyan)' }: {
  value: number
  max: number
  onChange: (v: number) => void
  disabled?: boolean
  label: string
  valueText: string
  /** Arrow-key step (Shift: ×5). */
  step: number
  /** A fixed width in characters; otherwise it fills the space it has. */
  chars?: number
  tone?: string
}) {
  const [ref, cols] = useColumns()
  const dragging = useRef(false)
  const n = Math.max(4, chars ?? cols)
  const frac = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  const full = Math.round(frac * n)
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    return Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * max
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return
    const big = e.shiftKey ? step * 5 : step
    const next = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? value + big : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? value - big : e.key === 'Home' ? 0 : e.key === 'End' ? max : null
    if (next === null) return
    e.preventDefault()
    onChange(Math.min(max, Math.max(0, next)))
  }
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      aria-valuetext={valueText}
      aria-disabled={disabled || undefined}
      onPointerDown={(e) => {
        if (disabled) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        dragging.current = true
        onChange(at(e))
      }}
      onPointerMove={(e) => dragging.current && onChange(at(e))}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
      onKeyDown={key}
      className={cn(
        'relative overflow-hidden leading-none whitespace-pre select-none outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]',
        chars ? 'shrink-0' : 'min-w-0 flex-1',
        disabled ? 'cursor-default opacity-50' : 'cursor-pointer',
      )}
      style={chars ? { width: `${chars}ch` } : undefined}
    >
      <span style={{ color: tone }}>{'█'.repeat(full)}</span>
      <span className="text-[var(--t-border-strong)]">{'░'.repeat(Math.max(0, n - full))}</span>
    </div>
  )
}
