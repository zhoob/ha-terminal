// The camera card's own options in the card window (user 2026-11-17), in the same style as Glance's:
// show the caption, show the live badge, what tapping the picture does, and the HUD style (brackets, label,
// clock and entity readouts over the picture, like the Telemetry stage). A readout's pencil opens the same
// entity row editor as Glance (name, icon, colour, tap) on its own page.
import { Switch } from './Switch'
import { ArrowDown, ArrowUp, Pencil, Plus, X } from 'lucide-react'
import { ADD_BTN, CardList, CardSection, ROW, ROW_ID, ROW_NAME, StateChip } from './CardSection'
import { Gauge, Video } from 'lucide-react'
import { cardOpts } from './cardOpts'
import { useState } from 'react'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { CAM_TAPS, type CameraOpts } from './camOpts'
import { EntityRowEditor } from './EntityRowEditor'
import type { RowOpts } from './glanceIcons'
import { ReadingSearch } from './GroupReading'
import { LiveInput } from './LiveInput'
import { ui } from './settingsUi'
import type { Tab, TabView } from './tabs'

const label = ui.label

export function CameraSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const entities = useHa((s) => s.entities)
  const [editing, setEditing] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const c: CameraOpts = view.opts?.camera ?? {}
  // Read and save through cardOpts (always what's saved right now, so quick edits never overwrite each other).
  const { card: latest, set } = cardOpts(tab, view, 'camera')
  const latestCam = (): CameraOpts => latest()?.opts?.camera ?? {}
  const readouts = c.readouts ?? []
  const setRow = (id: string, patch: Partial<RowOpts>) => {
    const cur = latestCam()
    const row: RowOpts = { ...(cur.rows?.[id] ?? {}), ...patch }
    for (const k of Object.keys(row) as (keyof RowOpts)[]) if (row[k] === undefined) delete row[k]
    set({ rows: { ...(cur.rows ?? {}), [id]: row } })
  }
  const move = (i: number, dir: -1 | 1) => {
    const next = [...(latestCam().readouts ?? [])]
    ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
    set({ readouts: next })
  }
  const remove = (id: string) => {
    const cur = latestCam()
    const rows = { ...(cur.rows ?? {}) }
    delete rows[id]
    set({ readouts: (cur.readouts ?? []).filter((x) => x !== id), rows })
  }
  // Swapping a readout's entity keeps its settings.
  const swap = (from: string, to: string) => {
    const cur = latestCam()
    if ((cur.readouts ?? []).includes(to)) return
    const rows = { ...(cur.rows ?? {}) }
    rows[to] = rows[from] ?? {}
    delete rows[from]
    set({ readouts: (cur.readouts ?? []).map((x) => (x === from ? to : x)), rows })
    setEditing(to)
  }

  if (editing && readouts.includes(editing)) {
    return <EntityRowEditor entity={editing} row={c.rows?.[editing] ?? {}} onRow={(p) => setRow(editing, p)} onEntity={(to) => swap(editing, to)} onBack={() => setEditing(null)} />
  }

  const sw = (on: boolean, text: string, hint: string, flip: () => void) => <Switch on={on} label={text} hint={hint} onFlip={flip} />
  const tap = c.tap ?? 'enlarge'
  const camId = view.line.match(/camera\.\w+/)?.[0]
  const camName = camId ? String(entities[camId]?.attributes.friendly_name ?? camId) : 'Cam 01 · Driveway'
  return (
    <CardSection icon={Video} title="Camera options" help="The HUD, the caption and badge, and what a tap does.">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          {sw(!!c.hud, 'HUD style', 'Corner brackets, a label, LIVE and the time, and your sensors over the picture.', () => set({ hud: c.hud ? undefined : true }))}
          {!c.hud && sw(c.caption !== false, 'Show the caption', 'The line above the picture: which stream, and its shape.', () => set({ caption: c.caption === false ? undefined : false }))}
          {!c.hud && sw(c.badge !== false, 'Show the live badge', 'LIVE, Still or Connecting, in the corner of the picture.', () => set({ badge: c.badge === false ? undefined : false }))}
        </div>
        {c.hud && (
          <div className="flex flex-col gap-4 border-t border-[var(--t-border)] pt-4">
            <label className="flex flex-col gap-1.5">
              <span className={label}>Label</span>
              <LiveInput value={c.hudLabel ?? ''} onValue={(v) => set({ hudLabel: v.trim() ? v : undefined })} placeholder={camName} spellCheck={false} className={cn(ui.input, 'h-10 w-full')} />
              <span className={ui.hint}>Top left of the picture. Leave it empty for the camera's name.</span>
            </label>
            <div className="flex flex-col gap-2">
              {sw(c.clock !== false, 'LIVE and the time', 'Top right, with a pulsing dot while the stream plays.', () => set({ clock: c.clock === false ? undefined : false }))}
              {sw(c.crosshair !== false, 'Crosshair', 'A small + in the middle of the picture.', () => set({ crosshair: c.crosshair === false ? undefined : false }))}
              {sw(c.resolution !== false, 'Resolution', 'Bottom right, e.g. 3840×2160 · WebRTC.', () => set({ resolution: c.resolution === false ? undefined : false }))}
            </div>
            <CardList icon={Gauge} title="Sensors on the picture" count={readouts.length}>
              <span className="px-1 pb-0.5 text-[13px] text-[var(--t-muted)]">Shown along the bottom, like PERSON 0 · DOOR CLOSED. The pencil sets the name, icon, colour and tap.</span>
              {readouts.map((id, i) => {
                const e = entities[id]
                const row = c.rows?.[id] ?? {}
                const ha = String(e?.attributes.friendly_name ?? id)
                return (
                  <div key={id} className={ROW}>
                    <button type="button" onClick={() => setEditing(id)} className="min-w-0 flex-1 rounded-lg px-1 py-0.5 text-left outline-none hover:text-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
                      <span className={ROW_NAME}>
                        {row.icon && row.icon !== 'auto' && <span className="mr-2 font-[family-name:var(--t-font)]">{row.icon}</span>}
                        {row.name ?? ha}
                      </span>
                      <span className={ROW_ID}>{id}</span>
                    </button>
                    <StateChip e={e} />
                    <span className="flex shrink-0 items-center">
                      <button type="button" className={ui.icon} onClick={() => setEditing(id)} aria-label={`Edit ${ha}`} title="edit: name, icon, colour, tap">
                        <Pencil className="size-4" />
                      </button>
                      <button type="button" className={ui.icon} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${ha} earlier`}>
                        <ArrowUp className="size-4" />
                      </button>
                      <button type="button" className={ui.icon} disabled={i === readouts.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${ha} later`}>
                        <ArrowDown className="size-4" />
                      </button>
                      <button type="button" className={cn(ui.icon, 'hover:text-[var(--t-red)]')} onClick={() => remove(id)} aria-label={`Remove ${ha}`}>
                        <X className="size-4" />
                      </button>
                    </span>
                  </div>
                )
              })}
              {adding ? (
                <ReadingSearch
                  onPick={(id) => {
                    const cur = latestCam().readouts ?? []
                    if (!cur.includes(id)) set({ readouts: [...cur, id] })
                    setAdding(false)
                  }}
                  onCancel={() => setAdding(false)}
                />
              ) : (
                <button type="button" onClick={() => setAdding(true)} className={ADD_BTN}>
                  <Plus className="size-4" /> Add a sensor
                </button>
              )}
            </CardList>
          </div>
        )}
        <div className="flex flex-col gap-1.5 border-t border-[var(--t-border)] pt-4">
          <span className={label}>Tap behaviour</span>
          <select value={tap} onChange={(e) => set({ tap: e.target.value === 'enlarge' ? undefined : (e.target.value as CameraOpts['tap']) })} className={cn(ui.select, 'h-10 w-full')}>
            {CAM_TAPS.map((t) => (
              <option key={t.v} value={t.v}>
                {t.label}
              </option>
            ))}
          </select>
          <span className={ui.hint}>{CAM_TAPS.find((t) => t.v === tap)?.about}</span>
          {tap === 'command' && <LiveInput value={c.command ?? ''} onValue={(v) => set({ command: v.trim() || undefined })} placeholder="e.g. scene relax · on driveway-light" spellCheck={false} aria-label="Command to run when tapped" className={cn(ui.input, 'h-10 w-full font-[family-name:var(--t-font)]')} />}
        </div>
      </div>
    </CardSection>
  )
}
