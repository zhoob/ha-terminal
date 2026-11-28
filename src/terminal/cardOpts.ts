// One way for every card's options panel to read and save its options (user 2026-11-18: QoL #8). Panels used to
// each carry their own copy of this, and the copies were where quick edits overwrote each other. Both always read
// what's saved right now (grid, dock or inside a tabs card), so two changes in a row never lose the first.
import { useTabs, type CardOpts, type Tab, type TabView } from './tabs'

/** The card as saved right now, wherever it is: the grid, a dock, or inside a tabs card. */
export function savedCard(tabId: string, viewId: string): TabView | undefined {
  const t = useTabs.getState().tabs.find((x) => x.id === tabId)
  return t?.views.find((v) => v.id === viewId) ?? t?.panes.find((p) => p.id === viewId) ?? t?.panes.flatMap((p) => p.tabs ?? []).find((x) => x.id === viewId)
}

/**
 * A card's own options under one key (opts.glance, opts.chart…).
 * - card(): the card as saved now (its line and all its options).
 * - opts(): just these options, as saved now.
 * - set(patch): merge a change into what's saved now.
 */
export function cardOpts<K extends keyof CardOpts>(tab: Tab, view: TabView, key: K) {
  type O = NonNullable<CardOpts[K]>
  const card = () => savedCard(tab.id, view.id)
  const opts = (): O => (card()?.opts?.[key] ?? {}) as O
  const set = (patch: Partial<O>) => {
    const cur = card()
    useTabs.getState().patchView(tab.id, view.id, { opts: { ...cur?.opts, [key]: { ...opts(), ...patch } } })
  }
  return { card, opts, set }
}
