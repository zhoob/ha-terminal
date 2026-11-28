// Each card type's own options panel in the card window, by MODULES id (user 2026-11-17: "standardise the
// editor so it's modular"). The card window always shows what the card shows, its title, look and live
// preview; a type listed here adds its own panel underneath. To give another card HA-style options, write
// its panel (reading and writing TabView.opts) and add it here. EntityRowEditor is there for entity lists.
import { SpaceSettings } from './SpaceSettings'
import type { ComponentType } from 'react'
import { CameraSettings } from './CameraSettings'
import { ChartSettings } from './ChartSettings'
import { EntitiesCardSettings } from './EntitiesCardSettings'
import { GlanceSettings } from './GlanceSettings'
import { WatchSettings } from './WatchSettings'
import { TimelineSettings } from './TimelineSettings'
import { WeatherSettings } from './WeatherSettings'
import { MediaSettings } from './MediaSettings'
import { CalSettings } from './CalSettings'
import { LogSettings } from './LogSettings'
import { FeedSettings } from './FeedSettings'
import { DoctorSettings } from './DoctorSettings'
import { PowerSettings } from './PowerSettings'
import { EventsCardSettings } from './EventsCardSettings'
import { HeadingSettings } from './HeadingSettings'
import { ExplorerSettings } from './ExplorerSettings'
import type { Tab, TabView } from './tabs'

export type CardOptionsPanel = ComponentType<{ tab: Tab; view: TabView }>

export const CARD_OPTIONS: Record<string, CardOptionsPanel> = {
  glance: GlanceSettings,
  dock: EntitiesCardSettings,
  camera: CameraSettings,
  chart: ChartSettings,
  watch: WatchSettings,
  timeline: TimelineSettings,
  weather: WeatherSettings,
  media: MediaSettings,
  space: SpaceSettings,
  cal: CalSettings,
  log: LogSettings,
  feed: FeedSettings,
  doctor: DoctorSettings,
  problems: DoctorSettings,
  power: PowerSettings,
  events: EventsCardSettings,
  heading: HeadingSettings,
  explorer: ExplorerSettings,
}
