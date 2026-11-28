// Syntax highlighting as you type (user 2026-11-19), like an editor: commands in cyan (an unknown one gets a red
// wavy underline), entity ids green when they exist and red-underlined when they don't, numbers amber, "quoted
// text" pink, -flags dimmed, and ; && || in amber. While a word is still being typed and could become something
// real, it isn't marked wrong. Drawn behind the (see-through) input, so the caret and selection still work.
import { COMMANDS, find } from './commands'

// The chains the terminal really runs (a lone | isn't one yet, so it isn't coloured like one).
const OPS = new Set([';', '&&', '||'])
const ENTITY = /^[a-z_]+\.[a-z0-9_]+$/
const NUMBER = /^-?\d+(\.\d+)?(%|s|m|h|ms)?$/
const WAVY = 'underline decoration-wavy decoration-[var(--t-red)] decoration-from-font underline-offset-[3px]'
const TEXT = 'text-[var(--t-text)]'

/** Each piece of the line with its colour: words, spaces and operators, nothing dropped (so it lines up). */
function classify(line: string, entities: Record<string, unknown>, aliases: Record<string, string>) {
  const parts = line.match(/"[^"]*"?|'[^']*'?|\s+|&&|\|\||[;|]|[^\s;|&"']+|&/g) ?? []
  const ids = Object.keys(entities)
  const startsCommand = (w: string) =>
    COMMANDS.some((c) => c.name.startsWith(w) || c.aliases?.some((a) => a.startsWith(w))) || Object.keys(aliases).some((a) => a.startsWith(w))
  const out: { text: string; cls: string }[] = []
  let first = true
  parts.forEach((p, i) => {
    const last = i === parts.length - 1
    let cls = TEXT
    if (/^\s+$/.test(p)) cls = ''
    else if (OPS.has(p)) {
      cls = 'text-[var(--t-amber)]'
      first = true
    } else if (first) {
      first = false
      const w = p.toLowerCase()
      // Still typing it: fine as long as some command or alias starts this way.
      cls = find(p) || w in aliases ? 'text-[var(--t-cyan)]' : last && startsCommand(w) ? TEXT : `${TEXT} ${WAVY}`
    } else if (/^["']/.test(p)) cls = 'text-[var(--t-pink)]'
    else if (/^--?\w/.test(p)) cls = 'text-[var(--t-dim)]'
    else if (NUMBER.test(p)) cls = 'text-[var(--t-amber)]'
    else if (/^[a-z_]+\./.test(p)) {
      const exists = ENTITY.test(p) && !!entities[p]
      cls = exists ? 'text-[var(--t-green)]' : last && ids.some((id) => id.startsWith(p)) ? TEXT : `${TEXT} ${WAVY}`
    }
    out.push({ text: p, cls })
  })
  return out
}

export function HighlightedLine({ line, entities, aliases }: { line: string; entities: Record<string, unknown>; aliases: Record<string, string> }) {
  return (
    <>
      {classify(line, entities, aliases).map((t, i) => (
        <span key={i} className={t.cls || undefined}>
          {t.text}
        </span>
      ))}
    </>
  )
}
