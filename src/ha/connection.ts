// Connection to Home Assistant: subscribes to state.
// Service calls go only through the approved allowlist in src/ha/services.ts.
import {
  createConnection,
  createLongLivedTokenAuth,
  ERR_CANNOT_CONNECT,
  ERR_INVALID_AUTH,
  subscribeEntities,
  type Connection,
} from 'home-assistant-js-websocket'
import { toast } from 'sonner'
import { hostConnection, savedConnection } from './savedConnection'
import { useHa } from './store'

let started = false

// Kept in the store (not a module variable) so it survives hot reloads.
export function getConnection(): Connection | undefined {
  return useHa.getState().connection
}

export async function connectToHa(): Promise<Connection | undefined> {
  if (started || useHa.getState().connection) return
  started = true

  const { setStatus, setEntities } = useHa.getState()

  // Inside Home Assistant: its own connection, already signed in.
  const host = hostConnection()
  if (host) {
    const conn = host.connection
    useHa.setState({ connection: conn })
    setStatus('connected')
    conn.addEventListener('disconnected', () => setStatus('reconnecting'))
    conn.addEventListener('ready', () => setStatus('connected'))
    subscribeEntities(conn, setEntities)
    return conn
  }
  // A connection saved on the Connect screen wins; otherwise the owner's .env token via the proxy.
  const saved = savedConnection()
  const token = saved?.token || (import.meta.env.VITE_HA_TOKEN as string | undefined)
  if (!token) {
    setStatus('no-token')
    started = false
    return
  }

  setStatus('connecting')
  // Saved: straight to that Home Assistant. Otherwise same origin: the Vite proxy forwards /api/websocket.
  const auth = createLongLivedTokenAuth(saved?.url || window.location.origin, token)

  try {
    const conn = await createConnection({ auth })
    useHa.setState({ connection: conn })
    setStatus('connected')
    conn.addEventListener('disconnected', () => {
      setStatus('reconnecting')
      toast.error('Lost connection to Home Assistant', { description: 'Trying to reconnect…' })
    })
    conn.addEventListener('ready', () => {
      setStatus('connected')
      toast.success('Reconnected to Home Assistant')
    })
    subscribeEntities(conn, setEntities)
    return conn
  } catch (err) {
    const message =
      err === ERR_INVALID_AUTH
        ? saved
          ? 'Home Assistant rejected the token. Create a new long-lived token and connect again.'
          : 'The access token was rejected. Create a new one and update .env.local.'
        : err === ERR_CANNOT_CONNECT
          ? saved
            ? `Could not reach Home Assistant at ${saved.url}. Check the address (including http:// and the port, usually :8123).`
            : 'Could not reach Home Assistant. Check HA_URL in .env.local.'
          : 'Unexpected connection error.'
    setStatus('error', message)
    toast.error('Could not connect to Home Assistant', { description: message })
    started = false
  }
}
