// Breadcrumbs (user 2026-11-20, IDE idea 2): which card you last pointed at or clicked, and whether the bar shows.
import { create } from 'zustand'

export type Crumb = { tab: string; id: string; where: string; name: string }

const BOOT_KEY = 'ha-terminal-bootlog'
const shown = (k: string) => {
  try {
    return localStorage.getItem(k) !== 'off'
  } catch {
    return true
  }
}
const save = (k: string, on: boolean) => {
  try {
    localStorage.setItem(k, on ? 'on' : 'off')
  } catch {
    /* this browser only */
  }
}

/** The card the breadcrumbs follow, and the start-up log's switch (breadcrumbs and minimap are per view: Tab.noCrumbs / noMinimap). */
export const useCrumbs = create<{ at: Crumb | null; boot: boolean; set: (c: Crumb | null) => void; setBoot: (on: boolean) => void }>((set) => ({
  at: null,
  boot: shown(BOOT_KEY),
  set: (at) => set({ at }),
  setBoot: (boot) => (save(BOOT_KEY, boot), set({ boot })),
}))

/** The card element under an event, as a crumb (cards carry data-card / data-where / data-title). */
export function crumbFrom(target: EventTarget | null, tab: string): Crumb | null {
  const el = (target as HTMLElement | null)?.closest?.('[data-card]') as HTMLElement | null
  if (!el?.dataset.card) return null
  return { tab, id: el.dataset.card, where: el.dataset.where ?? 'page', name: el.dataset.title ?? '' }
}

/** Bring a card into view and flash its outline, so you can see which one the breadcrumb means. */
export function flashCard(id: string) {
  const el = document.querySelector(`[data-card="${CSS.escape(id)}"]`) as HTMLElement | null
  if (!el) return
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  el.animate([{ boxShadow: '0 0 0 2px var(--t-cyan)' }, { boxShadow: '0 0 0 2px transparent' }], { duration: 1100, easing: 'ease-out' })
}
