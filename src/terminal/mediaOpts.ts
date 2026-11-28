// The media player card's options (user 2026-11-21: "a working media player"), set in its card window and saved
// on the card (opts.media). The player stays in the line (player media_player.living_room).

export type MediaOpts = {
  /** Modern (default: cover art, round buttons, sliders) or ASCII (the terminal's font, [buttons], text bars). */
  look?: 'ascii'
  /** The name shown at the top (default: the player's name). */
  name?: string
  /** The cover art (default shown, when the player gives one). */
  art?: boolean
  /** The time bar; click or drag it to jump, when the player can (default shown). */
  progress?: boolean
  /** The volume slider and mute (default shown). */
  volume?: boolean
  /** Shuffle and repeat (default shown, when the player has them). */
  modes?: boolean
  /** The source picker (default shown, when the player has sources). */
  source?: boolean
  /** The power button (default shown, when the player can turn on and off). */
  power?: boolean
}

/** The media player in a card's line ("player media_player.x"). */
export const mediaEntity = (line: string) => line.trim().split(/\s+/).find((a) => a.startsWith('media_player.'))
