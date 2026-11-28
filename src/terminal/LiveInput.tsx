// A text field that saves as you type (so previews update straight away), while keeping exactly what you
// typed even when the saved value is tidied (trimmed, lower-cased). It follows changes made elsewhere
// (another field, Undo) unless they're just this text tidied.
import { useState, type InputHTMLAttributes } from 'react'

export function LiveInput({ value, onValue, ...rest }: { value: string; onValue: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'defaultValue'>) {
  const [text, setText] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    if (value.trim().toLowerCase() !== text.trim().toLowerCase()) setText(value)
  }
  return (
    <input
      {...rest}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        onValue(e.target.value)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        rest.onKeyDown?.(e)
      }}
    />
  )
}
