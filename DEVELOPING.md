# Developing HA Terminal

HA Terminal is a React + TypeScript app (Vite, Tailwind, zustand) that talks to Home Assistant over its websocket
API, plus a small Home Assistant integration that serves it as a sidebar panel.

## Layout

- `src/` – the app. `src/terminal/` is the Terminal itself; `src/ha/` the Home Assistant connection, store and
  actions; `src/config/` optional starting values (examples).
- `src/panel.tsx` – the sidebar panel: a web component that Home Assistant gives its `hass` object (connection and
  login).
- `src/TerminalApp.tsx` – the app on its own, with a Connect screen (for `npm run dev`).
- `custom_components/ha_terminal/` – the integration: a config flow with no fields, and `__init__.py`, which serves
  `frontend/` and registers the panel (in its own iframe, so its styles can't touch Home Assistant's).
- `hacs.json` – what HACS reads.

## Run it on its own

Needs Node.js 22 or newer.

```
npm install
npm run dev
```

Open http://127.0.0.1:5173 and connect with your Home Assistant's address and a long-lived access token
(Home Assistant → your profile → Security → Long-lived access tokens). Or copy `.env.example` to `.env.local`, set
`HA_URL` and `VITE_HA_TOKEN`, and the dev server connects through its own proxy. `.env.local` is never shared and
never built into the app. The dev server only listens on this computer (127.0.0.1).

## Demo home

Open http://127.0.0.1:5173/?demo to run against a pretend Home Assistant instead (`src/demo/demoHome.ts`): a small
flat with lights, sensors, a speaker, a camera picture, weather, calendars and a day of history, where switching
things works within the demo. Nothing connects to a real Home Assistant. The first visit saves three demo views in
that browser; `?demo=terminal` or `?demo=retro` opens one of them. The README's screenshots come from it.

## Build the panel

```
npm run build:panel
```

builds `ha-terminal.js` and `ha-terminal.css` into `custom_components/ha_terminal/frontend/`, which the integration
serves. Commit that folder with each release, so HACS installs a ready-to-run copy. Bump the version in
`custom_components/ha_terminal/manifest.json` and `const.py` for each release (the panel's URL carries it, so
browsers fetch the new build).

To try a change in Home Assistant, copy `custom_components/ha_terminal` into your Home Assistant's
`config/custom_components/` and restart.

## Other commands

- `npm run build` – type-check and build the standalone app into `dist/`. A build never contains a token from
  `.env.local`.
- `npm run lint` – oxlint.

## Your own starting values

Optional files in `src/config.local/` (ignored by git) take the place of the examples in `src/config/`, file by file.

## Ground rules

- Everything comes from what Home Assistant reports: no entity ids, names or houses built in.
- It reads state, and only calls the everyday services for devices the user allowed in Settings → Permissions.
  Every action confirms with a toast.
- It never changes the Home Assistant setup. The only thing it writes is the user's own setup, to Home Assistant's
  per-user storage, when Sync is on.
