// Ready-made views for the + menu, built from what this Home Assistant actually has (any cameras, any
// temperature sensors…), so they work for anyone. Each returns the cards to start the view with.
import type { HassEntities, HassEntity } from 'home-assistant-js-websocket'
import type { ViewSize } from './tabs'

type Card = { line: string; size: ViewSize }
const live = (e: HassEntity) => e.state !== 'unavailable' && e.state !== 'unknown'
const name = (e: HassEntity) => String(e.attributes.friendly_name ?? e.entity_id).toLowerCase()
const of = (entities: HassEntities, test: (e: HassEntity) => boolean, max: number) => Object.values(entities).filter((e) => live(e) && test(e)).slice(0, max)

export type ViewTemplate = { id: string; name: string; about: string; cards: (entities: HassEntities) => Card[] }

export const VIEW_TEMPLATES: ViewTemplate[] = [
  { id: 'empty', name: 'empty view', about: 'Start from nothing and add cards yourself.', cards: () => [] },
  {
    id: 'cameras',
    name: 'cameras',
    about: 'Your cameras in a grid.',
    // Snapshot/AI helper "cameras" are left out where we can tell; real streams first.
    cards: (es) => of(es, (e) => e.entity_id.startsWith('camera.') && !/snapshot|llm|vision/.test(name(e) + e.entity_id), 4).map((e) => ({ line: `cam ${e.entity_id} hd`, size: 'half' as ViewSize })),
  },
  {
    id: 'climate',
    name: 'climate',
    about: 'Weather, plus charts of your temperature and humidity sensors.',
    cards: (es) => {
      const weather = of(es, (e) => e.entity_id.startsWith('weather.'), 1)
      const temps = of(es, (e) => e.entity_id.startsWith('sensor.') && e.attributes.device_class === 'temperature' && !/cpu|processor|battery/.test(name(e)), 4)
      const hums = of(es, (e) => e.entity_id.startsWith('sensor.') && e.attributes.device_class === 'humidity', 4)
      return [
        ...weather.map((e) => ({ line: `weather ${e.entity_id}`, size: 'medium' as ViewSize })),
        ...(temps.length ? [{ line: `chart ${temps.map((e) => e.entity_id).join(' ')}`, size: 'half' as ViewSize }] : []),
        ...(hums.length ? [{ line: `chart ${hums.map((e) => e.entity_id).join(' ')}`, size: 'half' as ViewSize }] : []),
      ]
    },
  },
  {
    id: 'health',
    name: 'health',
    about: 'The health check and your recent alerts.',
    cards: () => [
      { line: 'doctor', size: 'half' },
      { line: 'feed', size: 'half' },
    ],
  },
]
