// The weather card's options (user 2026-11-18), set in its card window and saved on the card (opts.weather),
// like Home Assistant's weather forecast card. The weather entity stays in the line (weather weather.home).

export type WeatherExtra = 'humidity' | 'wind' | 'feels' | 'pressure' | 'uv'

export type WeatherOpts = {
  /** ASCII (default: the terminal's font and ASCII pictures) or Modern (sans, real icons, a big temperature). */
  look?: 'modern'
  /** The name shown with the current weather (default: the entity's name). */
  name?: string
  /** The big current temperature and conditions (default shown). */
  current?: boolean
  /** Daily (default), hourly, or no forecast. */
  forecast?: 'daily' | 'hourly' | 'none'
  /** How many days or hours (default 7 days / 8 hours). */
  count?: number
  /** A list, one per line (default), or columns side by side like Home Assistant's. */
  layout?: 'list' | 'columns'
  /** ASCII condition icons (default shown). */
  icons?: boolean
  /** The chance of rain in the forecast (default shown, when the service gives it). */
  rain?: boolean
  /** Readings under the current weather (default: humidity). */
  extras?: WeatherExtra[]
}

export const WEATHER_EXTRAS: { v: WeatherExtra; label: string }[] = [
  { v: 'humidity', label: 'Humidity' },
  { v: 'wind', label: 'Wind' },
  { v: 'feels', label: 'Feels like' },
  { v: 'pressure', label: 'Pressure' },
  { v: 'uv', label: 'UV index' },
]

/** Three-character ASCII pictures of Home Assistant's weather conditions, and their words. */
export const WX: Record<string, { icon: string; word: string; tone: string }> = {
  sunny: { icon: '\\|/', word: 'sunny', tone: 'var(--t-amber)' },
  'clear-night': { icon: ' ) ', word: 'clear', tone: 'var(--t-violet)' },
  partlycloudy: { icon: '*~~', word: 'partly cloudy', tone: 'var(--t-amber)' },
  cloudy: { icon: '~~~', word: 'cloudy', tone: 'var(--t-muted)' },
  fog: { icon: '===', word: 'fog', tone: 'var(--t-muted)' },
  rainy: { icon: "','", word: 'rain', tone: 'var(--t-cyan)' },
  pouring: { icon: '///', word: 'heavy rain', tone: 'var(--t-cyan)' },
  snowy: { icon: '* *', word: 'snow', tone: 'var(--t-text)' },
  'snowy-rainy': { icon: "*,*", word: 'sleet', tone: 'var(--t-cyan)' },
  hail: { icon: 'o.o', word: 'hail', tone: 'var(--t-text)' },
  lightning: { icon: '~/~', word: 'lightning', tone: 'var(--t-amber)' },
  'lightning-rainy': { icon: "/,/", word: 'storm', tone: 'var(--t-red)' },
  windy: { icon: '>>>', word: 'windy', tone: 'var(--t-text)' },
  'windy-variant': { icon: '>~>', word: 'windy, cloudy', tone: 'var(--t-text)' },
  exceptional: { icon: '!!!', word: 'warning', tone: 'var(--t-red)' },
}
export const wx = (c: string) => WX[c] ?? { icon: ' ? ', word: c, tone: 'var(--t-muted)' }

/** Does this weather service give an hourly forecast? (Home Assistant's supported_features: 1 daily, 2 hourly.) */
export const hasHourly = (features: unknown) => typeof features === 'number' && (features & 2) === 2
export const hasDaily = (features: unknown) => typeof features !== 'number' || (features & 1) === 1 || (features & 4) === 4
