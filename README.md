# HA Terminal

A dashboard for [Home Assistant](https://www.home-assistant.io/) that looks and works like a modern terminal and
code editor: type commands, build views of cards and docks, and switch lights and devices, all from one screen.
It reads everything from your own Home Assistant; nothing is set up for a particular house.

## Run it

1. Install [Node.js](https://nodejs.org/) 22 or newer, then in this folder:
   ```
   npm install
   npm run dev
   ```
2. Open http://127.0.0.1:5173 and connect: your Home Assistant's address and a long-lived access token
   (Home Assistant → your profile → Security → Long-lived access tokens).

Or copy `.env.example` to `.env.local`, fill in `HA_URL` and `VITE_HA_TOKEN`, and the dev server connects for
you through its own proxy. `.env.local` is never shared and never built into the app.

`npm run build` makes a static site in `dist/` that you can serve yourself. A built site never contains the
token from `.env.local`; people connect with their own address and token instead.

## Good to know

- **Permissions are a convenience, not security.** Settings → Permissions decides which devices this dashboard's
  buttons may control. Anyone who has your token can still control everything in Home Assistant, so treat the
  token like a password.
- **Your token stays in your browser.** It's kept in the browser's local storage and sent only to your Home
  Assistant. Clearing the site's data forgets it.
- **Sync** (Settings → Sync & backup) keeps your setup in Home Assistant's own per-user storage, so every screen
  you sign in on matches. It writes nothing else to Home Assistant.
- The dev server only listens on this computer (127.0.0.1).
- **Your own starting values** (optional) can go in `src/config.local/`, next to the examples in `src/config/`;
  that folder is ignored by git.

## Licence

MIT: see [LICENSE](LICENSE). Use, change and share it freely; keep the notice.
