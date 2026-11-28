// The Space card's options in the card window: how big the gap is. Quick sizes (S M L XL), or any amount with the
// slider or the number box (user 2026-11-21: "adjustable beyond S M L"). You can also drag its edge on the page.
import { MoveVertical } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { CardSection } from './CardSection'
import { ui } from './settingsUi'
import { SPACE_MAX, SPACE_MIN, SPACE_SIZES, spaceLine, spacePreset, spaceRem } from './space'
import { useTabs, type Tab, type TabView } from './tabs'

const seg = ui.seg
const label = ui.label

export function SpaceSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const rem = spaceRem(view.line)
  const preset = spacePreset(view.line)
  const set = (n: number) => useTabs.getState().setViewLine(tab.id, view.id, spaceLine(n))
  // The number box keeps what you're typing until it's a size (so "2." or an empty box don't jump).
  const [draft, setDraft] = useState<string | null>(null)
  // The slider runs to 12rem; bigger amounts go in the box (up to 30).
  const sliderMax = Math.max(12, rem)
  return (
    <CardSection icon={MoveVertical} title="Space" help="An empty gap between cards. It only shows while you’re editing; on the page it’s just room.">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <span className={label}>Quick sizes</span>
          <span role="radiogroup" aria-label="Quick sizes" className="inline-flex w-fit rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border-strong)] p-0.5">
            {SPACE_SIZES.map((x) => (
              <button key={x.v} type="button" role="radio" aria-checked={preset === x.v} title={`${x.rem}rem`} onClick={() => (setDraft(null), set(x.rem))} className={seg(preset === x.v)}>
                {x.label}
              </button>
            ))}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={label}>Exact size</span>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="range"
              min={SPACE_MIN}
              max={sliderMax}
              step={0.25}
              value={rem}
              onChange={(e) => (setDraft(null), set(Number(e.target.value)))}
              aria-label="Space size"
              aria-valuetext={`${rem} rem`}
              className="t-media-range h-1.5 min-w-40 flex-1 cursor-pointer"
              style={{ ['--pct' as string]: `${((rem - SPACE_MIN) / (sliderMax - SPACE_MIN)) * 100}%` }}
            />
            <label className="flex items-center gap-1.5 text-[13.5px] text-[var(--t-muted)]">
              <input
                type="number"
                min={SPACE_MIN}
                max={SPACE_MAX}
                step={0.25}
                value={draft ?? String(rem)}
                onChange={(e) => {
                  setDraft(e.target.value)
                  const n = Number(e.target.value)
                  if (e.target.value.trim() && Number.isFinite(n) && n > 0) set(n)
                }}
                onBlur={() => setDraft(null)}
                aria-label="Space size in rem"
                className={cn(ui.input, 'h-9 w-24 text-right tabular-nums')}
              />
              rem
            </label>
          </div>
          <span className={ui.hint}>
            {rem}rem is about {Math.round(rem * 16)}px. Anything from {SPACE_MIN} to {SPACE_MAX}rem. On the page you can also drag its edge while editing.
          </span>
        </div>

        <span className={ui.hint}>In a top or bottom dock it’s room side to side. It doesn’t count toward a dock’s cards.</span>
      </div>
    </CardSection>
  )
}
