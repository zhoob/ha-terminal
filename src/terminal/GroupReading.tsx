// Readings in an entities card section's heading ("living ········ 22.5°C · 48%"), like a Mushroom or
// Bubble card header (user 2026-11-17). A section can have several readings, each with an optional ASCII
// icon and wording (text before, a name, text after; spaces added for you). The heading chooses where they
// sit (left, centre, right), the divider between its name and them (none, line, dots) and the separator
// between several. Shown in the card; edited in its card window (section page) or on the page.
import Fuse from 'fuse.js'
import { ArrowDown, ArrowUp, ChevronDown, Plus, X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { AsciiIconPicker } from './AsciiIconPicker'
import { asciiIcon } from './glanceIcons'
import { ui } from './settingsUi'
import { T } from './theme'
import { entityKind, formatValue, readingsOf, searchEntities, useTopLayout, type GroupReading, type TopGroup } from './topLayout'

/** The text shown: before, name, value, after, one space between each. */
function readingText(r: GroupReading, value: string) {
  // Each part gets one space between it and the next, so "Temp" + 21.6°C + "inside" reads "Temp 21.6°C inside".
  return [r.prefix, r.name, value, r.suffix].map((x) => (x ?? '').trim()).filter(Boolean).join(' ')
}

function One({ r }: { r: GroupReading }) {
  const e = useHa((s) => s.entities[r.entity])
  const v = formatValue(e)
  const icon = r.icon === 'auto' ? asciiIcon(r.entity, e) : r.icon
  return (
    <span className={cn('whitespace-nowrap', v.tone)} title={`${String(e?.attributes.friendly_name ?? r.entity)} · ${r.entity}`}>
      {icon && <span className="mr-1 font-semibold">{icon}</span>}
      {readingText(r, v.text)}
    </span>
  )
}

/** A section's readings, one after another with its separator. */
export function HeadingReadings({ group }: { group: TopGroup }) {
  const rs = readingsOf(group)
  if (!rs.length) return null
  const sep = group.readingSep ?? '·'
  return (
    <span className="flex min-w-0 items-baseline gap-1.5 overflow-hidden whitespace-nowrap text-[length:calc(var(--t-size)*0.92)]">
      {rs.map((r, i) => (
        <span key={`${r.entity}-${i}`} className="flex items-baseline gap-1.5">
          {i > 0 && sep.trim() && <span className={T.dim}>{sep}</span>}
          <One r={r} />
        </span>
      ))}
    </span>
  )
}

/** The whole heading: the section's name and its readings, placed and divided the section's way. */
export function GroupHeading({ group, title, tools }: { group: TopGroup; title?: ReactNode; tools?: ReactNode }) {
  const at = group.readingAt ?? 'right'
  const has = readingsOf(group).length > 0
  const line = (grow: boolean) =>
    group.divider === 'line' ? <span aria-hidden className={cn('h-px self-center bg-[var(--t-border-strong)]', grow ? 'min-w-4 flex-1' : 'w-5 shrink-0')} /> : group.divider === 'dots' ? <span aria-hidden className={cn('self-center border-b-2 border-dotted border-[var(--t-dim)]', grow ? 'min-w-4 flex-1' : 'w-5 shrink-0')} /> : grow ? <span aria-hidden className="flex-1" /> : null
  // The name keeps its room (up to most of the row); readings give way first.
  const name = title ?? <span className={cn(T.violet, 'max-w-[70%] shrink-0 truncate')}>{group.title}</span>
  return (
    <div className="flex min-w-0 items-baseline gap-2">
      {name}
      {!has ? line(true) : at === 'left' ? (
        <>
          {line(false)}
          <HeadingReadings group={group} />
          <span className="flex-1" />
        </>
      ) : at === 'center' ? (
        <>
          {line(true)}
          <HeadingReadings group={group} />
          {line(true)}
        </>
      ) : (
        <>
          {line(true)}
          <HeadingReadings group={group} />
        </>
      )}
      {tools}
    </div>
  )
}

/** Things worth showing in a heading: sensors, binary sensors, weather, climate, and on/off devices. */
const FITS = ['sensor', 'binary_sensor', 'weather', 'climate', 'input_number', 'counter', 'light', 'switch', 'fan', 'input_boolean', 'media_player', 'person', 'device_tracker', 'cover', 'lock']

const seg = ui.seg
const segBox = ui.segGroup

/** Pick an entity for a reading: search sensors and anything with a value. */
export function ReadingSearch({ onPick, onCancel }: { onPick: (id: string) => void; onCancel: () => void }) {
  const entities = useHa((s) => s.entities)
  const [q, setQ] = useState('')
  const pool = useMemo(() => Object.values(entities).filter((e) => FITS.includes(e.entity_id.split('.')[0])), [entities])
  const fuse = useMemo(() => new Fuse(pool, { keys: ['entity_id', 'attributes.friendly_name'], threshold: 0.3, ignoreLocation: true }), [pool])
  const found = q.trim() ? searchEntities(pool, q.trim(), (x) => fuse.search(x).map((r) => r.item)).slice(0, 8) : []
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--t-cyan)] bg-[var(--t-surface)] p-3">
      <div className="flex items-center gap-2">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: temperature, humidity, door, power…" spellCheck={false} className={cn(ui.input, 'h-10 min-w-0 flex-1')} aria-label="Find a reading" />
        <button type="button" className={ui.icon} onClick={onCancel} aria-label="Cancel">
          <X className="size-4" />
        </button>
      </div>
      {found.map((e) => {
        const v = formatValue(e)
        return (
          <button key={e.entity_id} type="button" onClick={() => onPick(e.entity_id)} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-hover)]">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] text-[var(--t-text)]">{String(e.attributes.friendly_name ?? e.entity_id)}</span>
              <span className="block truncate text-[12.5px] text-[var(--t-muted)]">
                {entityKind(e).label} · <span className="font-[family-name:var(--t-font)]">{e.entity_id}</span>
              </span>
            </span>
            <span className={cn('t-raw shrink-0 font-[family-name:var(--t-font)] text-[13px]', v.tone)}>{v.text}</span>
          </button>
        )
      })}
      {!q.trim() && <span className="px-1 text-[13px] text-[var(--t-muted)]">Type to find a sensor, or anything with a value.</span>}
      {q.trim() && !found.length && <span className="px-1 text-[13px] text-[var(--t-muted)]">Nothing matches.</span>}
    </div>
  )
}

/** A section's readings and how its heading shows them. `dock` = which entities card (default: the one in the switcher). */
export function GroupReadingEditor({ group, dock }: { group: TopGroup; dock?: string }) {
  const editDock = useTopLayout((s) => s.editDock)
  const entities = useHa((s) => s.entities)
  const [adding, setAdding] = useState(false)
  const [changing, setChanging] = useState<number | null>(null)
  const rs = readingsOf(group)
  const patch = (p: Partial<TopGroup>) => editDock(dock ?? useTopLayout.getState().active, (gs) => gs.map((g) => (g.id === group.id ? { ...g, ...p } : g)))
  // Every change saves the list as `readings` (older single-reading saves move over on the first edit).
  const setReadings = (next: GroupReading[]) => patch({ readings: next.length ? next : undefined, reading: undefined })
  const update = (i: number, p: Partial<GroupReading>) => setReadings(rs.map((r, j) => (j === i ? { ...r, ...p } : r)))
  const move = (i: number, d: -1 | 1) => {
    const next = [...rs]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    setReadings(next)
  }

  return (
    <div className="flex flex-col gap-3">
      {/* The heading as the card will show it, with "+ reading" where readings appear (user 2026-11-21: adding a
          reading used to be a separate button under it, which didn't read as part of the heading). */}
      <div className="flex items-center gap-3">
        <div className="t-raw flex min-w-0 flex-1 items-center gap-3 rounded-lg border border-[var(--t-border)] bg-[var(--t-pane)] py-1.5 pr-1.5 pl-3 font-[family-name:var(--t-font)] text-[13px]">
          <div className="min-w-0 flex-1">
            <GroupHeading group={group} />
          </div>
          {!adding && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              title="show a sensor or device's value in this heading"
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-dashed border-[var(--t-border-strong)] px-2 font-sans text-[12.5px] text-[var(--t-cyan)] outline-none hover:border-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]"
            >
              <Plus className="size-3.5" /> reading
            </button>
          )}
        </div>
      </div>
      {adding && (
        <ReadingSearch
          onPick={(id) => {
            setReadings([...rs, { entity: id }])
            setAdding(false)
          }}
          onCancel={() => setAdding(false)}
        />
      )}

      {/* The heading's options on one small line. */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
        <span className="flex items-center gap-2">
          <span className="text-[var(--t-muted)]">Divider</span>
          <span role="radiogroup" aria-label="Divider after the section's name" className={segBox}>
            {(['none', 'line', 'dots'] as const).map((d) => (
              <button key={d} type="button" role="radio" aria-checked={(group.divider ?? 'none') === d} onClick={() => patch({ divider: d === 'none' ? undefined : d })} className={cn(seg((group.divider ?? 'none') === d), 'h-7 px-2.5')}>
                {d === 'none' ? 'none' : d === 'line' ? '──' : '····'}
              </button>
            ))}
          </span>
        </span>
        {rs.length > 0 && (
          <span className="flex items-center gap-2">
            <span className="text-[var(--t-muted)]">Readings sit</span>
            <span role="radiogroup" aria-label="Where the readings sit" className={segBox}>
              {(['left', 'center', 'right'] as const).map((a) => (
                <button key={a} type="button" role="radio" aria-checked={(group.readingAt ?? 'right') === a} onClick={() => patch({ readingAt: a === 'right' ? undefined : a })} className={cn(seg((group.readingAt ?? 'right') === a), 'h-7 px-2.5')}>
                  {a === 'left' ? 'left' : a === 'center' ? 'centre' : 'right'}
                </button>
              ))}
            </span>
          </span>
        )}
        {rs.length > 1 && (
          <span className="flex items-center gap-2">
            <span className="text-[var(--t-muted)]">Between</span>
            <span role="radiogroup" aria-label="Separator between readings" className={segBox}>
              {['·', '|', '/', ' '].map((x) => (
                <button key={x} type="button" role="radio" aria-checked={(group.readingSep ?? '·') === x} onClick={() => patch({ readingSep: x === '·' ? undefined : x })} className={cn(seg((group.readingSep ?? '·') === x), 'h-7 min-w-8 px-2 font-[family-name:var(--t-font)]')}>
                  {x === ' ' ? 'space' : x}
                </button>
              ))}
            </span>
          </span>
        )}
      </div>

      {rs.map((r, i) => {
        const e = entities[r.entity]
        const v = formatValue(e)
        return (
          <div key={`${r.entity}-${i}`} className="flex flex-col gap-3 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface)] p-3">
            {/* Which entity this reading shows, as one clear block: click it to change (like HA's entity picker). */}
            <div className="flex items-start gap-1">
              <button
                type="button"
                onClick={() => setChanging(changing === i ? null : i)}
                aria-expanded={changing === i}
                title="change which entity this reading shows"
                className={cn('flex min-w-0 flex-1 items-center gap-3 rounded-lg border px-2.5 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', changing === i ? 'border-[var(--t-cyan)] bg-[var(--t-sel)]' : 'border-[var(--t-border)] bg-[var(--t-raised)] hover:border-[var(--t-border-strong)] hover:bg-[var(--t-hover)]')}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--t-pane)] font-[family-name:var(--t-font)] text-[15px] font-semibold text-[var(--t-text)]">{r.icon === 'auto' ? asciiIcon(r.entity, e) : (r.icon ?? asciiIcon(r.entity, e))}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-[var(--t-text)]">{String(e?.attributes.friendly_name ?? r.entity)}</span>
                  <span className="block truncate text-[12.5px] text-[var(--t-muted)]">
                    <span className={cn('t-raw font-[family-name:var(--t-font)] font-semibold', v.tone)}>{v.text}</span> · {e ? entityKind(e).label : 'not found'} · <span className="font-[family-name:var(--t-font)]">{r.entity}</span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-[13px] text-[var(--t-muted)]">
                  {changing === i ? 'Keep' : 'Change'} <ChevronDown className={cn('size-4 transition-transform', changing === i && 'rotate-180')} />
                </span>
              </button>
              <span className="flex shrink-0 flex-col">
                <span className="flex">
                  {rs.length > 1 && (
                    <>
                      <button type="button" className={ui.icon} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move this reading earlier" title="earlier">
                        <ArrowUp className="size-4" />
                      </button>
                      <button type="button" className={ui.icon} disabled={i === rs.length - 1} onClick={() => move(i, 1)} aria-label="Move this reading later" title="later">
                        <ArrowDown className="size-4" />
                      </button>
                    </>
                  )}
                  <button type="button" className={cn(ui.icon, 'hover:text-[var(--t-red)]')} onClick={() => setReadings(rs.filter((_, j) => j !== i))} aria-label="Remove this reading" title="remove this reading">
                    <X className="size-4" />
                  </button>
                </span>
              </span>
            </div>
            {changing === i && (
              <ReadingSearch
                onPick={(id) => {
                  update(i, { entity: id })
                  setChanging(null)
                }}
                onCancel={() => setChanging(null)}
              />
            )}
            <div className="grid gap-3 @lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <AsciiIconPicker optional value={r.icon} auto={asciiIcon(r.entity, e)} label="Icon for this reading" onChange={(icon) => update(i, { icon })} />
              <label className="flex flex-col gap-1.5">
                <span className={ui.label}>Name</span>
                <input value={r.name ?? ''} onChange={(ev) => update(i, { name: ev.target.value || undefined })} placeholder="e.g. temp" className={cn(ui.input, 'h-10 w-full')} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={ui.label}>Text before</span>
                <input value={r.prefix ?? ''} onChange={(ev) => update(i, { prefix: ev.target.value || undefined })} placeholder="e.g. inside" className={cn(ui.input, 'h-10 w-full')} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={ui.label}>Text after</span>
                <input value={r.suffix ?? ''} onChange={(ev) => update(i, { suffix: ev.target.value || undefined })} placeholder="e.g. now" className={cn(ui.input, 'h-10 w-full')} />
              </label>
            </div>
          </div>
        )
      })}

    </div>
  )
}
