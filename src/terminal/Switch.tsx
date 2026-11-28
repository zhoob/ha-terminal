// The one on/off switch for settings and card panels (design pass, user 2026-11-23): the knob, its label, and an
// optional hint under it (or a short note beside it). Every panel uses this rather than its own copy.
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Knob } from './Knob'

export function Switch({ on, onFlip, label, hint, note, disabled, className }: { on: boolean; onFlip: () => void; label: ReactNode; hint?: ReactNode; note?: ReactNode; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onFlip}
      className={cn('flex w-fit max-w-full items-center gap-3 rounded-[var(--t-radius)] px-1 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)] disabled:opacity-40', className)}
    >
      <Knob on={on} />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="text-[14px] text-[var(--t-text)]">
          {label}
          {note && <span className="ml-2 text-[12.5px] text-[var(--t-muted)]">{note}</span>}
        </span>
        {hint && <span className="mt-0.5 text-[12.5px] text-[var(--t-muted)]">{hint}</span>}
      </span>
    </button>
  )
}
