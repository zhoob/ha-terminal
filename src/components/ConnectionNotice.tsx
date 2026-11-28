// The Connect screen: shown when there's no token or the connection failed. Anyone can connect their
// own Home Assistant here: the address and a long-lived token are tested first, then saved in this
// browser (user decision, 2026-11-14). The token field is a password field and is never shown again.
import { createConnection, createLongLivedTokenAuth, ERR_CANNOT_CONNECT, ERR_INVALID_AUTH } from 'home-assistant-js-websocket'
import { KeyRound, Loader2, PlugZap } from 'lucide-react'
import { useState } from 'react'
import { forgetConnection, saveConnection, savedConnection } from '@/ha/savedConnection'
import { useHa } from '@/ha/store'

export function ConnectionNotice() {
  const status = useHa((s) => s.status)
  const error = useHa((s) => s.error)
  const saved = savedConnection()
  const [url, setUrl] = useState(saved?.url || 'http://homeassistant.local:8123')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  if (status !== 'no-token' && status !== 'error') return null

  async function connect(e: React.FormEvent) {
    e.preventDefault()
    const base = url.trim().replace(/\/+$/, '')
    if (!/^https?:\/\/.+/.test(base)) return setProblem('The address starts with http:// or https://, e.g. http://homeassistant.local:8123')
    if (token.trim().length < 20) return setProblem('That doesn’t look like a long-lived token: it’s a long string from your HA profile.')
    setBusy(true)
    setProblem(null)
    try {
      // Test first: only a working address + token gets saved.
      const conn = await createConnection({ auth: createLongLivedTokenAuth(base, token.trim()) })
      conn.close()
      saveConnection({ url: base, token: token.trim() })
      window.location.reload()
    } catch (err) {
      setProblem(
        err === ERR_INVALID_AUTH
          ? 'Home Assistant rejected that token. Create a new long-lived token and paste it again.'
          : err === ERR_CANNOT_CONNECT
            ? 'Couldn’t reach Home Assistant at that address. Check it opens in this browser, including the port (usually :8123).'
            : 'Something went wrong connecting. Check the address and token.',
      )
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-5 rounded-card bg-card p-6">
      <div className="flex items-center gap-3">
        <span className={`grid size-11 place-items-center rounded-pill ${status === 'error' ? 'bg-error/20 text-error' : 'bg-warning/20 text-warning'}`}>
          {status === 'error' ? <PlugZap className="size-5" strokeWidth={1.75} aria-hidden /> : <KeyRound className="size-5" strokeWidth={1.75} aria-hidden />}
        </span>
        <div>
          <h2 className="text-xl font-semibold">{status === 'error' ? 'Can’t reach Home Assistant' : 'Connect your Home Assistant'}</h2>
          {status === 'error' && <p className="text-muted">{error}</p>}
        </div>
      </div>

      <form onSubmit={connect} className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Home Assistant address</span>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="http://homeassistant.local:8123" autoComplete="url" spellCheck={false} className="w-full rounded-card bg-raised px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-accent" />
          <span className="block text-sm text-muted">The address you open Home Assistant at in this browser.</span>
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Long-lived access token</span>
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="paste it here" autoComplete="off" spellCheck={false} className="w-full rounded-card bg-raised px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-accent" />
          <span className="block text-sm text-muted">
            In Home Assistant: your profile (bottom left) → Security → Long-lived access tokens → Create token. It’s saved in this browser only; clearing this site’s data forgets it.
          </span>
        </label>
        {problem && <p className="text-sm text-error">{problem}</p>}
        <div className="flex items-center gap-3">
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-pill bg-accent px-5 py-2 font-medium text-text outline-none focus-visible:ring-2 focus-visible:ring-text disabled:opacity-60">
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {busy ? 'Checking…' : 'Connect'}
          </button>
          {saved && (
            <button
              type="button"
              onClick={() => {
                forgetConnection()
                window.location.reload()
              }}
              className="text-sm text-muted underline-offset-2 hover:text-text hover:underline"
            >
              Forget the saved connection
            </button>
          )}
        </div>
      </form>
      <p className="text-sm text-muted">Nothing in Home Assistant is changed by this dashboard: it reads state and only controls devices you allow in Settings → Permissions.</p>
    </div>
  )
}
