// Where a card's content is set to sit across its card (Position: left / centre / right), for cards that lay
// themselves out to match (user 2026-11-21: the media card in a narrow dock fills the width, so moving the block
// does nothing; it centres its own rows instead). Provided by Positioned.
import { createContext, useContext } from 'react'

export type ContentAlign = 'start' | 'center' | 'end'
export const ContentAlignContext = createContext<ContentAlign>('start')
export const useContentAlign = () => useContext(ContentAlignContext)
