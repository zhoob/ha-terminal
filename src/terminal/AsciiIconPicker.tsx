// One field for an ASCII icon (like Home Assistant's icon picker): it shows the icon in use and opens a
// grid to choose from, plus "Automatic" (picked from what the entity is and its state) and a box to type
// your own (any short text, up to 4 characters). Used by card options (glance rows and, later, others).
import { ui } from './settingsUi'
import { ChevronDown, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Floating } from './Floating'
import { ICON_PRESETS } from './glanceIcons'

/** optional: unset means no icon (a "No icon" choice is added, and Automatic is stored as 'auto'). */
export function AsciiIconPicker({ value, auto, onChange, label, optional }: { value?: string; auto: string; onChange: (icon: string | undefined) => void; label: string; optional?: boolean }) {
  const [open, setOpen] = useState(false)
  const [custom, setCustom] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && !panel.current?.contains(e.target as Node) && setOpen(false)
    window.addEventListener('pointerdown', away, true)
    return () => window.removeEventListener('pointerdown', away, true)
  }, [open])
  const pick = (icon: string | undefined) => {
    onChange(icon)
    setOpen(false)
    setCustom('')
  }
  // With optional, "auto" is a stored choice and unset means no icon.
  const isAuto = optional ? value === 'auto' : !value
  const shown = optional ? (value === 'auto' ? auto : value) : (value ?? auto)
  const tile = (on: boolean) => cn('grid h-10 min-w-12 place-items-center rounded-lg border-2 px-1.5 font-[family-name:var(--t-font)] text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', on ? 'border-[var(--t-cyan)] bg-[var(--t-sel)] text-[var(--t-text)]' : 'border-transparent text-[var(--t-text)] hover:bg-[var(--t-hover)]')
  return (
    <div ref={box} className="relative flex flex-col gap-1.5">
      <span className={ui.label}>Icon</span>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${isAuto ? `automatic (${auto})` : (shown ?? 'no icon')}`}
        className="flex h-10 w-full items-center gap-3 rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border-strong)] bg-[var(--t-raised)] px-3 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]"
      >
        <span className="min-w-10 font-[family-name:var(--t-font)] text-[16px] font-semibold text-[var(--t-text)]">{shown ?? '—'}</span>
        <span className="min-w-0 flex-1 truncate text-[13.5px] text-[var(--t-muted)]">{isAuto ? 'automatic: changes with its state' : shown ? 'your icon' : 'no icon'}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-[var(--t-muted)] transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        // Floats above everything, so the box it sits in can't cut it off (user 2026-11-21).
        <Floating
          anchor={trigger}
          panelRef={panel}
          settings
          role="listbox"
          aria-label="Choose an icon"
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            e.stopPropagation()
            setOpen(false)
          }}
          className="flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-pane)] p-3 shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
        >
          {optional && (
            <button type="button" role="option" aria-selected={!value} onClick={() => pick(undefined)} className={cn('flex items-center gap-3 rounded-lg border-2 px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', !value ? 'border-[var(--t-cyan)] bg-[var(--t-sel)]' : 'border-transparent hover:bg-[var(--t-hover)]')}>
              <span className="w-4 text-center font-[family-name:var(--t-font)] text-[var(--t-muted)]">—</span>
              <span className="font-medium text-[var(--t-text)]">No icon</span>
            </button>
          )}
          <button type="button" role="option" aria-selected={isAuto} onClick={() => pick(optional ? 'auto' : undefined)} className={cn('flex items-center gap-3 rounded-lg border-2 px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', isAuto ? 'border-[var(--t-cyan)] bg-[var(--t-sel)]' : 'border-transparent hover:bg-[var(--t-hover)]')}>
            <Sparkles className="size-4 shrink-0 text-[var(--t-cyan)]" />
            <span className="flex flex-col leading-tight">
              <span className="font-medium text-[var(--t-text)]">
                Automatic <span className="font-[family-name:var(--t-font)]">{auto}</span>
              </span>
              <span className="text-[12.5px] text-[var(--t-muted)]">picked from what it is, and changes with its state</span>
            </span>
          </button>
          <div className="grid grid-cols-6 gap-1">
            {ICON_PRESETS.map((p) => (
              <button key={p} type="button" role="option" aria-selected={value === p} aria-label={p} onClick={() => pick(p)} className={tile(value === p)}>
                {p}
              </button>
            ))}
          </div>
          <form
            className="flex items-center gap-2 border-t border-[var(--t-border)] pt-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (custom.trim()) pick(custom.trim())
            }}
          >
            <input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={4} placeholder="Your own: e.g. :-)" aria-label="Type your own icon" className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--t-border-strong)] bg-[var(--t-raised)] px-3 font-[family-name:var(--t-font)] text-[14px] text-[var(--t-text)] outline-none focus:border-[var(--t-cyan)]" />
            <button type="submit" disabled={!custom.trim()} className="h-9 rounded-lg border border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_25%,var(--t-pane))] px-3 text-[13.5px] font-medium text-[var(--t-text)] outline-none disabled:opacity-40">
              Use
            </button>
          </form>
        </Floating>
      )}
    </div>
  )
}
