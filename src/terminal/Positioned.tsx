// Where a card's content sits in its card (Position: left / centre / right, top / middle / bottom), the same in the
// grid, the docks and the card window's preview (user 2026-11-21: "the media card is naturally left aligned, then
// snapping it right looks weird"). Centre and right used to shrink the content to its smallest width, which
// collapsed anything stretchy (time bars, sliders, glance grids, charts). Now each card has a natural width:
// - stretchy cards fill the card, so Position leaves them full width;
// - the media player is a block up to 36rem that moves left, centre or right as a whole;
// - small text cards (headings, status lines) keep their own width, so Position still moves them.
import type { ReactNode } from 'react'
import { contentBox } from './chrome'
import { ContentAlignContext } from './contentAlign'

const FILL = new Set(['glance', 'chart', 'graph', 'cam', 'history', 'hist', 'journal', 'dock', 'power', 'htop', 'watts', 'tree', 'explorer', 'events', 'log', 'watch', 'doctor', 'dr', 'health', 'feed', 'cal', 'top', 'ls'])
const BLOCK: Record<string, string> = { player: '36rem', weather: '40rem', wx: '40rem' }

/** A card's natural width: the most its content takes before Position moves it (undefined: its own width). */
function naturalWidth(line: string): string | undefined {
  const cmd = line.trim().split(/\s+/)[0]
  return FILL.has(cmd) ? '100%' : BLOCK[cmd]
}

export function Positioned({ line, align, valign, children }: { line: string; align?: 'start' | 'center' | 'end'; valign?: 'start' | 'center' | 'end'; children: ReactNode }) {
  const fit = naturalWidth(line)
  return (
    <ContentAlignContext.Provider value={align ?? 'start'}>
    <div className={contentBox(align, valign)}>
      {fit ? (
        <div className="flex w-full min-w-0 flex-col" style={{ maxWidth: fit }}>
          {children}
        </div>
      ) : (
        children
      )}
    </div>
    </ContentAlignContext.Provider>
  )
}
