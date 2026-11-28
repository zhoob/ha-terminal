// The section heading's own options in the card window (user 2026-11-19), in the same style as the other cards:
// size, colour, an ASCII icon, capitals, and the rule beside it (line, dots or none). The words are the title /
// the line (what it shows, above).
import { Switch } from './Switch'
import { cn } from '@/lib/utils'
import { CardSection } from './CardSection'
import { Heading } from 'lucide-react'
import { AsciiIconPicker } from './AsciiIconPicker'
import { cardOpts } from './cardOpts'
import { ROW_COLOURS } from './glanceIcons'
import { HEADING_SPACE, type HeadingOpts, type HeadingSpace } from './headingOpts'
import { ui } from './settingsUi'
import type { Tab, TabView } from './tabs'

const label = ui.label
const seg = ui.seg
const group = ui.segGroup

export function HeadingSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const { set } = cardOpts(tab, view, 'heading')
  const o: HeadingOpts = view.opts?.heading ?? {}
  const size = o.size ?? 'normal'
  const rule = o.rule ?? 'line'
  return (
    <CardSection icon={Heading} title="Heading options" help="Size, colour, icon and the rule beside it.">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <span className={label}>Size</span>
            <span role="radiogroup" aria-label="Size" className={group}>
              {(['small', 'normal', 'large'] as const).map((s) => (
                <button key={s} type="button" role="radio" aria-checked={size === s} onClick={() => set({ size: s === 'normal' ? undefined : s })} className={seg(size === s)}>
                  {s === 'small' ? 'Small' : s === 'normal' ? 'Normal' : 'Large'}
                </button>
              ))}
            </span>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className={label}>Colour</span>
            <select value={o.colour ?? 'state'} onChange={(e) => set({ colour: e.target.value === 'state' ? undefined : (e.target.value as HeadingOpts['colour']) })} className={cn(ui.select, 'h-10 w-40')}>
              {ROW_COLOURS.filter((c) => c.v !== 'plain').map((c) => (
                <option key={c.v} value={c.v}>
                  {c.v === 'state' ? 'Normal' : c.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <AsciiIconPicker optional value={o.icon} auto="#" label="Heading icon" onChange={(icon) => set({ icon: icon === 'auto' ? '#' : icon })} />

        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div className="flex flex-col gap-1.5">
            <span className={label}>Line</span>
            <span role="radiogroup" aria-label="The rule beside it" className={group}>
              {(['line', 'dots', 'dashes', 'slashes', 'none'] as const).map((r) => (
                <button key={r} type="button" role="radio" aria-checked={rule === r} onClick={() => set({ rule: r === 'line' ? undefined : r })} className={seg(rule === r)}>
                  {r === 'line' ? 'A line' : r === 'dots' ? 'Dots' : r === 'dashes' ? 'Dashes' : r === 'slashes' ? '//' : 'Nothing'}
                </button>
              ))}
            </span>
          </div>
          <Switch on={!!o.caps} onFlip={() => set({ caps: o.caps ? undefined : true })} label="CAPITALS" />
        </div>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          {(['above', 'below'] as const).map((k) => (
            <div key={k} className="flex flex-col gap-1.5">
              <span className={label}>Space {k}</span>
              <span role="radiogroup" aria-label={`Space ${k}`} className={group}>
                {HEADING_SPACE.map((x) => {
                  const on = (o[k] ?? 'default') === x.v
                  return (
                    <button key={x.v} type="button" role="radio" aria-checked={on} onClick={() => set({ [k]: on ? undefined : (x.v as HeadingSpace) })} className={seg(on)} title={`${x.rem}rem`}>
                      {x.label}
                    </button>
                  )
                })}
              </span>
            </div>
          ))}
        </div>
        <span className={cn('-mt-2', ui.hint)}>Space adds room above and below it (left and right in a top or bottom dock); click the chosen one again for the default. </span>
        <span className={cn('-mt-2', ui.hint)}>Beside words, the rule only shows when the heading sits on the left (Position, below). With no words it’s a divider: just this rule between cards.</span>
      </div>
    </CardSection>
  )
}
