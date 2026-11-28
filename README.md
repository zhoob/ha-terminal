# HA Terminal

A dashboard for [Home Assistant](https://www.home-assistant.io/) that looks and works like a modern terminal and
code editor: type commands, build views of cards and docks, and switch lights and devices, all from one screen.
It reads everything from your own Home Assistant; nothing is set up for a particular house.

## Install

You need [HACS](https://hacs.xyz/) (the Home Assistant Community Store).

1. In Home Assistant, open **HACS**, then the **⋮** menu (top right) → **Custom repositories**.
2. Paste `https://github.com/zhoob/ha-terminal`, choose the type **Integration**, and press **Add**.
3. Search HACS for **HA Terminal**, open it and press **Download**.
4. Restart Home Assistant (**Settings → System → Restart**).
5. Go to **Settings → Devices & services → Add integration**, search for **HA Terminal** and add it.

**Terminal** now appears in the sidebar. It uses your Home Assistant login, so there's nothing else to set up.
To remove it, delete the integration in Settings → Devices & services, then remove it in HACS.

## Good to know

- **It only reads, unless you allow it.** The Terminal shows your home's state. It switches, dims or plays only the
  devices you allow in its own **Settings → Permissions**, and it never changes your Home Assistant setup.
- **Permissions are a convenience, not security.** They decide what the dashboard's buttons do. Anyone who can sign
  in to your Home Assistant can still control everything there.
- **Sync** (its Settings → Sync & backup) keeps your Terminal setup in Home Assistant's own per-user storage, so
  every screen you sign in on matches. It writes nothing else to Home Assistant.

## For developers

The panel is a React app (`src/`). `npm install`, then:

- `npm run dev` runs it on its own at http://127.0.0.1:5173 with a Connect screen (address + long-lived token),
  or copy `.env.example` to `.env.local` and set `HA_URL` and `VITE_HA_TOKEN`. `.env.local` is never shared
  and never built in.
- `npm run build:panel` builds the sidebar panel into `custom_components/ha_terminal/frontend/`, which the
  integration serves. Commit that folder with each release so HACS installs a ready-to-run copy.
- Your own starting values (optional) can go in `src/config.local/`, which git ignores.

## Licence

MIT: see [LICENSE](LICENSE). Use, change and share it freely; keep the notice.
