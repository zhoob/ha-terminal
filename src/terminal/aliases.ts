// Aliases and command chains, like a shell.
//   a ; b     run b after a, whatever happened
//   a && b    run b only if a worked
//   a || b    run b only if a failed
// An alias is a name for a line (which may itself be a chain): alias movie="off ceiling; dim tv-top 20".
// Aliases are saved in this browser only; nothing is stored in Home Assistant.
import { create } from 'zustand'

export type Op = ';' | '&&' | '||'
export type Step = { line: string; op: Op; via?: string }

const KEY = 'ha-terminal-aliases'
const load = (): Record<string, string> => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
const save = (a: Record<string, string>) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(a))
  } catch {
    /* per-viewer convenience only */
  }
}

export const useAliases = create<{ aliases: Record<string, string>; set: (name: string, line: string) => void; remove: (name: string) => boolean; clear: () => void }>((set, get) => ({
  aliases: load(),
  set: (name, line) => {
    const next = { ...get().aliases, [name]: line }
    save(next)
    set({ aliases: next })
  },
  remove: (name) => {
    if (!(name in get().aliases)) return false
    const next = { ...get().aliases }
    delete next[name]
    save(next)
    set({ aliases: next })
    return true
  },
  clear: () => {
    save({})
    set({ aliases: {} })
  },
}))

export const ALIAS_NAME = /^[a-z0-9][a-z0-9_-]*$/i

/** Split on ; && || outside double quotes. Empty parts are dropped. */
export function splitChain(line: string): { line: string; op: Op }[] {
  const out: { line: string; op: Op }[] = []
  let op: Op = ';'
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') quoted = !quoted
    if (!quoted) {
      const two = line.slice(i, i + 2)
      const next: Op | null = two === '&&' ? '&&' : two === '||' ? '||' : c === ';' ? ';' : null
      if (next) {
        if (cur.trim()) out.push({ line: cur.trim(), op })
        op = next
        cur = ''
        if (next !== ';') i++
        continue
      }
    }
    cur += c
  }
  if (cur.trim()) out.push({ line: cur.trim(), op })
  return out
}

/** True when the line needs the chain runner (operators, or an alias at the start of any part). */
export function isChain(line: string, aliases = useAliases.getState().aliases) {
  const parts = splitChain(line)
  return parts.length > 1 || parts.some((p) => p.line.split(/\s+/)[0].toLowerCase() in aliases)
}

/**
 * Expand aliases (an alias's extra words are appended to its last step, like a shell) into a flat list
 * of steps. The operator before an alias applies to its first step. Stops at depth 5 to catch loops.
 */
export function expand(line: string, aliases = useAliases.getState().aliases, depth = 0, via?: string): Step[] {
  if (depth > 5) throw new Error(`alias loop: ${via}`)
  const steps: Step[] = []
  for (const part of splitChain(line)) {
    const [head, ...rest] = part.line.split(/\s+/)
    const name = head.toLowerCase()
    // `alias` and `unalias` themselves are never expanded.
    if (name in aliases && name !== 'alias' && name !== 'unalias') {
      const inner = expand(aliases[name], aliases, depth + 1, name)
      if (inner.length) {
        inner[0] = { ...inner[0], op: part.op }
        if (rest.length) inner[inner.length - 1] = { ...inner[inner.length - 1], line: `${inner[inner.length - 1].line} ${rest.join(' ')}` }
      }
      steps.push(...inner.map((s) => ({ ...s, via: s.via ?? name })))
    } else steps.push({ line: part.line, op: part.op, via })
  }
  return steps
}

/** The part of the line being typed: after the last ; && || (for completion). */
export function lastPart(line: string) {
  let quoted = false
  let start = 0
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') quoted = !quoted
    if (quoted) continue
    const two = line.slice(i, i + 2)
    if (two === '&&' || two === '||') {
      start = i + 2
      i++
    } else if (c === ';') start = i + 1
  }
  return line.slice(start).replace(/^\s+/, '')
}

/** Durations for `sleep`: 30, 30s, 5m, 1h (seconds by default). */
export function parseDuration(s: string) {
  const m = /^(\d+(?:\.\d+)?)(ms|s|m|h)?$/i.exec(s.trim())
  if (!m) return null
  const n = Number(m[1])
  const unit = (m[2] ?? 's').toLowerCase()
  return n * (unit === 'ms' ? 1 : unit === 's' ? 1000 : unit === 'm' ? 60_000 : 3_600_000)
}
