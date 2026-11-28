# HA Terminal

**Your home, as a terminal.** HA Terminal is a dashboard for [Home Assistant](https://www.home-assistant.io/) that
looks and feels like a modern terminal and code editor. Build pages of live cards around a command line, switch and
dim things with a click or a typed command, and see what your home is doing at a glance.

It reads everything from your own Home Assistant, so it works with whatever you have: lights, switches, sensors,
cameras, media players, calendars, weather. There's nothing to configure to get started.

![A clean view in the macOS frame: hafetch and today's timeline in the terminal, with a media player, the weather and a glance card in a dock beside it](docs/screenshots/hero.png)

<sub>All screenshots are from the built-in demo home, not a real house. Camera picture: Adrien Olichon on
[Unsplash](https://unsplash.com/photos/3wxT_HMkxb8).</sub>

<details open>
<summary><b>More views and themes</b> (click here to fold them away)</summary>
<br>

**A dashboard view**: an entities card in the left dock, cards on the page, a camera and a health check on the right.

![A view with an entities card, weather, media player, glance, chart, calendar, camera and health check](docs/screenshots/home.png)

**The same view in light mode.** Most built-in themes have a light version.

![The home view in light mode](docs/screenshots/home-light.png)

**The macOS theme, light**, with the command line on the left and a dock of cards on the right.

![The focus view in the light macOS theme](docs/screenshots/focus-macos-light.png)

**The command line**, with an entities card on the left and a live events log on the right.

![The command line: status, hafetch and dimming a lamp](docs/screenshots/terminal.png)

**The phosphor theme** with the ASCII looks of the weather, media player and live value cards, a day timeline and
the explorer.

![The phosphor theme with ASCII cards](docs/screenshots/retro.png)

**Edit mode**: drag cards around the page, into and out of docks, and pull their edges to resize them.

![A view in edit mode, with the edit toolbar](docs/screenshots/edit.png)

**A card's settings**, with a live preview of the card as you change it.

![The media player card's settings with a live preview](docs/screenshots/card-window.png)

**The command palette** (Ctrl+Shift+P): every action, device and view by name.

![The command palette over a view](docs/screenshots/palette.png)

</details>

## How it works

HA Terminal adds a **Terminal** item to the Home Assistant sidebar. Open it and you're signed in already: it uses
your Home Assistant login.

- **It only reads, until you allow it.** Out of the box, HA Terminal can't switch anything. In Settings →
  Permissions you tick the devices it may control, and it then only uses the everyday actions for them (on/off,
  brightness and colour, play/pause, volume…). It never changes your Home Assistant setup.
- **Every change saves as you go**, and anything you remove can be undone.
- **Settings** (the gear, or Ctrl+,) holds everything that isn't a card, each page explained in plain words.

### Views, docks and cards

If you've built a Home Assistant dashboard, you already know most of this. A screen is put together like this:

```
┌──────────────────────────────────────────────────────────┐
│  home · terminal · focus · retro                 ✎  ⚙    │  views, like tabs
├──────────────────────────────────────────────────────────┤
│                        top dock                          │
├───────────┬──────────────────────────────┬───────────────┤
│           │                              │               │
│   left    │          the page            │    right      │
│   dock    │   a grid of cards, and/or    │    dock       │
│           │   the command line           │               │
│           │                              │               │
├───────────┴──────────────────────────────┴───────────────┤
│                       bottom dock                        │
├──────────────────────────────────────────────────────────┤
│  status bar                                              │
└──────────────────────────────────────────────────────────┘
```

- **Views** are the pages along the top, just like the views of a Home Assistant dashboard. Each has a name and an
  icon, and you can have as many as you like: one for the wall screen, one for your desk.
- **Cards** are the building blocks, like Home Assistant's cards, and many are the same idea with the same name:
  **Entities card**, **Glance**, **Weather**, **Calendar**, **Media player**, **Heading**. Each has its own settings
  window, like Home Assistant's card editor, with a **live preview** that changes as you do.
- **The page** is the middle of a view: a grid of cards, flowing left to right like a Home Assistant masonry view.
  A card is a quarter, a third, half, two-thirds or the full width: drag its right edge to change it, and its bottom
  edge for its height.
- **Docks** are the part Home Assistant doesn't have: columns and rows pinned to the **left, right, top or bottom**
  edge, each holding up to 6 cards stacked (headings, dividers and space don't count). Think of the sidebar in Home
  Assistant's Sidebar view, but on any edge, as many as you want. Docked cards stay put while you use the page, and
  you drag the lines between them to share out the room. A docked card can also become a **tabs card**: several cards
  in one spot, one showing at a time.
- **The command line** is optional on every view: off, filling the page, or beside or below the cards. There's one
  session, shared by every view that shows it.

**Editing works like Home Assistant's.** Press the **pencil** at the top right, where Home Assistant has "Edit
dashboard". Every card gets an **Edit card** button, and a toolbar appears at the bottom: **Add card** (to the page or
any dock), **View settings** (name, icon, the command line, docks, lock) and **Done**. Drag a card by its title to
move it on the page, into a dock or out of one.

**Tapping works like Home Assistant's too.** Tapping an entity opens its **more info** window (state, since when,
live value, today's history), like Home Assistant's more-info dialog. In a card's settings you can change that per
entity, like a `tap_action`: toggle it, run a command, or do nothing.

**Entities cards** list your things in **sections**, like the headings in Home Assistant's Entities card. Each entity
shows as a toggle, slider, button, dropdown or just its state, and can have small buttons or readings beside it (like
the features on Home Assistant's tile card). A section's heading can show readings too, such as the room's
temperature. Build one from your Home Assistant areas in one click, or by hand.

**Your setup follows you.** Turn on Sync and your views and settings are kept in Home Assistant's own per-user
storage (where it keeps your profile settings), so every screen you sign in on matches.

### Settings

Everything that isn't a card has a page in Settings:

- **Your home**: which of your entities it uses for the weather, door, indoor temperature, camera and internet speed
  ("Automatic" picks the best match), how rooms and names are found (from your Home Assistant areas), which lights
  count as lights, and your energy setup.
- **Appearance**: themes (each in dark and light, or your own saved mix), window frame, CRT and screen effects,
  colours, fonts and size, and how the command line looks.
- **Entities cards** and **Events logs**: make and edit the lists you put on cards.
- **Status bar**: what the line along the bottom shows (any entity too), and in what order.
- **Wall screen**: kiosk mode, views that rotate by themselves, and dimming when nobody's around.
- **Alerts**: get told when something happens, as a line on screen, a sound or a pop-up.
- **Shortcuts**: your own commands that run several at once.
- **Permissions**, **Connection** and **Sync & backup**.

<details>
<summary><b>Settings screenshots</b> (click here to open them)</summary>
<br>

**Appearance**: pick a theme, then change anything about it.

![Settings: Appearance, with the themes](docs/screenshots/settings-appearance.png)

**Permissions**: tick what it may control. Everything else is view-only.

![Settings: Permissions](docs/screenshots/settings-permissions.png)

**Your home**: which of your entities it uses, picked automatically unless you choose.

![Settings: Your home](docs/screenshots/settings-home.png)

**Status bar**: what shows along the bottom, with a live preview.

![Settings: Status bar](docs/screenshots/settings-statusbar.png)

**Alerts**: the built-in ones, and your own for any entity.

![Settings: Alerts](docs/screenshots/settings-alerts.png)

</details>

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

- **Command palette** (Ctrl+Shift+P or F1): every action by name, plus every device and view (Ctrl+P).- **Themes**: built-in looks (ha-shell, pop, vs code, macOS, phosphor CRT, vapor CRT), light and dark modes, your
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
