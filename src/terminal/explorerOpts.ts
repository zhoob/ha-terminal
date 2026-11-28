// The Explorer card's options (user 2026-11-19: "the folder tree thing in VS Code"), set in its card window and
// saved on the card (opts.tree).

export type ExplorerOpts = {
  /** Folders by area (default) or by kind of thing (domain). */
  group?: 'domain'
  /** Devices as folders inside an area (default on). */
  devices?: boolean
  /** Each entity's state on the right (default on). */
  states?: boolean
  /** Also settings and diagnostic entities (default left out, like HA's own lists). */
  extras?: boolean
  /** Folders open when it first shows (default: all closed). */
  open?: boolean
}
