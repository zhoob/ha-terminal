// The page registers two runners here. `run` runs a look-only command the way a card on a page does (card
// previews use it). `act` runs a real command exactly as if typed in the terminal (a card's tap action):
// approved services only, with the usual toast, and a block in the session.
import type { ReactNode } from 'react'
import { create } from 'zustand'

type Out = { ok: boolean; out?: ReactNode }
export const useViewRunner = create<{ run: ((line: string) => Promise<Out>) | null; act: ((line: string) => void) | null }>(() => ({ run: null, act: null }))
