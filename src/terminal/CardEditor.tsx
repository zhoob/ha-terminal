// Settings → Views → a view → Cards. Each card opens to show exactly what it's showing (which
// entities, which calendar…) with a live preview; the picker shows a drawing of every card type,
// then lets you choose what it shows and see the real card before adding it.
import { Switch } from './Switch'
import { Positioned } from './Positioned'
import Fuse from 'fuse.js'
import { LiveInput } from './LiveInput'
import type { HassEntity } from 'home-assistant-js-websocket'
import type { DockSide } from './sidePanes'
import { Check, X } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { cardLabel, moduleFor, parseLine, withEntities } from './cardLabel'
import { SOURCE_LABEL, useEvents } from './eventsStore'
import { ui } from './settingsUi'
import { MODULES, useTabs, type ModuleType, type Pick, type Tab, type TabView } from './tabs'
import { cardWithOpts } from './cardWithOpts'
import { CARD_OPTIONS } from './cardOptions'
import { CardField, CardSection } from './CardSection'
import { Eye, Frame, PanelRight, Type } from 'lucide-react'
import { EntitiesLookPicker } from './EntitiesCardSettings'
import { useSubPage } from './subPageStore'
import { InPreview } from './previewContext'
import { entityKind, formatValue, searchEntities, useTopLayout } from './topLayout'
import { useViewRunner } from './viewRunner'
import { Loading } from './Out'
import { BODY, CARD, HEAD, HEAD_TITLE } from './chrome'

type EntityPick = Extract<Pick, { kind: 'entity' }>
const name = (e?: HassEntity, id = '') => String(e?.attributes.friendly_name ?? id)

/** Everything about one card: what it shows, its own options, title, title bar, look, where content sits, and a live preview. Size is set by dragging on the page. */

export function CardSettings({ tab, view, top }: { tab: Tab; view: TabView; top?: ReactNode }) {
  const st = useTabs()
  const m = moduleFor(view.line)
  const title = cardLabel(view.line)
  // This card type's own options (see cardOptions.ts).
  const Options = m ? CARD_OPTIONS[m.id] : undefined
  // On one entity's or section's page, only that page shows (the card-wide settings come back on the list).
  const sub = useSubPage((x) => x.page)
  return (
    <div className="grid gap-8 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        {!sub && (
          <CardSection icon={Type} title="Card" help="Its name, and whether it shows a title bar.">
            <CardField label="Title">
              <LiveInput value={view.title ?? ''} onValue={(v) => st.patchView(tab.id, view.id, { title: v.trim() || undefined })} placeholder={title} className={cn(ui.input, 'w-full')} />
            </CardField>
            <Switch on={!view.noHeader} onFlip={() => st.patchView(tab.id, view.id, { noHeader: !view.noHeader || undefined })} label="Show the title bar" className="-mt-1 self-start" />
            {/* An entities card's style sits up here with the title: it's about how the whole card reads. */}
            {m?.id === 'dock' && <EntitiesLookPicker tab={tab} view={view} />}
          </CardSection>
        )}
        {!sub && top && (
          <CardSection icon={PanelRight} title="Where it sits" help="Which dock it's in, or put more cards in this one.">
            {top}
          </CardSection>
        )}
        {!sub && (
          <CardSection icon={Eye} title="What it shows" help={m?.about}>
            <ChooseWhat m={m} line={view.line} onLine={(line) => st.setViewLine(tab.id, view.id, line)} />
          </CardSection>
        )}
        {Options && <Options tab={tab} view={view} />}
        {!sub && (
          <CardSection icon={Frame} title="Frame & position" help="How the card's box looks, and where its content sits in it.">
            <CardField label="Frame">
              <span role="radiogroup" aria-label={`Frame of ${title}`} className={ui.segGroup}>
                {(['normal', 'plain', 'accent'] as const).map((lk) => (
                  <button key={lk} type="button" role="radio" aria-checked={(view.look ?? 'normal') === lk} onClick={() => st.patchView(tab.id, view.id, { look: lk === 'normal' ? undefined : lk })} className={ui.seg((view.look ?? 'normal') === lk)}>
                    {lk === 'normal' ? 'Normal' : lk === 'plain' ? 'Plain (no frame)' : 'Highlight'}
                  </button>
                ))}
              </span>
            </CardField>
            <CardField label="Position" help={<>Where the content sits in its card. Middle-centre is handy for small things in a big card.{m?.id === 'camera' && " Cameras wider than a quarter fill the card, up to the screen's height."}</>}>
              <PositionPicker align={view.align} valign={view.valign} label={title} onPick={(al, va) => (st.alignView(tab.id, view.id, al), st.patchView(tab.id, view.id, { valign: va === 'start' ? undefined : va }))} />
            </CardField>
          </CardSection>
        )}
        {!sub && (
          <p className={cn('px-1', ui.hint)}>
            Runs <code className="font-[family-name:var(--t-font)] text-[var(--t-text)]">{view.line}</code> (the same works in the terminal).
          </p>
        )}
      </div>
      {/* Two columns: the preview stays in view while you scroll through the options (user 2026-11-20). */}
      <div className="flex min-w-0 flex-col gap-2 @3xl:sticky @3xl:top-0 @3xl:max-h-[calc(100dvh-14rem)] @3xl:self-start @3xl:overflow-y-auto">
        <h4 className={ui.label}>Live preview</h4>
        <LivePreview key={view.line} view={view} title={view.title?.trim() || title} />
      </div>
    </div>
  )
}

/** What a card shows, for its kind: entities, an entities card, an events log, or nothing to choose. */
function ChooseWhat({ m, line, onLine }: { m?: ModuleType; line: string; onLine: (line: string) => void }) {
  const docks = useTopLayout((s) => s.docks)
  const logs = useEvents((s) => s.logs)
  if (!m?.pick) return <p className={ui.help}>{m ? 'Nothing to choose for this card: it shows this for your whole home.' : 'A custom card.'}</p>
  if (m.pick.kind === 'dock') {
    const cur = line.split(/\s+/)[2]
    return (
      <label className="flex flex-col gap-1.5">
        <span className={ui.label}>Which entities card</span>
        <select value={cur} onChange={(e) => onLine(m.line([e.target.value]))} className={cn(ui.select, 'max-w-sm')}>
          {docks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.groups.reduce((n, g) => n + g.items.length, 0)} items)
            </option>
          ))}
        </select>
      </label>
    )
  }
  if (m.pick.kind === 'text') {
    const cur = line.split(/\s+/).slice(1).join(' ')
    return (
      <label className="flex flex-col gap-1.5">
        <span className={ui.label}>Heading text</span>
        {/* Saves as you type (user 2026-11-21: edits didn't show until you clicked away); empty makes it a divider. */}
        <LiveInput value={cur} onValue={(v) => onLine(m.line([v.trim()]))} placeholder={m.pick.placeholder} className={cn(ui.input, 'max-w-sm')} />
        <span className={ui.hint}>Leave it empty for a divider: just the line, dots, dashes or // between cards (choose below).</span>
      </label>
    )
  }
  if (m.pick.kind === 'log') {
    const cur = line.split(/\s+/).slice(1).join(' ')
    return (
      <label className="flex flex-col gap-1.5">
        <span className={ui.label}>Which events log</span>
        <select value={logs.some((l) => l.id === cur) ? cur : logs[0].id} onChange={(e) => onLine(m.line([e.target.value]))} className={cn(ui.select, 'max-w-sm')}>
          {logs.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}: {SOURCE_LABEL[l.source].toLowerCase()}
            </option>
          ))}
        </select>
      </label>
    )
  }
  const pick = m.pick
  return <EntityPicker pick={pick} chosen={parseLine(line).ids} onChange={(ids) => ids.length && onLine(withEntities(line, ids))} keepOne />
}

// ---------------------------------------------------------------- choosing entities

/** Chips for what's chosen (× removes), then a list to add from: browse it, or search. */
function EntityPicker({ pick, chosen, onChange, keepOne }: { pick: EntityPick; chosen: string[]; onChange: (ids: string[]) => void; keepOne?: boolean }) {
  const entities = useHa((s) => s.entities)
  const [q, setQ] = useState('')
  const pool = useMemo(() => Object.values(entities).filter((e) => !pick.filter || pick.filter(e)), [entities, pick])
  const fuse = useMemo(() => new Fuse(pool, { keys: ['entity_id', 'attributes.friendly_name'], threshold: 0.3, ignoreLocation: true }), [pool])
  const searchable = pool.length > 8 || !pick.browse
  const found = (q.trim() ? searchEntities(pool, q.trim(), (x) => fuse.search(x).map((r) => r.item)) : pick.browse || !searchable ? pool : []).slice(0, q.trim() ? 12 : 30)
  const many = !!pick.many
  const toggle = (id: string) => {
    if (!many) return onChange([id])
    onChange(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])
  }
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h4 className={ui.label}>{many ? `Shows these ${pick.what}` : `Shows this ${pick.what}`}</h4>
        <p className={ui.hint}>{many ? 'Click × to take one off; pick more below.' : 'Pick a different one below to swap it.'}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {chosen.map((id) => {
          const e = entities[id]
          return (
            <span key={id} className="inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_10%,transparent)] py-1 pr-1.5 pl-3">
              <span className="min-w-0 truncate text-[13.5px] text-[var(--t-text)]" title={id}>
                {name(e, id)}
                {!e && <span className="text-[var(--t-red)]"> (missing)</span>}
              </span>
              {many && !(keepOne && chosen.length === 1) && (
                <button type="button" onClick={() => toggle(id)} aria-label={`Take ${name(e, id)} off this card`} className="grid size-6 shrink-0 place-items-center rounded-full text-[var(--t-muted)] outline-none hover:bg-[var(--t-hover)] hover:text-[var(--t-red)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
                  <X className="size-3.5" />
                </button>
              )}
            </span>
          )
        })}
        {!chosen.length && <span className={ui.help}>Nothing chosen yet.</span>}
      </div>
      {searchable && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${pick.what}${pick.hint ? `: ${pick.hint}` : ''}`} spellCheck={false} className={cn(ui.input, 'w-full')} aria-label={`Search ${pick.what}`} />}
      <div className="flex max-h-64 flex-col overflow-y-auto rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border)]">
        {found.map((e) => {
          const on = chosen.includes(e.entity_id)
          const v = formatValue(e)
          return (
            <button key={e.entity_id} type="button" onClick={() => toggle(e.entity_id)} aria-pressed={on} className={cn('flex items-center gap-3 border-b border-[var(--t-border)] px-3 py-2 text-left outline-none last:border-b-0 hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-hover)]', on && 'bg-[var(--t-sel)]')}>
              <span className={cn('grid size-5 shrink-0 place-items-center border', many ? 'rounded-[4px]' : 'rounded-full', on ? 'border-[var(--t-cyan)] bg-[var(--t-cyan)] text-[var(--t-bg)]' : 'border-[var(--t-border-strong)]')}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] text-[var(--t-text)]">{name(e, e.entity_id)}</span>
                <span className="block truncate text-[12px] text-[var(--t-muted)]">
                  {entityKind(e).label} · <span className="font-[family-name:var(--t-font)]">{e.entity_id}</span>
                </span>
              </span>
              <span className={cn('shrink-0 text-[12.5px]', v.tone)}>{v.text}</span>
            </button>
          )
        })}
        {!found.length && <p className={cn(ui.help, 'px-3 py-3')}>{q.trim() ? 'Nothing matches.' : pool.length ? `Type to search: ${pool.length} to choose from.` : `No ${pick.what} found in your Home Assistant.`}</p>}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- live preview

/** The real card, as it will look on the page (look only: nothing in it can be clicked). */
function LivePreview({ view, title }: { view: TabView; title: string }) {
  const { opts } = view
  // A heading's words are its title when it has one (as the page draws it), else its line.
  const line = view.line.trim().split(/\s+/)[0] === 'heading' && view.title?.trim() ? `heading ${view.title.trim()}` : view.line
  const run = useViewRunner((s) => s.run)
  const [out, setOut] = useState<ReactNode>(null)
  useEffect(() => {
    if (!run) return
    let alive = true
    run(line.trim() === 'dock' ? `dock show ${useTopLayout.getState().active}` : line)
      .then((r) => alive && setOut(r.out ?? null))
      .catch(() => alive && setOut(<span className="text-[var(--t-red)]">couldn’t show this card</span>))
    return () => {
      alive = false
    }
  }, [run, line])
  const body = cardWithOpts(line, opts) ?? (out ?? (run ? <Loading label="getting the card ready" /> : <span className="text-[var(--t-muted)]">Open the terminal once to see previews.</span>))
  // Headings and spaces have no card frame on the page, so none in the preview either.
  const heading = ['heading', 'space'].includes(line.trim().split(/\s+/)[0])
  // The card exactly as the page draws it: its frame and look, its title bar, and where the content sits.
  return (
    <div className="relative">
      <div inert className="t-raw overflow-hidden rounded-[calc(var(--t-radius)+4px)] border border-dashed border-[var(--t-border)] bg-[var(--t-bg)] p-3 font-[family-name:var(--t-font)] text-[length:var(--t-size)] leading-relaxed text-[var(--t-text)]">
        <InPreview.Provider value>
          {heading ? (
            body
          ) : (
            <section
              className={cn(
                CARD,
                'min-h-40',
                view.look === 'plain' && 'border-transparent bg-transparent',
                view.look === 'accent' && 'border-[color-mix(in_oklab,var(--t-cyan)_70%,transparent)] bg-[color-mix(in_oklab,var(--t-cyan)_6%,var(--t-pane))]',
              )}
            >
              {!view.noHeader && (
                <header className={HEAD}>
                  <h3 className={HEAD_TITLE}>{title}</h3>
                </header>
              )}
              <div className={cn(BODY, 'overflow-hidden')}>
                <Positioned line={view.line} align={view.align} valign={view.valign}>
                  {body}
                </Positioned>
              </div>
            </section>
          )}
        </InPreview.Provider>
      </div>
      {/* No height cap: the preview shows the whole card (user 2026-11-21); the column scrolls if it's taller than the screen. */}
    </div>
  )
}

// ---------------------------------------------------------------- adding a card

/**
 * Add a card: a grid of card types with drawings. Picking one creates the card straight away (in the grid,
 * a dock or a tabs card) and hands its id to `onCreated`, which opens the same editor as editing a card,
 * so setting up a new card and changing one later are the same thing. Cancel there removes it again.
 */
export function CardPicker({ tab, onCreated, side, into }: { tab: Tab; onCreated: (id: string) => void; side?: DockSide; into?: string }) {
  const st = useTabs()
  const docks = useTopLayout((s) => s.docks)
  const logs = useEvents((s) => s.logs)
  const [q, setQ] = useState('')
  // What a new card starts as, before you choose what it shows in its editor.
  const draftLine = (m: ModuleType) => (m.pick?.kind === 'dock' ? m.line([docks[0]?.id ?? '']) : m.pick?.kind === 'log' ? m.line([logs[0]?.id ?? '']) : m.pick ? m.cmd : m.line([]))
  const choose = (m: ModuleType) => {
    const line = draftLine(m)
    const id = into ? st.addToTabsCard(tab.id, into, line) : side ? st.addPane(tab.id, { line, side }) : st.addView(tab.id, line, m.size)
    if (id) onCreated(id)
  }
  const words = q.trim().toLowerCase()
  const shown = words ? MODULES.filter((m) => `${m.name} ${m.about}`.toLowerCase().includes(words)) : MODULES
  return (
    <div className="flex flex-col gap-5">
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cards: camera, chart, glance…" aria-label="Search card types" className={cn(ui.input, 'h-11 w-full max-w-md text-[15px]')} />
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
        {shown.map((m) => (
          <button key={m.id} type="button" onClick={() => choose(m)} className="group flex flex-col overflow-hidden rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border)] bg-[var(--t-surface)] text-left outline-none hover:border-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
            <span className="block h-24 border-b border-[var(--t-border)] bg-[var(--t-bg)] p-2">
              <CardArt id={m.id} />
            </span>
            <span className="flex flex-col gap-1 p-3">
              <span className="text-[14.5px] font-medium text-[var(--t-text)]">{m.name}</span>
              <span className="text-[13px] leading-snug text-[var(--t-muted)]">{m.about}</span>
            </span>
          </button>
        ))}
        {!shown.length && <p className="text-[14px] text-[var(--t-muted)]">No card matches “{q}”.</p>}
      </div>
    </div>
  )
}

/** A 3×3 grid for where a card's content sits: top / middle / bottom × left / centre / right. */
function PositionPicker({ align = 'start', valign = 'start', label, onPick }: { align?: Al; valign?: Al; label: string; onPick: (align: Al, valign: Al) => void }) {
  const V: Al[] = ['start', 'center', 'end']
  const word = (a: Al, v: Al) => `${v === 'start' ? 'top' : v === 'center' ? 'middle' : 'bottom'} ${a === 'start' ? 'left' : a === 'center' ? 'centre' : 'right'}`
  return (
    <span role="radiogroup" aria-label={`Position of ${label}'s content`} className="grid w-fit grid-cols-3 gap-1 rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border-strong)] p-1">
      {V.map((v) =>
        V.map((a) => {
          const on = align === a && valign === v
          return (
            <button key={v + a} type="button" role="radio" aria-checked={on} aria-label={word(a, v)} title={word(a, v)} onClick={() => onPick(a, v)} className={cn('grid h-8 w-11 place-items-center rounded-[var(--t-radius)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', on ? 'bg-[var(--t-sel)]' : 'hover:bg-[var(--t-hover)]')}>
              <span className={cn('size-2 rounded-full', on ? 'bg-[var(--t-cyan)]' : 'bg-[var(--t-border-strong)]')} />
            </button>
          )
        }),
      )}
    </span>
  )
}
type Al = 'start' | 'center' | 'end'

// ---------------------------------------------------------------- little drawings of each card

const C = { v: 'var(--t-violet)', c: 'var(--t-cyan)', a: 'var(--t-amber)', g: 'var(--t-green)', r: 'var(--t-red)', m: 'var(--t-muted)', b: 'var(--t-border-strong)' }

/** A small drawing of what a card looks like, in the theme's colours. */
export function CardArt({ id }: { id: string }) {
  const line = (y: number, w: number, c = C.b, x = 8) => <rect x={x} y={y} width={w} height={5} rx={2.5} fill={c} />
  const art: Record<string, ReactNode> = {
    camera: (
      <>
        <rect x={6} y={6} width={148} height={68} rx={5} fill={C.b} opacity={0.45} />
        <path d="M6 66 L46 36 L74 56 L104 30 L154 66 L154 74 L6 74 Z" fill={C.m} opacity={0.5} />
        <circle cx={18} cy={16} r={3} fill={C.r} />
        {line(13.5, 22, C.m, 25)}
      </>
    ),
    dock: (
      <>
        {[12, 32, 52].map((y, i) => (
          <g key={y}>
            {line(y + 2, 46, C.m)}
            <rect x={70} y={y} width={56} height={9} rx={2} fill={C.a} opacity={i === 1 ? 0.25 : 0.7} />
            <rect x={132} y={y} width={18} height={9} rx={4.5} fill={i === 1 ? C.b : C.c} />
          </g>
        ))}
      </>
    ),
    timeline: (
      <>
        {[14, 30, 46, 62].map((y, i) => (
          <g key={y}>
            {line(y, 30, C.m)}
            <rect x={46} y={y} width={[40, 70, 20, 90][i]} height={5} rx={1} fill={[C.a, C.c, C.v, C.g][i]} transform={`translate(${[10, 30, 70, 0][i]} 0)`} />
          </g>
        ))}
      </>
    ),
    glance: (
      <>
        {[18, 58, 98, 138].map((x, i) => (
          <g key={x}>
            <rect x={x - 12} y={14} width={24} height={4} rx={2} fill={C.m} />
            <text x={x} y={38} textAnchor="middle" fontSize={12} fontFamily="monospace" fontWeight={700} fill={[C.a, C.c, C.g, C.m][i]}>
              {['(*)', '[/]', '#', '[O]'][i]}
            </text>
            <rect x={x - 9} y={46} width={18} height={4} rx={2} fill={C.b} />
          </g>
        ))}
      </>
    ),
    chart: (
      <>
        <path d="M8 60 L30 48 L50 52 L70 30 L92 38 L112 20 L134 28 L152 14" fill="none" stroke={C.c} strokeWidth={2.5} strokeLinejoin="round" />
        <path d="M8 66 L30 62 L50 64 L70 54 L92 58 L112 50 L134 54 L152 46" fill="none" stroke={C.a} strokeWidth={2.5} strokeLinejoin="round" />
        <line x1={8} y1={72} x2={152} y2={72} stroke={C.b} />
      </>
    ),
    log: (
      <>
        <rect x={8} y={10} width={144} height={8} rx={2} fill={C.b} />
        <rect x={30} y={10} width={30} height={8} rx={2} fill={C.a} />
        <rect x={96} y={10} width={18} height={8} rx={2} fill={C.a} />
        {line(30, 110)}
        {line(44, 90)}
        {line(58, 120)}
      </>
    ),
    watch: (
      <>
        <text x={10} y={44} fontSize={30} fontFamily="ui-monospace, monospace" fill={C.c}>
          22.5°
        </text>
        <path d="M10 66 L30 60 L50 62 L70 54 L90 58 L110 50 L130 52 L150 46" fill="none" stroke={C.m} strokeWidth={2} />
      </>
    ),
    weather: (
      <>
        <circle cx={26} cy={26} r={11} fill={C.a} />
        <text x={46} y={34} fontSize={20} fontFamily="ui-monospace, monospace" fill={C.m}>
          17°
        </text>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            {line(54, 18, C.m, 8 + i * 30)}
            {line(64, 12, C.b, 8 + i * 30)}
          </g>
        ))}
      </>
    ),
    space: (
      <>
        <rect x={8} y={8} width={144} height={14} rx={3} fill={C.b} />
        <rect x={8} y={58} width={144} height={14} rx={3} fill={C.b} />
        <rect x={8} y={28} width={144} height={24} rx={3} fill="none" stroke={C.c} strokeDasharray="4 3" />
        <path d="M80 31 v18 M75 35 l5 -4 l5 4 M75 45 l5 4 l5 -4" fill="none" stroke={C.c} strokeWidth={1.5} />
      </>
    ),
    media: (
      <>
        <rect x={8} y={8} width={30} height={30} rx={4} fill={C.v} />
        {line(14, 70, C.m, 46)}
        {line(26, 44, C.b, 46)}
        <rect x={8} y={48} width={144} height={4} rx={2} fill={C.b} />
        <rect x={8} y={48} width={60} height={4} rx={2} fill={C.c} />
        <circle cx={80} cy={66} r={7} fill={C.c} />
        <circle cx={60} cy={66} r={3.5} fill={C.m} />
        <circle cx={100} cy={66} r={3.5} fill={C.m} />
      </>
    ),
    cal: (
      <>
        {[12, 30, 48, 66].map((y, i) => (
          <g key={y}>
            {line(y, 22, C.c)}
            {line(y, 18, C.m, 38)}
            {line(y, [70, 50, 84, 40][i], C.b, 64)}
          </g>
        ))}
      </>
    ),
    events: (
      <>
        {[10, 24, 38, 52, 66].map((y, i) => (
          <g key={y}>
            {line(y, 22, C.m)}
            {line(y, 40, [C.a, C.v, C.c, C.a, C.g][i], 36)}
            {line(y, [50, 30, 60, 40, 36][i], C.b, 82)}
          </g>
        ))}
      </>
    ),
    explorer: (
      <>
        {[
          [8, 0, C.a, 40],
          [20, 1, C.a, 52],
          [32, 2, C.m, 70],
          [44, 2, C.m, 58],
          [56, 1, C.a, 46],
          [68, 0, C.a, 36],
        ].map(([y, d, c, w]) => (
          <g key={y as number}>
            {(d as number) > 0 && <rect x={12} y={(y as number) - 3} width={1} height={12} fill={C.b} />}
            {(d as number) > 1 && <rect x={24} y={(y as number) - 3} width={1} height={12} fill={C.b} />}
            <rect x={10 + (d as number) * 12} y={y as number} width={7} height={5} rx={1} fill={c as string} />
            {line(y as number, w as number, C.b, 22 + (d as number) * 12)}
          </g>
        ))}
      </>
    ),
    feed: (
      <>
        {[14, 34, 54].map((y, i) => (
          <g key={y}>
            <circle cx={12} cy={y + 2.5} r={3.5} fill={[C.a, C.r, C.c][i]} />
            {line(y, [100, 80, 120][i], C.m, 22)}
          </g>
        ))}
      </>
    ),
    doctor: (
      <>
        {[12, 28, 44, 60].map((y, i) => (
          <g key={y}>
            <text x={8} y={y + 6} fontSize={9} fill={[C.g, C.g, C.a, C.g][i]}>
              {['✓', '✓', '!', '✓'][i]}
            </text>
            {line(y + 1, [90, 70, 110, 60][i], C.m, 22)}
          </g>
        ))}
      </>
    ),
    problems: (
      <>
        {[18, 40].map((y, i) => (
          <g key={y}>
            <text x={8} y={y + 6} fontSize={10} fill={[C.a, C.r][i]}>
              {['!', '✗'][i]}
            </text>
            {line(y + 1, [110, 80][i], C.m, 22)}
          </g>
        ))}
      </>
    ),
    heading: (
      <>
        <rect x={8} y={22} width={70} height={10} rx={3} fill={C.m} />
        <line x1={8} y1={42} x2={152} y2={42} stroke={C.b} strokeWidth={2} />
        {line(54, 40, C.b)}
        {line(54, 40, C.b, 60)}
        {line(54, 40, C.b, 112)}
      </>
    ),
    power: (
      <>
        {[10, 26, 42, 58].map((y, i) => (
          <g key={y}>
            {line(y, 34, C.m)}
            <rect x={48} y={y} width={[96, 60, 34, 14][i]} height={6} rx={1} fill={[C.r, C.a, C.a, C.g][i]} />
          </g>
        ))}
      </>
    ),
  }
  return (
    <svg viewBox="0 0 160 80" className="size-full" preserveAspectRatio="xMidYMid meet" aria-hidden>
      {art[id] ?? line(36, 100, C.m, 30)}
    </svg>
  )
}
