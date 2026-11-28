// The input line: Starship-style segments, ghost-text completion, a suggestion list, Tab, ↑↓ history,
// Ctrl+R reverse search, and names clicked in the output dropped in.
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useEntityIds, useHa, useHaSelect } from '@/ha/store'
import { useNow } from '@/ha/useData'
import { cn } from '@/lib/utils'
import { COLOURS, COMMANDS, PINNABLE, find, tokenize } from './commands'
import { lastPart, useAliases } from './aliases'
import { completions, resolve, rooms, targets } from './registry'
import { T, useLastRun, usePromptInsert, usePromptPrefs } from './theme'
import { lightsOn, sourceId, useHouseSources, useLightRules, type SourceKey } from './houseSources'
import { formatValue } from './topLayout'
import { HighlightedLine } from './PromptHighlight'
import { useEvents } from './eventsStore'

type Suggestion = { value: string; hint?: string }

/** The start every value shares ("hafetch", "help", "heading" → "h"). */
function commonStart(values: string[]) {
  if (!values.length) return ''
  let out = values[0]
  for (const v of values.slice(1)) while (!v.startsWith(out)) out = out.slice(0, -1)
  return out
}

function suggest(full: string, cwd: string | null): { prefix: string; list: Suggestion[]; hint?: string } {
  // In a chain, complete the part being typed (after the last ; && ||).
  const line = lastPart(full)
  const words = tokenize(line)
  const fresh = line.endsWith(' ') || line === ''
  const index = fresh ? words.length : words.length - 1
  const prefix = fresh ? '' : (words[words.length - 1] ?? '')

  let pool: Suggestion[] = []
  let hint: string | undefined
  if (index === 0) {
    const aliases = useAliases.getState().aliases
    pool = [...Object.entries(aliases).map(([n, l]) => ({ value: n, hint: `alias · ${l}` })), ...COMMANDS.filter((c) => !(c.name in aliases)).map((c) => ({ value: c.name, hint: c.summary }))]
  } else {
    const cmd = find(words[0])
    // `pin <command> …`: past the command name, complete as that command would (pin cam hd).
    if (cmd?.name === 'pin' && index >= 2) return suggest(line.replace(/^\s*\S+\s+/, ''), cwd)
    const spec = cmd?.args[index - 1]
    if (!spec) return { prefix, list: [] }
    // `colour`: only lights that can change colour, then only the colours that light can do.
    if (cmd.name === 'colour') {
      const ents = useHa.getState().entities
      const can = (entity: string) => {
        const modes = (ents[entity]?.attributes.supported_color_modes as string[] | undefined) ?? []
        return { hs: modes.some((m) => ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'].includes(m)), temp: modes.includes('color_temp') }
      }
      if (index === 1) {
        pool = targets
          .filter((t) => (t.kind === 'light' || t.kind === 'group') && (can(t.entity).hs || can(t.entity).temp))
          .flatMap((t) => (cwd && t.path.startsWith(`${cwd}/`) ? [t.path.slice(cwd.length + 1), t.path] : [t.path]))
          .map((v) => ({ value: v }))
      } else if (index === 2) {
        const t = resolve(words[1] ?? '', cwd, ['light', 'group'])[0]
        const c = t ? can(t.entity) : { hs: false, temp: false }
        if (!c.hs && !c.temp) return { prefix, list: [], hint: t ? `${t.path} can't change colour` : undefined }
        pool = Object.entries(COLOURS)
          .filter(([, v]) => (v.kelvin ? c.temp : c.hs))
          .map(([k, v]) => ({ value: k, hint: v.kelvin ? `${v.kelvin} K` : 'colour' }))
        if (c.hs) pool.push({ value: '#', hint: 'any colour as #rrggbb' })
      }
      const pre = prefix.toLowerCase()
      return { prefix, list: [...pool.filter((s) => s.value.startsWith(pre)), ...(pre ? pool.filter((s) => !s.value.startsWith(pre) && s.value.includes(pre)) : [])].slice(0, 9) }
    }
    if (spec.kind === 'target') pool = [...(spec.extra ?? []), ...new Set(completions(cwd, spec.kinds))].map((v) => ({ value: v }))
    else if (spec.kind === 'room') pool = [...rooms.map((r) => ({ value: r.slug, hint: r.title })), { value: '..', hint: 'back to ~' }]
    else if (spec.kind === 'enum' && cmd.name === 'events') pool = useEvents.getState().logs.map((l) => ({ value: l.id, hint: l.name }))
    else if (spec.kind === 'enum')
      pool = (cmd.name === 'help' ? COMMANDS.map((c) => c.name) : cmd.name === 'pin' ? PINNABLE : cmd.name === 'unalias' || cmd.name === 'alias' ? [...Object.keys(useAliases.getState().aliases), ...(cmd.name === 'unalias' ? ['-a'] : [])] : spec.values).map((v) => ({ value: v }))
    else if (spec.kind === 'entity') {
      // Entity ids (of the right kind), each with its name; ones already on the line aren't offered again.
      const ents = useHa.getState().entities
      const used = new Set(words.slice(1))
      const pre = prefix.toLowerCase()
      const list = Object.values(ents)
        .filter((e) => (!spec.domains || spec.domains.includes(e.entity_id.split('.')[0])) && !used.has(e.entity_id))
        .filter((e) => !pre || e.entity_id.includes(pre) || String(e.attributes.friendly_name ?? '').toLowerCase().includes(pre))
        .map((e) => ({ value: e.entity_id, hint: String(e.attributes.friendly_name ?? '') }))
      return { prefix, list: [...list.filter((s) => s.value.startsWith(pre)), ...list.filter((s) => !s.value.startsWith(pre))].slice(0, 7), hint: list.length ? undefined : spec.hint }
    } else {
      // Numbers: the usual values on Tab (dim: also how bright it is now).
      hint = spec.hint
      pool = (spec.presets ?? []).map((x) => ({ value: x.v, hint: x.hint }))
      if (cmd.name === 'dim') {
        const t = resolve(words[1] ?? '', cwd, ['light', 'group'])[0]
        const e = t ? useHa.getState().entities[t.entity] : undefined
        if (e) hint = e.state === 'on' ? `now ${Math.round(((e.attributes.brightness as number | undefined) ?? 255) / 2.55)}%` : 'now off'
      }
    }
  }
  const p = prefix.toLowerCase()
  const starts = pool.filter((s) => s.value.startsWith(p))
  const contains = p ? pool.filter((s) => !s.value.startsWith(p) && s.value.replace(/[-/]/g, '').includes(p.replace(/[-/]/g, ''))) : []
  return { prefix, list: [...starts, ...contains].slice(0, 7), hint }
}

type Props = {
  cwd: string | null
  history: string[]
  onRun: (line: string) => void
  onClear: () => void
  /** Ctrl+C: cancel running chains. Returns true if something was cancelled. */
  onCancel: () => boolean
}

// ---------------------------------------------------------------- prompt segments (Starship-style)

type Seg = { key: string; text: string; tone?: string }

/** A short name for a prompt segment: long names keep their last two words ("Acme IR Fan Fan Temperature" → "fan temperature"). */
const segName = (n: string) => (n.length <= 18 ? n : n.split(/\s+/).slice(-2).join(' ')).toLowerCase()

function useSegments(cwd: string | null): Seg[] {
  const segments = usePromptPrefs((s) => s.segments)
  const status = useHa((s) => s.status)
  const last = useLastRun()
  const picks = useHouseSources((s) => s.picks)
  const doorName = useHouseSources((s) => s.doorName)
  const now = useNow(segments.includes('time') ? 15_000 : 3_600_000)
  // Redraw when the light rules load or change (they arrive just after start-up).
  useLightRules((s) => s)
  // Worked out from the entities inside the selector: the prompt redraws only when a segment's text changes.
  return useHaSelect((entities) => {
  const src = (k: SourceKey) => {
    const id = sourceId(k, entities, picks)
    return id ? entities[id] : undefined
  }
  const out: Seg[] = [{ key: 'cwd', text: cwd ? `~/${cwd}` : '~', tone: T.violet }]
  for (const id of segments) {
    if (id === 'status' && last.ok !== null) {
      out.push({ key: id, text: `${last.ok ? '✓' : '✗'}${last.ms >= 1000 ? ` ${(last.ms / 1000).toFixed(1)}s` : ''}`, tone: last.ok ? T.green : T.red })
    } else if (id === 'time') {
      out.push({ key: id, text: new Date(now).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false }), tone: T.muted })
    } else if (id === 'lights') {
      const n = lightsOn(entities)
      out.push({ key: id, text: `◐ ${n} on`, tone: n ? T.amber : T.dim })
    } else if (id === 'door') {
      const door = src('door')
      if (door) {
        const open = door.state === 'on'
        out.push({ key: id, text: `${doorName} ${door.state === 'unavailable' ? 'offline' : open ? 'open' : 'closed'}`, tone: open ? T.amber : T.muted })
      }
    } else if (id === 'weather') {
      const w = src('weather')
      if (w) out.push({ key: id, text: `${Math.round(w.attributes.temperature as number)}° ${w.state}`, tone: T.cyan })
    } else if (id === 'temp') {
      const t = Number(src('temperature')?.state)
      const h = Number(src('humidity')?.state)
      if (Number.isFinite(t) || Number.isFinite(h)) out.push({ key: id, text: [Number.isFinite(t) && `${t.toFixed(1)}°`, Number.isFinite(h) && `${Math.round(h)}%`].filter(Boolean).join(' '), tone: T.pink })
    } else if (id.startsWith('entity:')) {
      const e = entities[id.slice(7)]
      if (e) out.push({ key: id, text: `${segName(String(e.attributes.friendly_name ?? id.slice(7)))} ${formatValue(e).text}`, tone: formatValue(e).tone })
    } else if (id === 'link' && status !== 'connected') {
      out.push({ key: id, text: `⚠ ${status}`, tone: T.red })
    }
  }
  return out
  })
}

/** The segments before the symbol, in the chosen style. */
export function PromptBar({ cwd }: { cwd: string | null }) {
  const style = usePromptPrefs((s) => s.style)
  const segs = useSegments(cwd)
  if (style === 'powerline') {
    return (
      <span className="flex shrink-0 items-stretch">
        {segs.map((s, i) => (
          <span
            key={s.key}
            className={cn(i === 0 ? 'bg-[var(--t-seg)] text-[var(--t-seg-text)]' : cn('bg-[var(--t-border-strong)]', s.tone), 'py-px pr-3 pl-2', i > 0 && '-ml-1.5 pl-3')}
            style={{ clipPath: 'polygon(0 0, calc(100% - 7px) 0, 100% 50%, calc(100% - 7px) 100%, 0 100%, 7px 50%)', ...(i === 0 ? { clipPath: 'polygon(0 0, calc(100% - 7px) 0, 100% 50%, calc(100% - 7px) 100%, 0 100%)' } : {}) }}
          >
            {s.text}
          </span>
        ))}
      </span>
    )
  }
  return (
    <span className="flex shrink-0 items-center gap-2">
      {segs.map((s, i) => (
        <span key={s.key} className="flex items-center gap-2">
          {i > 0 && style === 'plain' && <span className={T.dim}>·</span>}
          <span className={style === 'minimal' && i > 0 ? T.dim : s.tone}>{s.text}</span>
        </span>
      ))}
    </span>
  )
}

// ---------------------------------------------------------------- the input

export const Prompt = forwardRef<HTMLInputElement, Props>(function Prompt({ cwd, history, onRun, onClear, onCancel }, ref) {
  const [line, setLine] = useState('')
  const [sel, setSel] = useState(0)
  // Stepping through the suggestions with Tab (zsh-style menu): Enter then takes the highlighted one.
  const [cycling, setCycling] = useState(false)
  const [hist, setHist] = useState<number | null>(null)
  const [open, setOpen] = useState(true)
  /** Ctrl+R: the query (null = not searching) and which match is picked. */
  const [search, setSearch] = useState<string | null>(null)
  const [pick, setPick] = useState(0)
  const symbol = usePromptPrefs((s) => s.symbol)
  const twoLine = usePromptPrefs((s) => s.twoLine)
  const input = useRef<HTMLInputElement>(null)
  useImperativeHandle(ref, () => input.current!, [])
  // Syntax highlighting: what you type is drawn coloured behind the input; these keep it lined up.
  // Only which entities exist (the highlighter marks known ids): changes when entities are added or removed.
  const ids = useEntityIds()
  const entities = useMemo(() => Object.fromEntries(ids.map((id) => [id, true])), [ids])
  const aliasMap = useAliases((s) => s.aliases)
  const overlay = useRef<HTMLDivElement>(null)
  const followScroll = () => {
    if (overlay.current && input.current) overlay.current.style.transform = `translateX(${-input.current.scrollLeft}px)`
  }
  useEffect(() => {
    requestAnimationFrame(followScroll)
  })
  /** Where to put the caret after the next render (set when a clicked name is inserted). */
  const caret = useRef<number | null>(null)
  useEffect(() => {
    if (caret.current === null || !input.current) return
    const at = caret.current
    caret.current = null
    input.current.focus()
    input.current.setSelectionRange(at, at)
  }, [line])

  // A name clicked in the output: append it, or on an empty line put it after the caret so you type the verb first.
  useEffect(
    () =>
      usePromptInsert.subscribe((s, prev) => {
        if (s.searchN !== prev.searchN) {
          input.current?.focus()
          setSearch('')
          setPick(0)
          return
        }
        if (s.n === prev.n) return
        setSearch(null)
        if (s.replace) {
          caret.current = s.text.length
          setLine(s.text)
          setOpen(true)
          return
        }
        setLine((cur) => {
          const empty = cur.trim() === ''
          const next = empty ? ` ${s.text} ` : `${cur}${cur.endsWith(' ') ? '' : ' '}${s.text} `
          caret.current = empty ? 0 : next.length
          return next
        })
        setOpen(true)
      }),
    [],
  )

  const matches = useMemo(() => {
    if (search === null) return []
    const q = search.toLowerCase()
    const seen = new Set<string>()
    const out: string[] = []
    for (let i = history.length - 1; i >= 0; i--) {
      const h = history[i]
      if (!seen.has(h) && h.toLowerCase().includes(q)) {
        seen.add(h)
        out.push(h)
      }
    }
    return out.slice(0, 50)
  }, [search, history])
  const picked = matches[Math.min(pick, matches.length - 1)]

  const { prefix, list, hint } = useMemo(() => suggest(line, cwd), [line, cwd])
  const showList = search === null && open && line.length > 0 && list.length > 0 && !(list.length === 1 && list[0].value === prefix)
  const tabMode = usePromptPrefs((s) => s.tab)
  // Whether a suggestion is highlighted: always in editor mode; in shell mode only once you've pressed Tab or an arrow.
  const picking = tabMode === 'editor' || cycling
  const top = list[Math.min(sel, list.length - 1)]
  const ghost = top && top.value.startsWith(prefix.toLowerCase()) && prefix.length > 0 ? top.value.slice(prefix.length) : ''

  function accept(s: Suggestion) {
    const head = line.endsWith(' ') || line === '' ? line : line.slice(0, line.length - prefix.length)
    setLine(`${head}${s.value} `)
    setSel(0)
    setCycling(false)
  }

  function endSearch(keep?: string) {
    setSearch(null)
    setPick(0)
    if (keep !== undefined) setLine(keep)
  }

  function searchKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'r' && e.ctrlKey) {
      e.preventDefault()
      setPick((p) => Math.min(matches.length - 1, p + 1))
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      setPick((p) => (e.key === 'ArrowUp' ? Math.min(matches.length - 1, p + 1) : Math.max(0, p - 1)))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (!picked) return
      endSearch('')
      onRun(picked)
    } else if (e.key === 'Tab' || e.key === 'ArrowRight') {
      e.preventDefault()
      endSearch(picked ?? '')
    } else if (e.key === 'Escape' || (e.key === 'g' && e.ctrlKey) || (e.key === 'c' && e.ctrlKey)) {
      e.preventDefault()
      endSearch()
    }
  }

  function key(e: KeyboardEvent<HTMLInputElement>) {
    if (search !== null) return searchKey(e)
    if (e.key === 'r' && e.ctrlKey) {
      e.preventDefault()
      setSearch('')
      setPick(0)
      return
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      if (!top) return
      // Editor (VS Code): Tab takes the highlighted suggestion.
      if (tabMode === 'editor' || !showList || list.length === 1) return accept(top)
      // Shell (zsh): the first Tab fills in what every choice shares, else highlights the first (or, with Shift,
      // the last); after that Tab steps down and Shift+Tab up, wrapping round; Enter takes the highlighted one.
      if (!cycling) {
        const shared = commonStart(list.map((s) => s.value))
        if (!e.shiftKey && shared.length > prefix.length && list.every((s) => s.value.startsWith(prefix.toLowerCase()))) {
          const head = line.endsWith(' ') || line === '' ? line : line.slice(0, line.length - prefix.length)
          setLine(`${head}${shared}`)
          setSel(0)
          return
        }
        setCycling(true)
        setSel(e.shiftKey ? list.length - 1 : 0)
        return
      }
      setSel((s) => (s + (e.shiftKey ? -1 : 1) + list.length) % list.length)
      return
    }
    if (e.key === 'ArrowRight' && ghost && e.currentTarget.selectionStart === line.length) {
      e.preventDefault()
      accept(top)
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (tabMode === 'shell' && cycling && showList && top) return accept(top)
      // Editor (VS Code): Enter takes the highlighted suggestion, as in the editor (user 2026-11-21), unless it's
      // exactly what's typed already; then Enter runs the line.
      if (tabMode === 'editor' && showList && top && top.value !== prefix.toLowerCase()) return accept(top)
      const l = line.trim()
      if (!l) return
      onRun(l)
      setLine('')
      setHist(null)
      setSel(0)
      setOpen(true)
      return
    }
    if (e.key === 'Escape') {
      setOpen(false)
      setCycling(false)
      return
    }
    // Ctrl+C: cancel running chains, or drop the line, like a shell (copying a selection still works).
    if (e.key === 'c' && e.ctrlKey && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) {
      e.preventDefault()
      if (!onCancel()) setLine('')
      return
    }
    if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault()
      onClear()
      return
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      const down = e.key === 'ArrowDown'
      // With suggestions showing: move through them (Editor mode always; Shell mode inside a word, or once you've
      // started stepping). Otherwise: history. (Editor mode used to fall through to history after a space, which
      // replaced the line and closed the list.)
      if (showList && (tabMode === 'editor' || prefix || cycling)) {
        // Shell mode starts with nothing highlighted: the first arrow highlights the first (or last) choice.
        if (tabMode === 'shell' && !cycling) setSel(down ? 0 : list.length - 1)
        else setSel((s) => (down ? Math.min(list.length - 1, s + 1) : Math.max(0, s - 1)))
        setCycling(true)
        return
      }
      if (!history.length) return
      const i = hist === null ? (down ? null : history.length - 1) : down ? hist + 1 : hist - 1
      if (i === null || i >= history.length) {
        setHist(null)
        setLine('')
      } else {
        const n = Math.max(0, i)
        setHist(n)
        setLine(history[n])
      }
      setOpen(false)
    }
  }

  const q = search ?? ''
  const marked = (h: string) => {
    const at = q ? h.toLowerCase().indexOf(q.toLowerCase()) : -1
    if (at < 0) return h
    return (
      <>
        {h.slice(0, at)}
        <span className="text-[var(--t-amber)] underline underline-offset-2">{h.slice(at, at + q.length)}</span>
        {h.slice(at + q.length)}
      </>
    )
  }

  return (
    // Above the session (its sticky command headers are z-10), so the lists never have output drawn over them.
    <div className="relative z-30">
      {search !== null && (
        <ul role="listbox" aria-label="History matches" className="absolute bottom-full left-0 z-30 mb-2 w-[min(640px,100%)] overflow-hidden rounded-[var(--t-radius)] border border-[var(--t-border-strong)] bg-[var(--t-popup)] py-1 shadow-2xl">
          {matches.length ? (
            matches
              .slice(0, 8)
              .reverse()
              .map((h) => {
                const i = matches.indexOf(h)
                return (
                  <li
                    key={h}
                    role="option"
                    aria-selected={i === pick}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      endSearch(h)
                    }}
                    className={cn('flex cursor-pointer gap-3 px-3 py-1 whitespace-pre', i === pick ? 'bg-[var(--t-sel)]' : 'hover:bg-[var(--t-hover)]')}
                  >
                    <span className={T.dim}>{i === pick ? '▸' : ' '}</span>
                    <span className={i === pick ? T.text : T.muted}>{marked(h)}</span>
                  </li>
                )
              })
          ) : (
            <li className={cn(T.dim, 'px-3 py-1')}>no match in history</li>
          )}
          <li className={cn(T.dim, 'border-t border-[var(--t-border-soft)] px-3 pt-1 text-[11px]')}>enter runs · tab edits · ctrl+r older · esc cancels</li>
        </ul>
      )}
      {showList && (
        <ul
          role="listbox"
          aria-label="Suggestions"
          className="absolute bottom-full left-0 z-30 mb-2 w-[min(560px,100%)] overflow-hidden rounded-[var(--t-radius)] border border-[var(--t-border-strong)] bg-[var(--t-popup)] py-1 shadow-2xl"
        >
          {list.map((s, i) => (
            <li
              key={s.value}
              role="option"
              aria-selected={picking && i === sel}
              onMouseDown={(e) => {
                e.preventDefault()
                accept(s)
              }}
              className={cn('flex cursor-pointer gap-4 px-3 py-1', picking && i === sel ? 'bg-[var(--t-sel)]' : 'hover:bg-[var(--t-hover)]')}
            >
              <span className={picking && i === sel ? T.cyan : T.text}>{s.value}</span>
              {s.hint && <span className={cn(T.dim, 'truncate')}>{s.hint}</span>}
            </li>
          ))}
        </ul>
      )}
      <div className="rounded-[var(--t-radius)] border border-[var(--t-border-strong)] bg-[var(--t-raised)] px-3 py-2.5 focus-within:border-[var(--t-border-hover)]">
        {twoLine && search === null && (
          <div className="mb-1">
            <PromptBar cwd={cwd} />
          </div>
        )}
        <div className="flex items-center gap-2">
          {search !== null ? (
            <span className={T.amber}>(reverse-i-search)</span>
          ) : (
            <>
              {!twoLine && <PromptBar cwd={cwd} />}
              <span className={T.green}>{symbol}</span>
            </>
          )}
          <div className="relative min-w-0 flex-1">
            {/* Behind the input: what you've typed, coloured (the input's own text is see-through), then the ghost
                completion. It moves with the input when a long line scrolls sideways. */}
            <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre text-transparent">
              <div ref={overlay}>
                {search !== null ? (
                  <>
                    {q}
                    {!q && <span className={T.dim}>type to search history</span>}
                  </>
                ) : (
                  <>
                    <HighlightedLine line={line} entities={entities} aliases={aliasMap} />
                    <span className={T.dim}>{ghost}</span>
                    {!line && <span className={T.dim}>type a command · help · tab to complete · ctrl+r searches history</span>}
                  </>
                )}
              </div>
            </div>
            <input
              ref={input}
              value={search ?? line}
              onChange={(e) => {
                if (search !== null) {
                  setSearch(e.target.value)
                  setPick(0)
                  return
                }
                setLine(e.target.value)
                setSel(0)
                setCycling(false)
                setOpen(true)
                setHist(null)
              }}
              onBlur={() => search !== null && endSearch()}
              onKeyDown={key}
              onKeyUp={followScroll}
              onClick={followScroll}
              onSelect={followScroll}
              onScroll={followScroll}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              aria-label="Command"
              className={cn('relative w-full bg-transparent caret-[var(--t-cyan)] outline-none', search !== null ? T.text : 'text-transparent selection:bg-[var(--t-sel)] selection:text-transparent')}
            />
          </div>
          {search !== null ? picked && <span className={cn(T.dim, 'hidden truncate sm:inline')}>{matches.length} match{matches.length === 1 ? '' : 'es'}</span> : hint && <span className={cn(T.dim, 'hidden sm:inline')}>{hint}</span>}
        </div>
      </div>
    </div>
  )
})
