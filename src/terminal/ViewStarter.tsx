// An empty view while editing (user 2026-11-16): three one-click starting layouts built from this Home
// Assistant (its cameras, weather, calendars, entities cards), or start blank with Add card. Picking one
// fills the view in one go, with an Undo toast.
import { Camera, LayoutDashboard, Plus, SquareTerminal, type LucideIcon } from 'lucide-react'
import type { HassEntities, HassEntity } from 'home-assistant-js-websocket'
import { toast } from 'sonner'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { usePageCards } from './pageCards'
import type { SidePane } from './sidePanes'
import { useTabs, type Tab, type TabView, type TerminalPlace, type ViewSize } from './tabs'
import { useTopLayout } from './topLayout'

const live = (e: HassEntity) => e.state !== 'unavailable' && e.state !== 'unknown'
const of = (es: HassEntities, test: (e: HassEntity) => boolean, max: number) => Object.values(es).filter((e) => live(e) && test(e)).slice(0, max)
const rid = () => Math.random().toString(36).slice(2, 7)
const card = (line: string, size: ViewSize): TabView => ({ id: `${line}-${rid()}`, line, size })
const docked = (line: string, side: SidePane['side']): SidePane => ({ id: `p-${rid()}`, line, size: 'full', side })

type Starter = { id: string; name: string; about: string; Icon: LucideIcon; art: 'wall' | 'dash' | 'term'; build: (es: HassEntities, dock: string) => { views: TabView[]; panes: SidePane[]; terminal: TerminalPlace } }

const STARTERS: Starter[] = [
  {
    id: 'wall',
    name: 'Camera wall',
    about: 'Your cameras in a grid, nothing else.',
    Icon: Camera,
    art: 'wall',
    build: (es) => {
      const cams = of(es, (e) => e.entity_id.startsWith('camera.') && !/snapshot|llm|vision/i.test(e.entity_id + String(e.attributes.friendly_name ?? '')), 6)
      return { views: cams.map((e) => card(`cam ${e.entity_id} hd`, cams.length > 4 ? 'medium' : 'half')), panes: [], terminal: 'none' }
    },
  },
  {
    id: 'dash',
    name: 'Dashboard with docks',
    about: 'Your entities on the left, weather and calendar in the middle, live events on the right.',
    Icon: LayoutDashboard,
    art: 'dash',
    build: (es, dock) => {
      const weather = of(es, (e) => e.entity_id.startsWith('weather.'), 1)
      const cals = of(es, (e) => e.entity_id.startsWith('calendar.'), 3)
      const temps = of(es, (e) => e.entity_id.startsWith('sensor.') && e.attributes.device_class === 'temperature' && !/cpu|processor|battery/i.test(e.entity_id), 3)
      return {
        views: [
          ...weather.map((e) => card(`weather ${e.entity_id}`, 'half')),
          ...(cals.length ? [card(`cal ${cals.map((e) => e.entity_id).join(' ')}`, 'half')] : []),
          ...(temps.length ? [card(`chart ${temps.map((e) => e.entity_id).join(' ')}`, 'full')] : []),
        ],
        panes: [docked(dock ? `dock show ${dock}` : 'dock', 'left'), docked('events', 'right')],
        terminal: 'none',
      }
    },
  },
  {
    id: 'term',
    name: 'Terminal and a dock',
    about: 'The terminal fills the page, with your entities and live events down the right.',
    Icon: SquareTerminal,
    art: 'term',
    build: (_es, dock) => ({ views: [], panes: [docked(dock ? `dock show ${dock}` : 'dock', 'right'), docked('events', 'right')], terminal: 'below' }),
  },
]

/** A tiny drawing of each starter. */
function Art({ kind }: { kind: Starter['art'] }) {
  const box = 'rounded-[3px]'
  const cards = 'bg-[var(--t-violet)]/45'
  const ents = 'bg-[var(--t-cyan)]/60'
  const events = 'bg-[var(--t-amber)]/60'
  return (
    <span aria-hidden className="flex h-20 w-full gap-1 rounded-[6px] border border-[var(--t-border)] bg-[var(--t-bg)] p-1.5">
      {kind === 'wall' && (
        <span className="grid flex-1 grid-cols-2 gap-1">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={cn(box, 'bg-[var(--t-dim)]/50')} />
          ))}
        </span>
      )}
      {kind === 'dash' && (
        <>
          <span className={cn(box, ents, 'w-1/5')} />
          <span className="grid flex-1 grid-cols-2 grid-rows-2 gap-1">
            <span className={cn(box, cards)} />
            <span className={cn(box, cards)} />
            <span className={cn(box, cards, 'col-span-2')} />
          </span>
          <span className={cn(box, events, 'w-1/5')} />
        </>
      )}
      {kind === 'term' && (
        <>
          <span className={cn(box, 'flex-1 bg-[var(--t-cyan)]/25')} />
          <span className="flex w-1/4 flex-col gap-1">
            <span className={cn(box, ents, 'flex-1')} />
            <span className={cn(box, events, 'flex-1')} />
          </span>
        </>
      )}
    </span>
  )
}

export function ViewStarter({ tab }: { tab: Tab }) {
  const docks = useTopLayout((s) => s.docks)
  const pick = (s: Starter) => {
    const before = useTabs.getState().tabs
    const built = s.build(useHa.getState().entities, docks[0]?.id ?? '')
    useTabs.getState().patchTab(tab.id, built)
    toast(`Set up ${tab.name} as “${s.name}”`, { duration: 8000, action: { label: 'Undo', onClick: () => useTabs.getState().restoreTabs(before) } })
  }
  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="t-settings flex w-full max-w-3xl flex-col items-center gap-5 font-sans">
        <div className="text-center">
          <div className="text-[17px] font-semibold text-[var(--t-text)]">{tab.name} is empty</div>
          <div className="text-[14px] text-[var(--t-muted)]">Start from a layout built from your Home Assistant, or add cards yourself.</div>
        </div>
        <div className="grid w-full gap-3 sm:grid-cols-3">
          {STARTERS.map((s) => (
            <button key={s.id} type="button" onClick={() => pick(s)} className="flex flex-col gap-2.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-pane)] p-3 text-left outline-none hover:border-[var(--t-cyan)] hover:bg-[var(--t-hover)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
              <Art kind={s.art} />
              <span className="flex items-center gap-2 text-[14.5px] font-semibold text-[var(--t-text)]">
                <s.Icon className="size-4 text-[var(--t-cyan)]" /> {s.name}
              </span>
              <span className="text-[13px] leading-snug text-[var(--t-muted)]">{s.about}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => usePageCards.getState().show({ kind: 'add', tab: tab.id })} className="inline-flex h-9 items-center gap-2 rounded-lg border border-dashed border-[var(--t-border-strong)] px-4 text-[14px] text-[var(--t-text)] outline-none hover:border-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
          <Plus className="size-4" /> Start blank: add a card
        </button>
      </div>
    </div>
  )
}
