// Settings follow you to every screen (user 2026-11-18: QoL #1). The whole Terminal setup (views, cards, entities
// cards, names, alerts, look…) is kept in Home Assistant's own per-user storage (frontend user data, the same place
// HA's frontend keeps your preferences), under one key. Every screen you sign in on gets the same dashboard.
// - What's saved: every ha-terminal-* setting in this browser, except the ones in THIS_SCREEN_ONLY. Never the token.
// - Changes go up about 1.5 s after you make them; other screens get them straight away (subscription) and reload.
// - A screen syncing for the first time that already has its own setup asks which one to keep. Nothing is ever
//   overwritten without asking. Writes only that one user-data key: no Home Assistant config is touched.
import type { Connection } from 'home-assistant-js-websocket'
import { toast } from 'sonner'
import { create } from 'zustand'
import { useTabs } from './tabs'

const REMOTE = 'ha_terminal_dashboard'
const META = 'ha-terminal-sync'
/** Settings that stay on this screen: wall/kiosk, command history, remembered tabs, and sync's own state. */
export const THIS_SCREEN_ONLY = ['ha-terminal-wall', 'ha-terminal-history', 'ha-terminal-tab-picks', META]
const synced = (k: string) => k.startsWith('ha-terminal-') && !THIS_SCREEN_ONLY.includes(k)

type Remote = { v: 1; saved: number; by: string; data: Record<string, string> }
type Meta = { on: boolean; device: string; synced: number }

const readMeta = (): Meta => {
  try {
    const m = JSON.parse(localStorage.getItem(META) ?? 'null')
    if (m && typeof m.device === 'string') return { on: m.on !== false, device: m.device, synced: Number(m.synced) || 0 }
  } catch {
    /* fall through */
  }
  return { on: true, device: Math.random().toString(36).slice(2, 10), synced: 0 }
}
const writeMeta = (m: Meta) => {
  try {
    rawSet.call(localStorage, META, JSON.stringify(m))
  } catch {
    /* per-viewer preference only */
  }
}

/** Everything this screen would sync, as saved right now. */
export function syncedSettings(): Record<string, string> {
  const out: Record<string, string> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!
    if (synced(k)) out[k] = localStorage.getItem(k)!
  }
  return out
}

export type SyncState = 'off' | 'connecting' | 'synced' | 'saving' | 'asking' | 'error'
export const useSync = create<{ on: boolean; state: SyncState; saved: number | null; note: string | null }>(() => ({ on: readMeta().on, state: readMeta().on ? 'connecting' : 'off', saved: null, note: null }))

// Watch this browser's own changes to synced settings (every store saves through localStorage). Patched once,
// even when the module is loaded again (the dev server's hot reload).
type Hooked = { set: Storage['setItem']; remove: Storage['removeItem']; changed: (() => void) | null; applying: boolean }
const g = globalThis as unknown as { __haTerminalSync?: Hooked }
if (!g.__haTerminalSync) {
  const h: Hooked = { set: Storage.prototype.setItem, remove: Storage.prototype.removeItem, changed: null, applying: false }
  g.__haTerminalSync = h
  Storage.prototype.setItem = function (k: string, v: string) {
    h.set.call(this, k, v)
    if (this === localStorage && !h.applying && synced(k)) h.changed?.()
  }
  Storage.prototype.removeItem = function (k: string) {
    h.remove.call(this, k)
    if (this === localStorage && !h.applying && synced(k)) h.changed?.()
  }
}
const hook = g.__haTerminalSync
const rawSet = hook.set
let pushNow: (() => Promise<void>) | null = null

/** Send this screen's setup to Home Assistant now (after loading a file, before the page reloads). */
export async function syncNow() {
  await pushNow?.()
}

/** Put a saved setup into this browser (replacing its synced settings) and reload so every part picks it up. */
function apply(r: Remote) {
  hook.applying = true
  try {
    for (const k of Object.keys(syncedSettings())) if (!(k in r.data)) localStorage.removeItem(k)
    // Only dashboard settings: never the connection, permissions or this screen's own sync state.
    for (const [k, v] of Object.entries(r.data)) if (synced(k) && typeof v === 'string') localStorage.setItem(k, v)
  } finally {
    hook.applying = false
  }
  writeMeta({ ...readMeta(), synced: r.saved })
  window.location.reload()
}

/** Start syncing with this connection. Returns a stop function. */
export function startSync(conn: Connection) {
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let unsub: (() => void) | undefined
  const meta = readMeta()
  writeMeta(meta)

  const push = async () => {
    const m = readMeta()
    if (stopped || !m.on) return
    // Never send while the person is still choosing which setup to keep (the answer's button calls push itself).
    if (useSync.getState().state === 'asking') return
    useSync.setState({ state: 'saving' })
    const value: Remote = { v: 1, saved: Date.now(), by: m.device, data: syncedSettings() }
    try {
      await conn.sendMessagePromise({ type: 'frontend/set_user_data', key: REMOTE, value })
      writeMeta({ ...readMeta(), synced: value.saved })
      useSync.setState({ state: 'synced', saved: value.saved, note: null })
    } catch (e) {
      useSync.setState({ state: 'error', note: (e as { message?: string })?.message ?? 'Home Assistant refused to save it' })
    }
  }
  const later = () => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void push(), 1500)
  }

  /** A setup arrived (on start, or from another screen). */
  const arrived = (r: Remote | null, first: boolean) => {
    const m = readMeta()
    if (!m.on) return
    // While you're choosing which setup to keep, nothing else is applied.
    if (useSync.getState().state === 'asking') return
    if (!r || !r.data) return void push()
    if (r.by === m.device || r.saved <= m.synced) return useSync.setState({ state: 'synced', saved: r.saved })
    // First sync on a screen that already has a setup of its own: ask, never overwrite.
    if (first && !m.synced && Object.keys(syncedSettings()).length) {
      useSync.setState({ state: 'asking' })
      toast('Your dashboard is also saved in Home Assistant', {
        description: `From another screen, ${new Date(r.saved).toLocaleString()}. Use that one here, or keep this screen’s and send it to the others?`,
        duration: Infinity,
        action: { label: 'Use the saved one', onClick: () => apply(r) },
        cancel: {
          label: 'Keep this screen’s',
          onClick: () => {
            useSync.setState({ state: 'connecting' })
            void push()
          },
        },
      })
      return
    }
    // Someone changed it on another screen. Here: reload with it, unless you're in the middle of editing.
    const busy = !document.hidden && (!!document.querySelector('[role=dialog]') || useTabs.getState().editing !== null)
    if (!busy) return apply(r)
    toast('Your dashboard was changed on another screen', { duration: Infinity, action: { label: 'Reload with it', onClick: () => apply(r) } })
  }

  pushNow = push
  hook.changed = () => {
    if (readMeta().on) later()
  }

  void (async () => {
    if (!meta.on) return useSync.setState({ state: 'off' })
    try {
      const got = await conn.sendMessagePromise<{ value: Remote | null }>({ type: 'frontend/get_user_data', key: REMOTE })
      if (stopped) return
      const start = got?.value ?? null
      arrived(start, true)
      // Changes from other screens, as they happen. (Home Assistant sends the current value first: that one is skipped.)
      const u = await conn.subscribeMessage<{ value: Remote | null }>((msg) => {
        const r = msg?.value ?? null
        if (r && start && r.saved === start.saved && r.by === start.by) return
        arrived(r, false)
      }, { type: 'frontend/subscribe_user_data', key: REMOTE })
      if (stopped) void u()
      else unsub = () => void u()
    } catch (e) {
      useSync.setState({ state: 'error', note: (e as { message?: string })?.message ?? 'couldn’t reach Home Assistant’s storage' })
    }
  })()

  return () => {
    stopped = true
    hook.changed = null
    pushNow = null
    if (timer) clearTimeout(timer)
    unsub?.()
  }
}

/** Turn sync on or off for this screen (on: sends this screen's setup up straight away). */
export function setSyncOn(on: boolean) {
  writeMeta({ ...readMeta(), on, synced: on ? readMeta().synced : 0 })
  useSync.setState({ on, state: on ? 'connecting' : 'off' })
  if (on) window.location.reload()
}
