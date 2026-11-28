// The dashboards in this project, shown on the launcher.
// Add a new dashboard here and give it a route in App.tsx.

export type Library = { name: string; use: string; url: string }

export type DashboardEntry = {
  id: 'void' | 'classic' | 'telemetry' | 'terminal' | 'blueprint' | 'pixel' | 'daylog' | 'metro' | 'sld' | 'ops'
  name: string
  hash: string
  tagline: string
  idea: string
  libraries: Library[]
}

export const SHARED: Library[] = []
/** No other dashboards in this edition ("Other dashboards" and `go` hide themselves). */
export const DASHBOARDS: DashboardEntry[] = []
