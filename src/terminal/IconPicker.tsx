// A view's icon as a normal dropdown: a button showing the current icon, opening a grid to choose from.
// "Automatic" guesses from the view's name; "No icon" turns it off.
import { Ban, ChevronDown, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Floating } from './Floating'
import type { Tab } from './tabs'
import { VIEW_ICONS, viewIcon } from './viewIcons'

const tile = 'grid size-11 place-items-center rounded-[calc(var(--t-radius)+2px)] border-2 outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]'
const on = 'border-[var(--t-cyan)] bg-[var(--t-sel)] text-[var(--t-text)]'
const off = 'border-transparent text-[var(--t-text)] hover:bg-[var(--t-hover)]'

export function IconPicker({ t, onPick }: { t: Tab; onPick: (icon: string | undefined) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && !panel.current?.contains(e.target as Node) && setOpen(false)
    window.addEventListener('pointerdown', away, true)
    return () => window.removeEventListener('pointerdown', away, true)
  }, [open])
  const shown = viewIcon(t)
  const Current = shown ? VIEW_ICONS[shown] : Ban
  const guess = viewIcon({ ...t, icon: undefined })
  const Guess = guess ? VIEW_ICONS[guess] : Sparkles
  const pick = (icon: string | undefined) => {
    onPick(icon)
    setOpen(false)
  }
  return (
    <div ref={box} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Icon for ${t.name}: ${t.icon === 'none' ? 'none' : t.icon ? t.icon : 'automatic'}`}
        className="flex h-10 items-center gap-2 rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border-strong)] bg-[var(--t-raised)] pr-2.5 pl-3 text-[var(--t-text)] outline-none hover:bg-[var(--t-hover)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]"
      >
        <Current className={cn('size-5', !shown && 'text-[var(--t-muted)]')} strokeWidth={1.75} />
        <ChevronDown className={cn('size-4 text-[var(--t-muted)] transition-transform', open && 'rotate-180')} />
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
          className="flex w-[19rem] flex-col gap-3 rounded-[calc(var(--t-radius)+4px)] border border-[var(--t-border-strong)] bg-[var(--t-pane)] p-3 shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
        >
          <div className="flex flex-col gap-1">
            <button type="button" role="option" aria-selected={!t.icon} onClick={() => pick(undefined)} className={cn('flex items-center gap-3 rounded-[calc(var(--t-radius)+2px)] border-2 px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', !t.icon ? on : off)}>
              <Guess className="size-5 shrink-0" strokeWidth={1.75} />
              <span className="flex flex-col leading-tight">
                <span className="font-medium">Automatic</span>
                <span className="text-[12.5px] text-[var(--t-muted)]">picked from the name</span>
              </span>
            </button>
            <button type="button" role="option" aria-selected={t.icon === 'none'} onClick={() => pick('none')} className={cn('flex items-center gap-3 rounded-[calc(var(--t-radius)+2px)] border-2 px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', t.icon === 'none' ? on : off)}>
              <Ban className="size-5 shrink-0 text-[var(--t-muted)]" strokeWidth={1.75} />
              <span className="font-medium">No icon</span>
            </button>
          </div>
          <div className="h-px bg-[var(--t-border)]" />
          <div className="grid grid-cols-6 gap-1">
            {Object.entries(VIEW_ICONS).map(([k, Icon]) => (
              <button key={k} type="button" role="option" aria-selected={t.icon === k} aria-label={k} title={k} onClick={() => pick(k)} className={cn(tile, t.icon === k ? on : off)}>
                <Icon className="size-5" strokeWidth={1.75} />
              </button>
            ))}
          </div>
        </Floating>
      )}
    </div>
  )
}
