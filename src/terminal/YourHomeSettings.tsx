// Settings → Your home (user 2026-11-18: QoL #3): which of your Home Assistant entities the dashboard uses for
// things it can't know by itself (the camera `cam` shows, the internet speed, indoor temperature…), all in one
// place, plus what Home Assistant's Energy settings give `power`. Everything here is read from Home Assistant.
import { useEffect, useState } from 'react'
import { useHa } from '@/ha/store'
import { HouseSourcesEditor } from './HouseSourcesEditor'
import { NamesSettings } from './NamesSettings'
import { ui } from './settingsUi'
import { CardList, ROW, ROW_ID, ROW_NAME, StateChip } from './CardSection'
import { isLightGroup, lightCounters, useLightRules } from './houseSources'
import { ReadingSearch } from './GroupReading'
import type { HassEntity } from 'home-assistant-js-websocket'
import { Knob } from './Knob'
import { Gauge, Hash, Home, Lightbulb, Zap } from 'lucide-react'
import { JumpPage } from './JumpPage'

type Flow = { stat_energy_from?: string; number_energy_price?: number | null }
type Prefs = { energy_sources: { type: string; stat_energy_from?: string; number_energy_price?: number | null; entity_energy_price?: string | null; flow_from?: { stat_energy_from: string; number_energy_price?: number | null }[] }[]; device_consumption: { stat_consumption: string; name?: string }[] }

function EnergySummary() {
  const conn = useHa((s) => s.connection)
  const entities = useHa((s) => s.entities)
  const [prefs, setPrefs] = useState<Prefs | null | 'none'>(null)
  useEffect(() => {
    if (!conn) return
    conn
      .sendMessagePromise<Prefs | null>({ type: 'energy/get_prefs' })
      .then((p) => setPrefs(p ?? 'none'))
      .catch(() => setPrefs('none'))
  }, [conn])
  const name = (id: string) => String(entities[id]?.attributes.friendly_name ?? id)
  const powerSensors = Object.values(entities).filter((e) => e.entity_id.startsWith('sensor.') && e.attributes.device_class === 'power').length
  if (prefs === null) return <p className={ui.help}>Reading Home Assistant’s Energy settings…</p>
  const grids = prefs === 'none' ? [] : prefs.energy_sources.filter((s) => s.type === 'grid').flatMap((g) => ((g.flow_from?.length ? g.flow_from : g.stat_energy_from ? [g] : []) as Flow[]))
  const devices = prefs === 'none' ? [] : prefs.device_consumption
  const price = grids.find((g) => typeof g.number_energy_price === 'number')?.number_energy_price
  return (
    <div className="flex flex-col gap-2 text-[14px] text-[var(--t-text)]">
      <span>
        <b>Power sensors:</b> {powerSensors ? `${powerSensors} (shown live by power)` : 'none yet. Smart plugs and energy meters usually add them.'}
      </span>
      <span>
        <b>Grid meter:</b> {grids.length ? grids.map((g) => name(g.stat_energy_from!)).join(', ') : 'not set'}
        {typeof price === 'number' ? ` · ${price} per kWh` : ''}
      </span>
      <span>
        <b>Devices:</b> {devices.length ? devices.map((d) => d.name ?? name(d.stat_consumption)).join(', ') : 'none'}
      </span>
      <span className={ui.hint}>These come from Home Assistant: change them in its Settings → Dashboards → Energy. power today shows their kWh and cost.</span>
    </div>
  )
}

/**
 * What "lights on" shows (status bar, prompt, status): counted from your lights, or a counter Home Assistant already
 * has (user 2026-11-20). When counting, untick anything that isn't really a light, and tick light groups if you
 * want a group to count as one.
 */
function LightsCounted() {
  const entities = useHa((s) => s.entities)
  const { auto, mine, groups, counter, toggle, toggleGroup, setCounter } = useLightRules()
  const [picking, setPicking] = useState(false)
  const name = (e: HassEntity) => String(e.attributes.friendly_name ?? e.entity_id)
  const lights = Object.values(entities)
    .filter((e) => e.entity_id.startsWith('light.'))
    .sort((a, b) => Number(isLightGroup(b)) - Number(isLightGroup(a)) || Number(!!auto[a.entity_id]) - Number(!!auto[b.entity_id]) || name(a).localeCompare(name(b)))
  const counts = (e: HassEntity) => (isLightGroup(e) ? groups.includes(e.entity_id) : !auto[e.entity_id] && !mine.includes(e.entity_id))
  const counted = lights.filter(counts).length
  const found = lightCounters(entities).filter((e) => e.entity_id !== counter)
  const using = counter ? entities[counter] : undefined
  const seg = ui.seg
  return (
    <div className="flex flex-col gap-3">
      <p className={ui.help}>What “lights on” shows in the status bar, prompt and status.</p>
      <span role="radiogroup" aria-label="Count lights from" className={ui.segGroup}>
        <button type="button" role="radio" aria-checked={!counter} onClick={() => (setCounter(null), setPicking(false))} className={seg(!counter)}>
          Count my lights
        </button>
        <button type="button" role="radio" aria-checked={!!counter} onClick={() => (counter ? undefined : found[0] ? setCounter(found[0].entity_id) : setPicking(true))} className={seg(!!counter)}>
          Use a counter from Home Assistant
        </button>
      </span>

      {counter || picking ? (
        <CardList icon={Hash} title="Counter">
          {using && (
            <div className={ROW}>
              <span className="min-w-0 flex-1 px-1 py-0.5">
                <span className={ROW_NAME}>{name(using)}</span>
                <span className={ROW_ID}>{using.entity_id}</span>
              </span>
              <StateChip e={using} />
              <button type="button" className={ui.btn} onClick={() => setPicking(true)}>
                Change
              </button>
            </div>
          )}
          {counter && !using && <span className="px-1 text-[13.5px] text-[var(--t-amber)]">{counter} isn’t in Home Assistant right now, so your lights are counted instead.</span>}
          {using && !Number.isFinite(Number(using.state)) && <span className="px-1 text-[13.5px] text-[var(--t-amber)]">It reads “{using.state}”, not a number, so your lights are counted instead.</span>}
          {found.length > 0 && (picking || !counter) && (
            <div className="flex flex-wrap items-center gap-2 px-1">
              <span className={ui.hint}>Found in your Home Assistant:</span>
              {found.map((e) => (
                <button key={e.entity_id} type="button" onClick={() => (setCounter(e.entity_id), setPicking(false))} className={ui.chip}>
                  {name(e)} · {e.state}
                </button>
              ))}
            </div>
          )}
          {picking ? (
            <ReadingSearch onPick={(id) => (setCounter(id), setPicking(false))} onCancel={() => setPicking(false)} />
          ) : null}
          <span className="px-1 text-[13px] text-[var(--t-muted)]">Any sensor, counter or number that holds a count of lights on, like one made with a template or a helper. Its number is shown as is.</span>
        </CardList>
      ) : (
        <CardList icon={Lightbulb} title="Lights that count" count={counted}>
          <span className="px-1 pb-0.5 text-[13px] text-[var(--t-muted)]">
            Untick anything that isn’t really a light. Z-Wave “Basic” lights (a motion sensor’s, for example), hidden and config lights are left out automatically. Light groups only count if you tick them; their lights already count on their own.
          </span>
          {lights.map((e) => {
            const why = isLightGroup(e) ? null : auto[e.entity_id]
            const on = counts(e)
            return (
              <div key={e.entity_id} className={ROW}>
                <span className="min-w-0 flex-1 px-1 py-0.5">
                  <span className={ROW_NAME}>
                    {name(e)}
                    {isLightGroup(e) && <span className="ml-2 rounded-full border border-[var(--t-border-strong)] px-1.5 text-[11.5px] font-normal text-[var(--t-muted)]">group of {(e.attributes.entity_id as string[]).length}</span>}
                  </span>
                  <span className={ROW_ID}>
                    {e.entity_id}
                    {why && <span className="font-sans"> · left out: {why}</span>}
                  </span>
                </span>
                <StateChip e={e} />
                <button type="button" role="switch" aria-checked={on} disabled={!!why} onClick={() => (isLightGroup(e) ? toggleGroup(e.entity_id) : toggle(e.entity_id))} aria-label={`Count ${name(e)}`} className="rounded-[var(--t-radius)] p-1 outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)] disabled:opacity-40">
                  <Knob on={on} />
                </button>
              </div>
            )
          })}
        </CardList>
      )}
    </div>
  )
}

export function YourHomeSettings() {
  // One page with a sticky jump bar (user 2026-11-21: like Appearance).
  return (
    <JumpPage
      page="home"
      sections={[
        { id: 'sources', label: 'Readings', icon: Gauge, title: 'Which of your entities these use', help: 'The camera, weather, door, indoor temperature and internet speed used by the status bar, the command line and commands like cam, net and temp. “Automatic” picks the best match in your Home Assistant.', body: <HouseSourcesEditor bare /> },
        { id: 'names', label: 'Rooms & names', icon: Home, title: 'Rooms and names', help: 'Where the names you type in the terminal come from.', body: <NamesSettings bare /> },
        { id: 'lights', label: 'Lights', icon: Lightbulb, title: 'Lights', help: 'What “lights on” counts.', body: <LightsCounted /> },
        { id: 'energy', label: 'Energy', icon: Zap, title: 'Energy', help: 'What Home Assistant’s Energy settings give the power command.', body: <EnergySummary /> },
      ]}
    />
  )
}
