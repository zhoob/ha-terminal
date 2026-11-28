// True inside a card's live preview (the card window), so a card shows itself as it really looks there,
// not its edit-mode editor (an entities card switches to its editor while the page is being edited).
import { createContext } from 'react'

export const InPreview = createContext(false)
