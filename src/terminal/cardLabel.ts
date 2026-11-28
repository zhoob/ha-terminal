// What a card on a view is, in plain words, and the entities it shows. A card is stored as the
// look-only command it runs ("cal calendar.family calendar.work"), so these read and rewrite that line.
import { useHa } from '@/ha/store'
import { logById, useEvents } from './eventsStore'
import { MODULES, type ModuleType } from './tabs'
import { useTopLayout } from './topLayout'

const isEntity = (w: string) => /^[a-z_]+\.[a-z0-9_]+$/.test(w)

/** The card type a line belongs to: by its command for cards that pick something, else by the exact line. */
export function moduleFor(line: string): ModuleType | undefined {
  const cmd = line.trim().split(/\s+/)[0]
  return MODULES.find((m) => (m.pick ? m.cmd === cmd : m.line([]) === line.trim())) ?? MODULES.find((m) => m.cmd === cmd)
}

/** The entity IDs in a card's line, and the other words (hours, "hd", group names…). */
export function parseLine(line: string) {
  const [cmd = '', ...args] = line.trim().split(/\s+/)
  return { cmd, ids: args.filter(isEntity), rest: args.filter((a) => !isEntity(a)) }
}

/** The same card with a different set of entities (other words kept). */
export function withEntities(line: string, ids: string[]) {
  const { cmd, rest } = parseLine(line)
  return [cmd, ...ids, ...rest].join(' ').trim()
}

/** A card's title in plain words: "Camera · Driveway", "Calendar · Family, Work +1 more", "Health check". */
export function cardLabel(line: string) {
  const [cmd, ...args] = line.trim().split(/\s+/)
  const ent = args.find(isEntity)
  const name = ent ? String(useHa.getState().entities[ent]?.attributes.friendly_name ?? ent) : ''
  if (cmd === 'dock' && !args[0]) return 'Entities card'
  if (cmd === 'tabs') return 'Tabs'
  if (cmd === 'dock' && args[0] === 'show') return `Entities card · ${useTopLayout.getState().docks.find((d) => d.id === args[1])?.name ?? args[1] ?? ''}`
  if (cmd === 'cam') return ent ? `Camera · ${name}` : 'Camera'
  if (cmd === 'log' && args[0]) return `History log · ${ent ? name : args[0]}`
  if (cmd === 'watch' && args[0]) return `Live value · ${ent ? name : args[0]}`
  // Several entities: the first couple of names, then "+N more".
  const ents = args.filter(isEntity)
  const names = ents.map((a) => String(useHa.getState().entities[a]?.attributes.friendly_name ?? a))
  const list = names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2} more` : names.join(', ')
  const titled = (title: string) => (list ? `${title} · ${list}` : title)
  if (cmd === 'history') return titled(ents.length ? 'Day timeline' : args.length ? `Day timeline · ${args.filter((a) => !/^-?\d+$|^today$|^yesterday$/.test(a)).join(', ')}` : 'Day timeline')
  if (cmd === 'chart') return titled('Chart')
  if (cmd === 'glance') return titled('Glance')
  if (cmd === 'cal') return titled('Calendar')
  if (cmd === 'weather') return titled('Weather')
  if (cmd === 'heading') return args.join(' ') || 'Divider'
  if (cmd === 'space') return 'Space'
  if (cmd === 'player') return ents.length ? names[0] : 'Media player'
  if (cmd === 'events') return `Events log · ${logById(useEvents.getState().logs, args.join(' ')).name}`
  const m = MODULES.find((x) => !x.pick && x.line([]) === line)
  return m?.name ?? ({ net: 'Internet speed', temp: 'Temperature', status: 'House status' } as Record<string, string>)[line] ?? line
}
