// Icons for views on the views bar. A view without a chosen icon gets one guessed from its name
// (security → shield, energy → lightning…); "none" turns it off.
import { Activity, Bell, Camera, Car, Cloud, Fan, Gauge, House, Leaf, Lightbulb, Lock, Moon, Shield, Sofa, Sun, Terminal, Thermometer, TriangleAlert, Tv, Zap, type LucideIcon } from 'lucide-react'
import type { Tab } from './tabs'

export const VIEW_ICONS: Record<string, LucideIcon> = {
  terminal: Terminal,
  house: House,
  shield: Shield,
  camera: Camera,
  alert: TriangleAlert,
  bell: Bell,
  zap: Zap,
  gauge: Gauge,
  thermometer: Thermometer,
  cloud: Cloud,
  sun: Sun,
  moon: Moon,
  lightbulb: Lightbulb,
  sofa: Sofa,
  tv: Tv,
  fan: Fan,
  car: Car,
  leaf: Leaf,
  lock: Lock,
  activity: Activity,
}

/** Words in a view's name → an icon, for views where you haven't picked one. */
const GUESS: [RegExp, string][] = [
  [/term|shell|cli/, 'terminal'],
  [/secur|alarm|guard/, 'shield'],
  [/cam|driveway|door|front/, 'camera'],
  [/problem|health|doctor|issue/, 'alert'],
  [/output|alert|notif|feed/, 'bell'],
  [/energy|power|solar|electric/, 'zap'],
  [/climate|temp|heat|cool/, 'thermometer'],
  [/weather|rain|outside/, 'cloud'],
  [/light|lamp/, 'lightbulb'],
  [/living|lounge/, 'sofa'],
  [/bed|night|sleep/, 'moon'],
  [/tv|media|music/, 'tv'],
  [/garage|car/, 'car'],
  [/garden|plant/, 'leaf'],
  [/home|house|overview/, 'house'],
]

/** The icon key a view shows (its own, a guess, or null for none). */
export function viewIcon(t: Tab): string | null {
  if (t.icon === 'none') return null
  if (t.icon && VIEW_ICONS[t.icon]) return t.icon
  const n = t.name.toLowerCase()
  return GUESS.find(([re]) => re.test(n))?.[1] ?? null
}
