// HA Terminal as a Home Assistant sidebar panel (user 2026-11-28: install from HACS, "super easy, not for devs").
// The ha_terminal integration registers this module as a custom panel with embed_iframe, so it runs in its own frame
// (its styles can't touch Home Assistant's) and Home Assistant hands it `hass`: the open connection and the signed-in
// user's login. No token, address or Connect screen. Built to one file by vite.panel.config.ts (in the export).
import { StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { Connection } from 'home-assistant-js-websocket'
import { setHost } from '@/ha/savedConnection'
import TerminalApp from './TerminalApp'
import './index.css'

/** The part of Home Assistant's `hass` object the panel uses. */
type Hass = { connection: Connection; auth?: { data?: { access_token?: string } } }

class HaTerminalPanel extends HTMLElement {
  private root: Root | null = null
  private latest: Hass | null = null

  // Home Assistant sets this on every state change; the Terminal keeps its own subscription on the same connection,
  // so only the first one starts it and later ones just keep the login fresh.
  set hass(h: Hass) {
    this.latest = h
    if (this.root) return
    setHost({ connection: h.connection, token: () => this.latest?.auth?.data?.access_token })
    // The frame's page: dark, edge to edge, the app's stylesheet (built next to this file).
    document.documentElement.classList.add('dark')
    if (!document.querySelector('link[data-ha-terminal]')) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = new URL('ha-terminal.css', import.meta.url).href
      link.dataset.haTerminal = ''
      document.head.appendChild(link)
    }
    this.style.display = 'block'
    this.style.height = '100%'
    this.root = createRoot(this)
    this.root.render(
      <StrictMode>
        <TerminalApp />
      </StrictMode>,
    )
  }

  disconnectedCallback() {
    this.root?.unmount()
    this.root = null
  }
}

if (!customElements.get('ha-terminal-panel')) customElements.define('ha-terminal-panel', HaTerminalPanel)
