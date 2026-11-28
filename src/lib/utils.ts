import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Toast/palette name for a light in a room: "Bedroom ceiling", or the label alone if it already names the room. */
export function lightName(room: string, label = 'light') {
  if (label.toLowerCase().includes(room.toLowerCase())) return label
  // Lower-case the first letter unless it starts an acronym ("TV top", "LED strip").
  const word = /^[A-Z][a-z]/.test(label) ? label[0].toLowerCase() + label.slice(1) : label
  return `${room} ${word}`
}
