// The on/off look used inside Settings' switch buttons (the button around it carries role="switch"
// and aria-checked; this is only the picture).
import { cn } from '@/lib/utils'

export function Knob({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={cn('relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors', on ? 'border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_55%,transparent)]' : 'border-[var(--t-border-strong)] bg-[var(--t-raised)]')}>
      <span className={cn('absolute size-3.5 rounded-full transition-[left] duration-150 motion-reduce:transition-none', on ? 'left-[18px] bg-[var(--t-text)]' : 'left-[2px] bg-[var(--t-muted)]')} />
    </span>
  )
}
