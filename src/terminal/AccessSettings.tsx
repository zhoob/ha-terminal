// Settings → Connection, Backup & move, and the "build a dock from my rooms" button.
// The token is never shown: only where it comes from. Backups never include it.
import { Switch } from './Switch'
import { createConnection, createLongLivedTokenAuth, ERR_CANNOT_CONNECT, ERR_INVALID_AUTH } from 'home-assistant-js-websocket'
import { Cloud, CloudOff, Download, House, Loader2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { connectionSource, forgetConnection, saveConnection, savedConnection } from '@/ha/savedConnection'
import { useHa } from '@/ha/store'
import { cn } from '@/lib/utils'
import { discoverDock } from './discover'
import { useTopLayout } from './topLayout'
import { ui } from './settingsUi'
import { THIS_SCREEN_ONLY, setSyncOn, syncNow, syncedSettings, useSync } from './sync'

const field = `min-w-0 ${ui.input}`
const btn = ui.btn
const SECTION = ui.label

// ---------------------------------------------------------------- connection

export function ConnectionSettings() {
  const status = useHa((s) => s.status)
  const version = useHa((s) => s.connection?.haVersion)
  const source = connectionSource()
  const saved = savedConnection()
  const [url, setUrl] = useState(saved?.url ?? '')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function connect() {
    const base = url.trim().replace(/\/+$/, '')
    if (!/^https?:\/\/.+/.test(base)) return setMsg('The address starts with http:// or https://')
    if (token.trim().length < 20) return setMsg('Paste a long-lived token from your HA profile → Security.')
    setBusy(true)
    setMsg(null)
    try {
      const conn = await createConnection({ auth: createLongLivedTokenAuth(base, token.trim()) })
      conn.close()
      saveConnection({ url: base, token: token.trim() })
      window.location.reload()
    } catch (err) {
      setMsg(err === ERR_INVALID_AUTH ? 'That token was rejected.' : err === ERR_CANNOT_CONNECT ? 'Couldn’t reach that address.' : 'Couldn’t connect.')
      setBusy(false)
    }
  }

  if (source === 'ha')
    return (
      <div className={cn(ui.panel, 'flex flex-col gap-1.5 px-5 py-4')}>
        <div className={SECTION}>Connected now</div>
        <p className="text-[var(--t-text)]">
          <span className={status === 'connected' ? 'text-[var(--t-green)]' : 'text-[var(--t-red)]'}>●</span> {status === 'connected' ? 'Connected' : status} through Home Assistant
          {version && <span className="text-[var(--t-dim)]"> · version {version}</span>}
        </p>
        <p className={ui.hint}>This dashboard runs inside Home Assistant and uses your login there. There’s nothing to set up.</p>
      </div>
    )

  return (
    <div className="flex flex-col gap-5">
      <div className={cn(ui.panel, 'flex flex-col gap-1.5 px-5 py-4')}>
        <div className={SECTION}>Connected now</div>
        <p className="text-[var(--t-text)]">
          <span className={status === 'connected' ? 'text-[var(--t-green)]' : 'text-[var(--t-red)]'}>●</span> {status === 'connected' ? 'Connected' : status} to {source === 'saved' ? saved!.url : 'the Home Assistant this app was set up with'}
          {version && <span className="text-[var(--t-dim)]"> · version {version}</span>}
        </p>
        <p className={ui.hint}>
          {source === 'saved' ? 'The token is saved in this browser (never shown). Clearing this site’s data forgets it.' : 'Using the token from the app’s own setup file (.env.local).'}
        </p>
        {source === 'saved' && (
          <button
            type="button"
            className={cn(btn, 'mt-1 self-start hover:text-[var(--t-red)]')}
            onClick={() => {
              forgetConnection()
              window.location.reload()
            }}
          >
            Forget this connection
          </button>
        )}
      </div>
      <div className="flex max-w-xl flex-col gap-4">
        <div className={SECTION}>Connect a different Home Assistant</div>
        <label className="flex flex-col gap-1.5">
          <span className={ui.hint}>Address</span>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="http://homeassistant.local:8123" spellCheck={false} className={field} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={ui.hint}>Long-lived access token</span>
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="paste the token" autoComplete="off" spellCheck={false} className={field} />
          <span className="text-[13px] text-[var(--t-dim)]">In Home Assistant: your profile → Security → Long-lived access tokens → Create token. It’s checked first, then saved in this browser.</span>
        </label>
        {msg && <p className="text-[12px] text-[var(--t-red)]">{msg}</p>}
        <button type="button" disabled={busy} onClick={() => void connect()} className={cn(ui.primary, 'self-start')}>
          {busy && <Loader2 className="size-3.5 animate-spin" />} {busy ? 'Checking…' : 'Connect'}
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- build a dock from HA areas

export function DiscoverDock() {
  const conn = useHa((s) => s.connection)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  async function run() {
    if (!conn) return
    setBusy(true)
    setMsg(null)
    try {
      const { groups, count } = await discoverDock(conn, useHa.getState().entities)
      if (!groups.length) setMsg('No rooms with devices found. Assign areas to your devices in Home Assistant, or build the card by hand below.')
      else {
        useTopLayout.getState().addDockWith('my home', groups)
        setMsg(`Made an entities card called "my home": ${groups.length} areas, ${count} entities. Rename, trim or rearrange it below.`)
      }
    } catch {
      setMsg('Couldn’t read your rooms from Home Assistant (this needs an admin user’s token).')
    }
    setBusy(false)
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={busy || !conn} onClick={() => void run()} className={btn} title="reads your Home Assistant areas and makes a new entities card with a section per area">
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <House className="size-3.5" />} Build one from my rooms
      </button>
      {msg && <span className="text-[12px] text-[var(--t-muted)]">{msg}</span>}
    </div>
  )
}

// ---------------------------------------------------------------- backup & move

/** Every saved setting of this app, minus the connection (the token never leaves the browser this way). */
/** Never in a setup file: the connection (token) and this screen's sync identity (a copied one stops screens syncing). */
const NOT_IN_FILE = ['ha-connection', 'ha-terminal-sync']

function collect() {
  const out: Record<string, string> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!
    if ((k.startsWith('ha-') || k.startsWith('ha_')) && !NOT_IN_FILE.includes(k)) out[k] = localStorage.getItem(k)!
  }
  return out
}

export function BackupSettings() {
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const keys = Object.keys(collect())

  function exportSetup() {
    const data = { app: 'ha-dashboard', version: 1, saved: new Date().toISOString(), settings: collect() }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `ha-dashboard-setup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
    setMsg(`Saved ${keys.length} settings to a file.`)
  }

  async function importSetup(f: File) {
    try {
      const data = JSON.parse(await f.text())
      if (data?.app !== 'ha-dashboard' || typeof data.settings !== 'object') throw new Error('not a setup file')
      const entries = Object.entries(data.settings as Record<string, unknown>).filter(([k, v]) => typeof v === 'string' && (k.startsWith('ha-') || k.startsWith('ha_')) && !NOT_IN_FILE.includes(k))
      const perms = entries.some(([k]) => k === 'ha-permissions') ? ' It also changes which devices this dashboard may control.' : ''
      if (!window.confirm(`Replace this browser’s dashboard settings with the ${entries.length} from “${f.name}”?${perms} Your connection stays as it is.`)) return
      for (const [k, v] of entries) localStorage.setItem(k, v as string)
      // With sync on, every screen gets the loaded setup too.
      await syncNow()
      window.location.reload()
    } catch {
      setMsg('That file isn’t a dashboard setup file.')
    }
  }

  const sync = useSync()
  const SCREEN_NAMES: Record<string, string> = { 'ha-terminal-wall': 'wall screen and kiosk', 'ha-terminal-history': 'command history', 'ha-terminal-tab-picks': 'which tab each tabs card is on' }
  const stateText =
    sync.state === 'off'
      ? 'Off: this screen keeps its own setup.'
      : sync.state === 'saving'
        ? 'Saving…'
        : sync.state === 'asking'
          ? 'Waiting for you: choose which setup to keep (top of the screen).'
          : sync.state === 'error'
            ? `Couldn’t sync: ${sync.note ?? 'unknown error'}`
            : sync.state === 'connecting'
              ? 'Connecting…'
              : `In sync${sync.saved ? ` · last saved ${new Date(sync.saved).toLocaleString()}` : ''}`
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-xl border border-[var(--t-border-soft)] p-4">
        <Switch on={sync.on} onFlip={() => setSyncOn(!sync.on)} label="The same dashboard on every screen" hint="Your setup is kept in Home Assistant for your user, so every screen you sign in on matches, and a change on one shows on the others. Only this dashboard’s settings are saved there; nothing in Home Assistant changes." />
        <span className={cn('flex items-center gap-2 text-[13px]', sync.state === 'error' ? 'text-[var(--t-red)]' : 'text-[var(--t-muted)]')}>
          {sync.on ? <Cloud className="size-4 shrink-0" /> : <CloudOff className="size-4 shrink-0" />}
          {stateText}
        </span>
        <span className="text-[12.5px] text-[var(--t-dim)]">
          Always kept on this screen only: {THIS_SCREEN_ONLY.map((k) => SCREEN_NAMES[k]).filter(Boolean).join(', ')}. {Object.keys(syncedSettings()).length} settings are shared.
        </span>
      </div>
      <p className={ui.help}>
        Save everything you’ve set up here (look, views, entities cards, events logs, alerts, shortcuts, status bar, permissions…) to a file, then load it in another browser or on another screen. The connection and token are <b className="text-[var(--t-text)]">never</b> included.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={exportSetup}>
          <Download className="size-3.5" /> Save my setup to a file
        </button>
        <button type="button" className={btn} onClick={() => file.current?.click()}>
          <Upload className="size-3.5" /> Load a setup file
        </button>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && void importSetup(e.target.files[0])} />
      </div>
      {msg && <p className={ui.hint}>{msg}</p>}
      <p className={ui.hint}>{keys.length} settings saved in this browser right now.</p>
    </div>
  )
}
