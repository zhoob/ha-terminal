// The entity row editor (like Home Assistant's): one entity's settings inside a card's options, on its own
// page with a back arrow. Entity (swap it for another), Name, Icon (ASCII, automatic or your own), Colour,
// Show state and Show last changed. Generic: any card with a list of entities can use it with RowOpts.
import { LiveInput } from './LiveInput'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { AsciiIconPicker } from './AsciiIconPicker'
import { EntityBlock } from './EntityBlock'
import { ROW_COLOURS, TAP_KINDS, asciiIcon, type RowOpts } from './glanceIcons'
import { toggleLine } from './tapAction'
import { Switch } from './Switch'
import { SubPage } from './SubPage'
import { ui } from './settingsUi'

const label = ui.label

/** series: a chart line (just entity, name and colour; colour "Automatic" takes the next chart colour). */
export function EntityRowEditor({ entity, row, onRow, onEntity, onBack, series }: { entity: string; row: RowOpts; onRow: (patch: Partial<RowOpts>) => void; onEntity: (id: string) => void; onBack: () => void; series?: boolean }) {
  const entities = useHa((s) => s.entities)
  const e = entities[entity]
  const ha = String(e?.attributes.friendly_name ?? entity)
  const sw = (on: boolean, text: string, flip: () => void) => <Switch on={on} label={text} onFlip={flip} />
  return (
    <SubPage title={series ? "Chart line" : "Entity row editor"} onBack={onBack}>

      <EntityBlock entity={entity} icon={series ? undefined : row.icon} onEntity={onEntity} />

      <label className="flex flex-col gap-1.5">
        <span className={label}>Name</span>
        <LiveInput value={row.name ?? ''} onValue={(v) => onRow({ name: v.trim() || undefined })} placeholder={ha} className={cn(ui.input, 'h-10 w-full')} />
        <span className={ui.hint}>Leave it empty to use Home Assistant’s name.</span>
      </label>

      <div className="grid gap-4 @md:grid-cols-2">
        {!series && <AsciiIconPicker value={row.icon} auto={asciiIcon(entity, e)} label={`Icon for ${ha}`} onChange={(icon) => onRow({ icon })} />}
        <label className="flex flex-col gap-1.5">
          <span className={label}>Colour</span>
          <select value={row.colour ?? 'state'} onChange={(ev) => onRow({ colour: ev.target.value === 'state' ? undefined : (ev.target.value as RowOpts['colour']) })} className={cn(ui.select, 'h-10 w-full')}>
            {ROW_COLOURS.filter((c) => !series || c.v !== 'plain').map((c) => (
              <option key={c.v} value={c.v}>
                {series && c.v === 'state' ? 'Automatic' : c.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!series && (
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {sw(row.state !== false, 'Show state', () => onRow({ state: row.state === false ? undefined : false }))}
        {sw(!!row.changed, 'Show last changed', () => onRow({ changed: !row.changed || undefined }))}
      </div>
      )}

      {!series && (
      <div className="flex flex-col gap-1.5 border-t border-[var(--t-border)] pt-5">
        <span className={label}>Tap behaviour</span>
        <select value={row.tap ?? 'info'} onChange={(ev) => onRow({ tap: ev.target.value === 'info' ? undefined : (ev.target.value as RowOpts['tap']) })} className={cn(ui.select, 'h-10 w-full')}>
          {TAP_KINDS.map((t) => (
            <option key={t.v} value={t.v}>
              {t.label}
            </option>
          ))}
        </select>
        <span className={ui.hint}>{TAP_KINDS.find((t) => t.v === (row.tap ?? 'info'))?.about}</span>
        {row.tap === 'toggle' && <span className={ui.hint}>Runs <code className="font-[family-name:var(--t-font)] text-[var(--t-text)]">{toggleLine(entity)}</code>.</span>}
        {row.tap === 'command' && (
          <input
            key={row.command ?? ''}
            defaultValue={row.command ?? ''}
            placeholder={`e.g. ${toggleLine(entity)} · scene relax · dim ceiling 40`}
            spellCheck={false}
            onBlur={(ev) => onRow({ command: ev.target.value.trim() || undefined })}
            onKeyDown={(ev) => ev.key === 'Enter' && (ev.target as HTMLInputElement).blur()}
            aria-label="Command to run when tapped"
            className={cn(ui.input, 'h-10 w-full font-[family-name:var(--t-font)]')}
          />
        )}
      </div>
      )}
    </SubPage>
  )
}
