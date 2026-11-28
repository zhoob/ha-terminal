# HA Terminal

**Your home, as a terminal.** HA Terminal is a dashboard for [Home Assistant](https://www.home-assistant.io/) that
looks and feels like a modern terminal and code editor. Build pages of live cards around a command line, switch and
dim things with a click or a typed command, and see what your home is doing at a glance.

It reads everything from your own Home Assistant, so it works with whatever you have: lights, switches, sensors,
cameras, media players, calendars, weather. There's nothing to configure to get started.

![A view with an entities card, weather, media player, glance, chart, calendar, camera and health check](docs/screenshots/home.png)

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/terminal.png" alt="The command line: status, hafetch and dimming a lamp, with an entities card and live events log"><br><sub><b>The command line</b>, with docks on both sides</sub></td>
    <td width="50%"><img src="docs/screenshots/retro.png" alt="The phosphor theme with ASCII weather, media player, live values, a day timeline and the explorer"><br><sub><b>Phosphor theme</b> with the ASCII looks</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/edit.png" alt="A view in edit mode, with the edit toolbar"><br><sub><b>Edit mode</b>: drag, resize and dock cards</sub></td>
    <td width="50%"><img src="docs/screenshots/card-window.png" alt="The media player card's settings with a live preview"><br><sub><b>Card settings</b> with a live preview</sub></td>
  </tr>
</table>

<sub>Screenshots are from the built-in demo home, not a real house.</sub>

## How it works

HA Terminal adds a **Terminal** item to the Home Assistant sidebar. Open it and you're signed in already: it uses
your Home Assistant login.

- **Views** run along the top, like tabs. Each view is a page of **cards**, with optional **docks** on its left,
  right, top and bottom, and the command line wherever you want it (or not at all).
- **Press the pencil** (top right) to edit a view: drag cards to move them, pull their edges to resize them, drag
  them into a dock, and press **Edit card** to change what a card shows and how it looks. Every change saves as you
  go, and anything you remove can be undone.
- **Settings** (the gear, or Ctrl+,) holds everything else: looks, the status bar, alerts, permissions and more,
  each page explained in plain words.
- **It only reads, until you allow it.** Out of the box, HA Terminal can't switch anything. In Settings →
  Permissions you tick the devices it may control, and it then only uses the everyday actions for them (on/off,
  brightness and colour, play/pause, volume…). It never changes your Home Assistant setup.

## Cards

| Card | What it shows |
| --- | --- |
| **Entities card** | Your devices and sensors in sections, as rows, sliders, toggles, buttons or dropdowns. List or folder-tree look. |
| **Glance** | A row of things at a glance: name, icon and state for each. |
| **Camera** | A live camera picture. Tap to enlarge; optional heads-up display with readings over the picture. |
| **Media player** | What's playing, with cover art, a time bar you can scrub, play/pause, skip, volume, shuffle, repeat and source. Modern or ASCII look. |
| **Weather** | Now and the days or hours ahead, as a list or columns. Modern or ASCII look. |
| **Calendar** | Upcoming events from your calendars, as a list or an agenda. |
| **Chart** | Sensors over time as lines, bars or a sparkline. |
| **Live value** | One reading, big and live, with its recent trend. Modern or ASCII look. |
| **Day timeline** | Today as a timeline: when lights were on, doors opened, readings rose and fell. |
| **History log** | When one thing changed, and for how long. |
| **Events log** | Changes as they happen, from the things you choose. |
| **Alert feed** | Your recent alerts. |
| **Health check** | Offline devices, low batteries, updates waiting, backups, disk space and network, in one place. Or just the **problems**. |
| **Power use** | What's using electricity now, and what today cost (from your energy sensors). |
| **Explorer** | Your home as a folder tree: areas, devices and their entities. |
| **Section heading** | A title or a divider line between cards. |
| **Space** | Empty room between cards, any size. |

Any docked card can also become a **tabs card**, holding several cards that show one at a time.

## The command line

Type to control and explore your home. Tab completes as you go, ↑↓ goes through your history, and Ctrl+R searches it.

```
status                      what's on, open and running right now
cd living                   go into a room (ls lists what's there)
on ceiling · off ceiling    switch a light or device
dim ceiling 40              set the brightness (or +10, -10)
colour ceiling warm         change a light's colour
scene relax                 run a scene
watch outside-temp          one value, live
log front-door              when it changed today
history                     today as a timeline
cam · weather · cal         a camera, the forecast, your calendar
doctor                      a health check of your Home Assistant
top                         what's changing most right now
help                        everything, grouped
```

Chain commands with `;`, `&&` and `||`, wait with `sleep 10m`, and save your own shortcuts with
`alias movie="off ceiling; dim tv 20"`. Anything a command shows can be pinned above the session or added to the
view as a card.

## Also in the box

- **Command palette** (Ctrl+Shift+P or F1): every action by name, plus every device and view (Ctrl+P).
  ![The command palette over a view](docs/screenshots/palette.png)
- **Themes**: built-in looks (ha-shell, pop, vs code, macOS, phosphor CRT, vapor CRT), light and dark modes, your
  own colours and fonts, and saved themes of your own. An optional CRT layer adds scanlines, glow and curved glass.
- **Status bar** along the bottom: connection, weather, door, lights on, a clock, problems, or any entity you like.
- **Alerts** for the things you care about (a door opens, a value crosses a line, something goes offline), shown in
  the session, as a sound or a pop-up.
- **Wall screen**: kiosk mode, views that rotate by themselves, and dimming when nobody's around (it can use a motion
  sensor).
- **The same setup on every screen**: Sync keeps your views and settings in Home Assistant's own per-user storage,
  so every device you sign in on matches. You can also save your setup to a file and load it elsewhere.
- **Breadcrumbs, a minimap and a problems panel**, like a code editor.

## Install

You need [HACS](https://hacs.xyz/) (the Home Assistant Community Store).

1. In Home Assistant, open **HACS**, then the **⋮** menu (top right) → **Custom repositories**.
2. Paste `https://github.com/zhoob/ha-terminal`, choose the type **Integration**, and press **Add**.
3. Search HACS for **HA Terminal**, open it and press **Download**.
4. Restart Home Assistant (**Settings → System → Restart**).
5. Go to **Settings → Devices & services → Add integration**, search for **HA Terminal** and add it.

**Terminal** now appears in the sidebar. To update, use HACS as for anything else. To remove it, delete the
integration in Settings → Devices & services, then remove it in HACS.

## Good to know

- **Permissions are a convenience, not security.** They decide what the dashboard's buttons do. Anyone who can sign
  in to your Home Assistant can still control everything there.
- **It writes almost nothing to Home Assistant.** Apart from the devices you allow it to control, the only thing it
  saves there is your own Terminal setup (when Sync is on), in Home Assistant's per-user storage.
- **Your setup lives in your browser** until you turn on Sync or save it to a file. Clearing the browser's data
  for Home Assistant clears it.

## Licence

MIT: see [LICENSE](LICENSE). Use it, change it and share it freely; keep the notice.

Want to build it yourself or help out? See [DEVELOPING.md](DEVELOPING.md).
