import fs from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// This install's own setup (user 2026-11-28: keep personal details out of what's shared). src/config holds a generic
// example; src/config.local (gitignored, never shared) holds the real one. Any `@/config/<name>` import takes
// src/config.local/<name>.ts when that file exists, file by file, so an install overrides only what it needs.
const LOCAL = path.resolve(import.meta.dirname, 'src/config.local')
const SHARED = path.resolve(import.meta.dirname, 'src/config')
function localConfig(): Plugin {
  return {
    name: 'local-config',
    enforce: 'pre',
    resolveId(id) {
      const name = /^@\/config\/(.+)$/.exec(id)?.[1] ?? (path.normalize(id).startsWith(SHARED + path.sep) ? path.relative(SHARED, id).replace(/\.ts$/, '') : null)
      if (!name) return null
      const own = path.join(LOCAL, `${name}.ts`)
      return fs.existsSync(own) ? own : null
    },
  }
}
/** The dev server's Home Assistant address: .env.local's HA_URL, else this install's own, else HA's usual name. */
const localHaUrl = () => {
  try {
    return (JSON.parse(fs.readFileSync(path.join(LOCAL, 'dev.json'), 'utf8')) as { haUrl?: string }).haUrl
  } catch {
    return undefined
  }
}

// The browser talks only to this dev server; /api (REST + websocket) is
// forwarded to Home Assistant, so HA needs no CORS changes.
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.HA_URL || localHaUrl() || 'http://homeassistant.local:8123'
  const proxy = { '/api': { target, changeOrigin: true, ws: true } }
  return {
    plugins: [localConfig(), react(), tailwindcss()],
    // The .env token is for the local dev server only. A build (anything that could be hosted or shared) never
    // contains it: people connect with their own address and token on the Connect screen instead.
    define: command === 'build' ? { 'import.meta.env.VITE_HA_TOKEN': 'undefined' } : {},
    resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
    // localhost only: not reachable from other devices on the network
    server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy },
  }
})
