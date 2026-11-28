// The Settings pages: name, icon, group and a one-line explanation. Used by the Settings window and the command
// palette ("Settings: …").
import { DASHBOARDS } from '@/dashboards'
import { Activity, Bell, HardDriveDownload, House, LayoutGrid, LayoutList, Link2, Monitor, Palette, PanelBottom, Plug, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import type { SettingsTab } from './theme'

const ALL_PAGES: { id: SettingsTab; label: string; icon: typeof Palette; section: string; about: string }[] = [
  { id: 'home', label: 'Your home', icon: House, section: 'Home', about: 'Which of your Home Assistant entities the dashboard uses for the camera, the weather, the door, indoor temperature and internet speed, how terminal commands name things, and what your Energy settings give power.' },
  { id: 'theme', label: 'Appearance', icon: Palette, section: 'Appearance', about: 'Everything about how it looks, on one page: the theme (or one of your own), frame and screen effects, colours, font and size, and the command line. Any theme can take any of these, and you can save the mix as your own theme.' },
  { id: 'dock', label: 'Entities cards', icon: LayoutList, section: 'Layout', about: 'Lists of your entities (like Home Assistant’s Entities card), grouped your way. Show them in a dock or on a view.' },
  { id: 'statusbar', label: 'Status bar', icon: PanelBottom, section: 'Layout', about: 'The line along the bottom: choose what it shows (any device or sensor too), the order, and the spacing.' },
  { id: 'events', label: 'Events logs', icon: Activity, section: 'Layout', about: 'Live lists of things changing in your home. Make several, each showing different things, and place them in a dock or on a view.' },
  { id: 'layout', label: 'Views & keys', icon: SlidersHorizontal, section: 'Layout', about: 'Views are built right on the page: press the pencil on the views bar. Here: how new problems show on the bar, and keyboard shortcuts.' },
  { id: 'wall', label: 'Wall screen', icon: Monitor, section: 'Layout', about: 'For a screen on the wall: kiosk mode, views that change by themselves, and dimming when nobody’s using it.' },
  { id: 'alerts', label: 'Alerts', icon: Bell, section: 'Notifications', about: 'Get told when something happens: a line on screen, a sound, or a pop-up. Pick any device or sensor.' },
  { id: 'aliases', label: 'Shortcuts', icon: Link2, section: 'Notifications', about: 'Short names that run one or several commands at once, e.g. "movie" dims the lights.' },
  { id: 'permissions', label: 'Permissions', icon: ShieldCheck, section: 'Access', about: 'Which devices this dashboard is allowed to switch, dim or run. Everything else is view-only.' },
  { id: 'connection', label: 'Connection', icon: Plug, section: 'Access', about: 'Which Home Assistant this dashboard talks to. Connect your own with its address and a token.' },
  { id: 'backup', label: 'Sync & backup', icon: HardDriveDownload, section: 'Access', about: 'Keep the same dashboard on every screen (saved in Home Assistant for your user), or save your whole setup to a file. Your token is never included.' },
  { id: 'dashboards', label: 'Other dashboards', icon: LayoutGrid, section: 'Go to', about: 'Switch to one of the other dashboards in this app.' },
]

/** The settings pages; "Other dashboards" only when this build has other dashboards (not the Terminal-only edition). */
export const SETTINGS_PAGES = ALL_PAGES.filter((p) => p.id !== 'dashboards' || DASHBOARDS.length > 0)
