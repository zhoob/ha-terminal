// Glance card (user 2026-11-17, like Home Assistant's glance card): a row of entities, each with a name,
// an ASCII icon and its state. Options (columns, show name / icon / state, state colours, each entity's
// own row: name, icon, colour, state, last changed) live on the card (TabView.opts.glance) and are set in its card window. Look-only:
// nothing here acts on a device.
import { useEntitiesById } from '@/ha/store'
import { cn } from '@/lib/utils'
import { lightColour } from '@/lib/lightColour'
import { parseLine } from './cardLabel'
import { T, lamp } from './theme'
import { tap } from './tapAction'
import { formatValue } from './topLayout'
import { asciiIcon, isOn as on, rowOf, type GlanceOpts, type RowColour } from './glanceIcons'

/** A fixed colour for a row (anything but "by state" or plain). */
const FIXED: Partial<Record<RowColour, string>> = { cyan: T.cyan, violet: T.violet, green: T.green, amber: T.amber, red: T.red, pink: T.pink }
/** "3m ago", "2h ago", "4d ago". */
const ago = (iso?: string) => {
  if (!iso) return ''
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)}m ago` : s < 86400 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86400)}d ago`
}

const rgb = ([r, g, b]: [number, number, number]) => `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`

export function Glance({ line, opts = {} }: { line: string; opts?: GlanceOpts }) {
  const { ids } = parseLine(line)
  const entities = useEntitiesById(ids)
  const showName = opts.showName !== false
  const showIcon = opts.showIcon !== false
  const showState = opts.showState !== false
  const coloured = opts.colour !== 'plain'
  if (!ids.length) return <div className={T.dim}>no entities yet: add some in the card's settings</div>
  return (
    <div className="grid gap-x-2 gap-y-4 py-1" style={{ gridTemplateColumns: opts.columns ? `repeat(${opts.columns}, minmax(0, 1fr))` : 'repeat(auto-fit, minmax(5.5rem, 1fr))' }}>
      {ids.map((id) => {
        const e = entities[id]
        const v = formatValue(e)
        const row = rowOf(opts, id)
        const name = row.name || String(e?.attributes.friendly_name ?? id)
        const icon = row.icon || asciiIcon(id, e)
        const light = id.startsWith('light.') && on(e)
        // A row's own colour wins; otherwise the card's choice (by state, or plain).
        const fixed = row.colour && FIXED[row.colour]
        const tapKind = row.tap ?? 'info'
        const plain = row.colour === 'plain' || (!row.colour && !coloured)
        return (
          <div
            key={id}
            // Tap: more info (default), toggle, a command, or nothing (set per entity in the card's options).
            role={tapKind !== 'none' ? 'button' : undefined}
            tabIndex={tapKind !== 'none' ? 0 : undefined}
            onClick={tapKind !== 'none' ? () => tap(id, row) : undefined}
            onKeyDown={tapKind !== 'none' ? (ev) => (ev.key === 'Enter' || ev.key === ' ') && (ev.preventDefault(), tap(id, row)) : undefined}
            className={cn('flex min-w-0 flex-col items-center gap-1.5 rounded-lg py-1 text-center outline-none', tapKind !== 'none' && 'cursor-pointer hover:bg-[var(--t-hover)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]')}
            title={tapKind === 'none' ? id : `${id} · tap: ${tapKind === 'info' ? 'more info' : tapKind === 'toggle' ? 'toggle' : row.command}`}
          >
            {showName && <span className={cn(T.muted, 'w-full truncate')}>{name}</span>}
            {showIcon && (
              <span className={cn('text-[1.5em] leading-none font-semibold whitespace-pre', fixed ? fixed : plain ? T.text : light ? '' : on(e) ? T.amber : v.tone)} style={!fixed && !plain && light ? { color: lamp(rgb(lightColour(e))) } : undefined}>
                {icon}
              </span>
            )}
            {showState && row.state !== false && <span className={cn('w-full truncate', fixed ? fixed : plain ? T.text : v.tone)}>{v.text}</span>}
            {row.changed && <span className={cn(T.dim, 'w-full truncate text-[0.85em]')}>{ago(e?.last_changed)}</span>}
          </div>
        )
      })}
    </div>
  )
}
