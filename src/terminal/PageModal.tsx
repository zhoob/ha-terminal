// The big window used for editing on the page (cards, views, entities): the Settings look, centred, closed
// by Escape, × or a click outside. data-card-size-menu tells edit mode not to end on that Escape.
import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

export function PageModal({ label, title, help, onClose, footer, size = 'lg', children }: { label: string; title: ReactNode; help?: string; onClose: () => void; footer?: ReactNode; size?: 'md' | 'lg'; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  // Focus the window itself (not a button), so Escape works straight away without a stray focus ring.
  useEffect(() => box.current?.focus(), [])
  return createPortal(
    <div className="t-settings-host fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[3px]" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box}
        tabIndex={-1}
        data-card-size-menu
        role="dialog"
        aria-modal
        aria-label={label}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          e.stopPropagation()
          onClose()
        }}
        className={cn('t-settings flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl border border-[var(--t-border)] bg-[var(--t-pane)] font-sans text-[14.5px] text-[var(--t-text)] shadow-[0_32px_96px_rgba(0,0,0,0.55)] outline-none', size === 'md' ? 'max-w-[640px]' : 'max-w-[1120px]')}
      >
        <div className="flex items-start gap-4 px-8 pt-7 pb-5">
          <div className="min-w-0 flex-1">
            <h2 className="text-[21px] font-semibold tracking-[-0.01em]">{title}</h2>
            {help && <p className="mt-1 text-[14px] leading-relaxed text-[var(--t-muted)]">{help}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full text-[var(--t-muted)] outline-none hover:bg-[var(--t-hover)] hover:text-[var(--t-text)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
            <X className="size-5" />
          </button>
        </div>
        <div className="@container min-h-0 flex-1 overflow-y-auto border-t border-[var(--t-border-soft)] px-8 py-7">{children}</div>
        {footer && <div className="flex flex-wrap items-center gap-3 border-t border-[var(--t-border-soft)] px-8 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
