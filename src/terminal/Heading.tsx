// A section heading's words and the rule beside them, drawn the same on the page and in the card window's preview,
// from its options (opts.heading, see headingOpts.ts): size, colour, an ASCII icon, capitals, line / dots / none.
import { cn } from '@/lib/utils'
import type { HeadingOpts } from './headingOpts'
import { T } from './theme'

const SIZE = { small: 'text-[1.05em]', normal: 'text-[1.35em]', large: 'text-[1.8em]' } as const

/** The rule itself: across (beside words, or a divider) or, in a top / bottom dock, up and down. */
export function Rule({ rule = 'line', vertical, full }: { rule?: HeadingOpts['rule'] | 'line'; vertical?: boolean; full?: boolean }) {
  if (rule === 'none') return null
  if (rule === 'slashes')
    return (
      <span aria-hidden className={cn('overflow-hidden font-[family-name:var(--t-font)] leading-none whitespace-nowrap text-[var(--t-dim)] select-none', vertical ? 'self-center [writing-mode:vertical-rl]' : 'min-w-8 flex-1', !full && !vertical && 'mb-[0.45em]')}>
        {'// '.repeat(60)}
      </span>
    )
  const style = rule === 'dots' ? 'border-dotted' : rule === 'dashes' ? 'border-dashed' : 'border-solid'
  return vertical ? (
    <span aria-hidden className={cn('w-0 self-stretch border-l-2 border-[var(--t-border-strong)]', style)} />
  ) : (
    <span aria-hidden className={cn('h-0 min-w-8 flex-1 border-b-2 border-[var(--t-border-strong)]', style, rule === 'line' && !full && 'border-b border-[var(--t-border)]', !full && 'mb-[0.6em]')} />
  )
}

/** A heading with no words: only its rule, across the space (a divider between cards). */
export function Divider({ opts = {}, vertical }: { opts?: HeadingOpts; vertical?: boolean }) {
  return (
    <div role="separator" aria-orientation={vertical ? 'vertical' : 'horizontal'} className={cn('flex min-w-0', vertical ? 'h-full min-h-6 justify-center px-1' : 'w-full items-center py-1')}>
      {opts.icon && !vertical && <span className="mr-2 font-[family-name:var(--t-font)] text-[var(--t-muted)]">{opts.icon}</span>}
      <Rule rule={opts.rule} vertical={vertical} full />
    </div>
  )
}

export function HeadingText({ text, opts = {}, accent, align = 'start' }: { text: string; opts?: HeadingOpts; accent?: boolean; align?: 'start' | 'center' | 'end' }) {
  if (!text.trim()) return <Divider opts={opts} />
  const colour = opts.colour && opts.colour !== 'state' && opts.colour !== 'plain' ? `var(--t-${opts.colour})` : undefined
  const rule = opts.rule ?? 'line'
  return (
    <>
      <span className={cn(SIZE[opts.size ?? 'normal'], 'leading-tight font-semibold', !colour && (accent ? T.cyan : T.text), opts.caps && 'tracking-[0.18em] uppercase')} style={colour ? { color: colour } : undefined}>
        {opts.icon && <span className="mr-[0.5em] font-[family-name:var(--t-font)]">{opts.icon}</span>}
        {text}
      </span>
      {align === 'start' && <Rule rule={rule} />}
    </>
  )
}
