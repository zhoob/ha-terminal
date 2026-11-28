// The frame for a page inside a card's options (like HA's "Entity row editor"): a back arrow and title in a
// light outer frame, the fields on a darker inner panel (the same nesting as the card's list). It tells
// the card window it's open (useSubPage), so Done becomes "Back" and Escape steps back too.
import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useSubPage } from './subPageStore'
import { ui } from './settingsUi'

export function SubPage({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  const back = useRef(onBack)
  useEffect(() => {
    back.current = onBack
  })
  useEffect(() => {
    useSubPage.getState().set({ title, back: () => back.current() })
    return () => useSubPage.getState().set(null)
  }, [title])
  return (
    // The same block as a card's lists (CardList): a strong edge and a violet-tinted header bar (user 2026-11-20).
    <div className="t-list flex flex-col overflow-hidden rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-pane)]">
      <div className="flex items-center gap-2 border-b border-[var(--t-border-strong)] t-list-head bg-[color-mix(in_oklab,var(--t-violet)_18%,var(--t-raised))] py-1.5 pr-3 pl-1.5">
        <button type="button" onClick={onBack} aria-label="Back to the card's options" className={ui.icon}>
          <ArrowLeft className="size-5" />
        </button>
        <span className="text-[16px] font-semibold text-[var(--t-text)]">{title}</span>
      </div>
      <div className="flex flex-col gap-5 p-4">{children}</div>
    </div>
  )
}
