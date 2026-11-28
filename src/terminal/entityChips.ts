// Type chips for picking entities (Settings and the page's add window).
export const CHIPS: { id: string; label: string; domains: string[] }[] = [
  { id: 'all', label: 'All', domains: [] },
  { id: 'light', label: 'Lights', domains: ['light'] },
  { id: 'switch', label: 'Switches', domains: ['switch'] },
  { id: 'toggle', label: 'Toggles', domains: ['input_boolean'] },
  { id: 'sensor', label: 'Sensors', domains: ['sensor'] },
  { id: 'binary', label: 'Binary', domains: ['binary_sensor'] },
  { id: 'scene', label: 'Scenes', domains: ['scene', 'script'] },
  { id: 'app', label: 'Screen', domains: ['app'] },
  { id: 'other', label: 'Other', domains: [] },
]
export const LISTED = CHIPS.flatMap((c) => c.domains)
