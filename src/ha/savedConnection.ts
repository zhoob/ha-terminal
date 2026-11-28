// A connection saved in this browser (user decision, 2026-11-14): another person's Home Assistant
// address and long-lived token, entered on the Connect screen. Without one, the app uses the owner's
// .env token through the dev server's proxy, as before. The token is never shown or logged.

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
  return savedConnection()?.url || window.location.origin
}

/** The token in use: the saved one, or the owner's from .env. */
export function haToken(): string | undefined {
  return savedConnection()?.token || (import.meta.env.VITE_HA_TOKEN as string | undefined)
}

/** Which kind of connection is in use, for Settings (never the token itself). */
export function connectionSource(): 'saved' | 'env' | 'none' {
  if (savedConnection()) return 'saved'
  return import.meta.env.VITE_HA_TOKEN ? 'env' : 'none'
}
