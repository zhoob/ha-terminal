// How an entities card looks (user 2026-11-19: "use the tree for the entities panel"): the usual list, or a tree
// like an editor's explorer, where each section is a folder you open and close and its entities are the files.
// And file names: "ceiling.light" (the kind as the extension). Saved per card (opts.entities); which folders
// are closed is remembered per section, everywhere that section shows.
import { createContext } from 'react'
import { create } from 'zustand'

export type EntitiesLook = {
  /** Sections as folders, entities as files inside them. */
  tree?: boolean
  /** Names as file names: ceiling.light, kettle.input_boolean. */
  files?: boolean
}

/** The look for the entities card being drawn (read by its rows for file names). */
export const DockLookCtx = createContext<EntitiesLook>({})

const KEY = 'ha-terminal-tree-closed'
const load = (): Record<string, true> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

/** Which sections are folded shut in the tree look. */
export const useTreeClosed = create<{ closed: Record<string, true>; flip: (section: string) => void }>((set, get) => ({
  closed: load(),
  flip: (section) => {
    const closed = { ...get().closed }
    if (closed[section]) delete closed[section]
    else closed[section] = true
    try {
      localStorage.setItem(KEY, JSON.stringify(closed))
    } catch {
      /* per-viewer preference only */
    }
    set({ closed })
  },
}))
