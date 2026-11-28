// Modern or ASCII (user 2026-11-28): the one Look choice for cards that come in both, always in this order with a
// line saying what the chosen one looks like. Media player (default Modern), Weather and Live value (default ASCII).
import { ui } from './settingsUi'

export function LookPicker({ modern, onChange, modernHint, asciiHint }: { modern: boolean; onChange: (modern: boolean) => void; modernHint: string; asciiHint: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className={ui.label}>Look</span>
      <span role="radiogroup" aria-label="Look" className={ui.segGroup}>
        <button type="button" role="radio" aria-checked={modern} onClick={() => onChange(true)} className={ui.seg(modern)}>
          Modern
        </button>
        <button type="button" role="radio" aria-checked={!modern} onClick={() => onChange(false)} className={ui.seg(!modern)}>
          ASCII
        </button>
      </span>
      <span className={ui.hint}>{modern ? modernHint : asciiHint}</span>
    </div>
  )
}
