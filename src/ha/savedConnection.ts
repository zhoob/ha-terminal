// A connection saved in this browser (user decision, 2026-11-14): another person's Home Assistant
// address and long-lived token, entered on the Connect screen. Without one, the app uses the owner's
// .env token through the dev server's proxy, as before. The token is never shown or logged.

import type { Connection } from 'home-assistant-js-websocket'

/**
 * Inside Home Assistant (user 2026-11-28: install from HACS, "super easy, not for devs"): the sidebar panel hands
 * over Home Assistant's own connection and the signed-in user's login, so there's no token, address or Connect
 * screen at all. `token()` reads the current access token each time (Home Assistant refreshes it).
 */
/** rest: answers plain /api requests itself (the demo home); otherwise they go to Home Assistant. */
export type Host = { connection: Connection; token: () => string | undefined; rest?: (path: string) => Promise<unknown> }
let host: Host | null = null
export const setHost = (h: Host) => {
  host = h
}
export const hostConnection = () => host

const KEY = 'ha-connection'
export type Saved = { url: string; token: string }

export function savedConnection(): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return v && typeof v.token === 'string' && v.token ? { url: typeof v.url === 'string' ? v.url : '', token: v.token } : null
  } catch {
    return null
  }
}

export function saveConnection(c: Saved) {
  localStorage.setItem(KEY, JSON.stringify({ url: c.url.trim().replace(/\/+$/, ''), token: c.token.trim() }))
}

export function forgetConnection() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nothing saved */
  }
}

/** Where Home Assistant is: the saved address, or this dev server (which proxies to the owner's HA). */
export function haBase() {
  if (host) return window.location.origin
  return savedConnection()?.url || window.location.origin
}

/** The token in use: the saved one, or the owner's from .env. */
export function haToken(): string | undefined {
  if (host) return host.token()
  return savedConnection()?.token || (import.meta.env.VITE_HA_TOKEN as string | undefined)
}

/** Which kind of connection is in use, for Settings (never the token itself). */
export function connectionSource(): 'ha' | 'saved' | 'env' | 'none' {
  if (host) return 'ha'
  if (savedConnection()) return 'saved'
  return import.meta.env.VITE_HA_TOKEN ? 'env' : 'none'
}
