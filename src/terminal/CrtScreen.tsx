// The CRT screen overlay (crt.ts): layers fixed over the whole dashboard, never catching a tap. It sits under
// settings windows and popups (z-50 and up), so those stay plain and readable.
import { cn } from '@/lib/utils'
import { useCrt } from './crt'

export function CrtScreen() {
  const level = useCrt((s) => s.level)
  const parts = useCrt((s) => s.parts)
  const lines = useCrt((s) => s.lines)
  if (level === 'off') return null
  const vars = {
    '--crt-k': level === 'strong' ? 1.8 : 1,
    // Scanline darkness 0–100 → 0–0.75 black; period and thickness in px.
    '--crt-line-a': (lines.strength / 100) * 0.75,
    '--crt-gap': `${lines.gap}px`,
    '--crt-thick': `${Math.min(lines.thick, lines.gap - 1)}px`,
  } as React.CSSProperties
  return (
    <div aria-hidden className="crt pointer-events-none fixed inset-0 z-[38] overflow-hidden" style={vars}>
      {parts.bloom && <div className="crt-bloom absolute inset-0" />}
      {parts.lines && <div className="crt-lines absolute inset-0" />}
      {parts.lines && lines.roll && <div className="crt-roll absolute inset-x-0 top-0 h-[28%]" />}
      {parts.flicker && <div className="crt-flicker absolute inset-0" />}
      {parts.glass && <div className={cn('crt-glass absolute inset-0')} />}
    </div>
  )
}
