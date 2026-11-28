// Cards whose look depends on their own options (TabView.opts) are drawn here, in one place, for the grid,
// the docks and the card window's live preview. Anything else returns null and is drawn from its command's
// output as before. Add a card type here when it gets options (with its panel in cardOptions.ts).
import { spaceLabel, spaceRem } from './space'
import { createElement, type ReactNode } from 'react'
import { ChartCard } from './ChartCard'
import { Glance } from './Glance'
import { Cam } from './Out'
import type { CardOpts } from './tabs'
import { Top } from './Top'
import { useTopLayout } from './topLayout'
import { useViewRunner } from './viewRunner'
import { Explorer } from './Explorer'
import { HeadingText } from './Heading'
import { PowerTop } from './Power'
import { DoctorCard } from './Doctor'
import { AlertFeed } from './Feed'
import { LogCard } from './LogCard'
import { logLine } from './logOpts'
import { Cal } from './Calendar'
import { calLine } from './calOpts'
import { Weather } from './Weather'
import { MediaCard } from './MediaCard'
import { mediaEntity } from './mediaOpts'
import { TimelineCard } from './TimelineCard'
import { WatchCard } from './WatchCard'
import { watchEntity } from './watchOpts'

export function cardWithOpts(line: string, opts?: CardOpts): ReactNode | null {
  const [cmd, ...args] = line.trim().split(/\s+/)
  if (cmd === 'glance') return createElement(Glance, { line, opts: opts?.glance })
  if (cmd === 'chart' || cmd === 'graph') return createElement(ChartCard, { line, opts: opts?.chart })
  const watched = watchEntity(line)
  if (watched) return createElement(WatchCard, { entity: watched, opts: opts?.watch })
  // history cmds is the command list, not a timeline.
  if ((cmd === 'history' || cmd === 'hist' || cmd === 'journal') && args[0] !== 'cmds' && args[0] !== 'commands') return createElement(TimelineCard, { line, opts: opts?.timeline })
  if (cmd === 'weather' || cmd === 'wx') return createElement(Weather, { entity: args.find((a) => a.startsWith('weather.')), opts: opts?.weather })
  if (cmd === 'space') return createElement('div', { className: 'grid place-items-center rounded-[var(--t-radius)] border border-dashed border-[var(--t-border-strong)] font-sans text-[12px] text-[var(--t-muted)]', style: { height: `${Math.max(1.5, spaceRem(line))}rem` } }, `space · ${spaceLabel(line)} · only shows while editing`)
  if (cmd === 'player') return createElement(MediaCard, { entity: mediaEntity(line), opts: opts?.media })
  if (cmd === 'cal') {
    const c = calLine(line)
    return createElement(Cal, { calendars: c.ids, days: c.days, opts: opts?.cal })
  }
  const logged = logLine(line)
  if (logged) return createElement(LogCard, { entity: logged.entity, hours: logged.hours, opts: opts?.log })
  if (cmd === 'feed') return createElement(AlertFeed, { opts: opts?.feed })
  if (cmd === 'doctor' || cmd === 'dr' || cmd === 'health') return createElement(DoctorCard, { quiet: args.includes('-q'), opts: opts?.doctor })
  if (cmd === 'power' || cmd === 'htop' || cmd === 'watts') return createElement(PowerTop, { by: args[0] === 'today' ? 'today' : 'now', opts: opts?.power })
  // The heading's preview in the card window (the page draws headings itself, without a card frame).
  if (cmd === 'heading') return createElement('div', { className: 'flex min-w-0 items-end gap-4' }, createElement(HeadingText, { text: args.join(' '), opts: opts?.heading }))
  if (cmd === 'tree' || cmd === 'explorer') return createElement(Explorer, { opts: opts?.tree })
  // An entities card on a view (dock / dock show <id>), with its look (list or tree, file names).
  if (cmd === 'dock' && (!args[0] || args[0] === 'show')) return createElement(Top, { run: (l: string) => void useViewRunner.getState().act?.(l), dock: args[1] ?? useTopLayout.getState().active, look: opts?.entities })
  if (cmd === 'cam') return createElement(Cam, { hd: args.includes('hd'), entity: args.find((a) => a.startsWith('camera.')), opts: opts?.camera })
  return null
}
