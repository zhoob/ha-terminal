// A settings page as one scroll with a sticky jump bar (user 2026-11-21: "sticky tabs is the way forward… apply
// this to all settings pages"). Every section is stacked (always open); the bar across the top lists them, a name
// scrolls to its section, and the name of the section you're reading lights up as you scroll. The bar's height is
// put on the page as --jump-h, so anything else pinned inside (a preview, `.t-under-jump`) sits just below the bar
// instead of sliding under it.
import type { LucideIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { CardSection } from './CardSection'

export type JumpSection = { id: string; label: string; icon: LucideIcon; title: string; help?: ReactNode; body: ReactNode }

/** page: a short id for the page (sections are #<page>-<id>); focus: a section to open at; top: shown above the bar. */
export function JumpPage({ page, sections, focus, top }: { page: string; sections: JumpSection[]; focus?: string; top?: ReactNode }) {
  const first = sections[0]?.id ?? ''
  const [seen, setSeen] = useState(focus && sections.some((s) => s.id === focus) ? focus : first)
  const wrap = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const sectionEl = (id: string) => document.getElementById(`${page}-${id}`)

  // The bar's height, for anything else pinned inside the page.
  useLayoutEffect(() => {
    const b = bar.current
    if (!b) return
    const put = () => wrap.current?.style.setProperty('--jump-h', `${b.offsetHeight}px`)
    put()
    const ro = new ResizeObserver(put)
    ro.observe(b)
    return () => ro.disconnect()
  }, [])

  // Open at the section asked for; then light up the section you're reading: the last one whose top has passed
  // just under the bar (the first at the very top, the last at the very bottom), checked once per frame.
  useEffect(() => {
    if (focus && focus !== first) sectionEl(focus)?.scrollIntoView({ block: 'start' })
    const root = wrap.current?.closest('.overflow-y-auto')
    if (!root) return
    let frame = 0
    const check = () => {
      frame = 0
      const line = root.getBoundingClientRect().top + (bar.current?.offsetHeight ?? 48) + 90
      let at = first
      for (const s of sections) {
        const el = sectionEl(s.id)
        if (el && el.getBoundingClientRect().top <= line) at = s.id
      }
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) at = sections[sections.length - 1]?.id ?? at
      setSeen(at)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check)
    }
    root.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      root.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
    // sections are rebuilt every render; their ids are what matter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, focus, sections.map((s) => s.id).join()])

  const jump = (id: string) => {
    setSeen(id)
    sectionEl(id)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  return (
    <div ref={wrap} className="t-jump flex flex-col gap-4">
      {top}
      <div ref={bar} className="sticky -top-10 z-20 -mx-1 border-b border-[var(--t-border-strong)] bg-[var(--t-pane)] px-1 pt-1">
        <nav aria-label="Sections on this page" className="flex min-w-0 gap-0.5 overflow-x-auto [scrollbar-width:none]">
          {sections.map((s) => {
            const on = s.id === seen
            return (
              <button
                key={s.id}
                type="button"
                aria-current={on ? 'location' : undefined}
                onClick={() => jump(s.id)}
                className={cn(
                  't-tab -mb-px flex shrink-0 items-center gap-2 rounded-t-[calc(var(--t-radius)+2px)] border-b-2 px-3 py-2.5 text-[14px] whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)] focus-visible:ring-inset @max-4xl:px-2',
                  on ? 'border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_12%,transparent)] font-semibold text-[var(--t-text)]' : 'border-transparent text-[var(--t-muted)] hover:bg-[var(--t-hover)] hover:text-[var(--t-text)]',
                )}
              >
                {/* Icons only when there's room, so all the names fit across a narrower window. */}
                <s.icon className="size-4 @max-4xl:hidden" strokeWidth={1.75} />
                {s.label}
              </button>
            )
          })}
        </nav>
      </div>
      {sections.map((s) => (
        // scroll-mt: land just below the pinned bar.
        <div key={s.id} id={`${page}-${s.id}`} className="scroll-mt-16">
          <CardSection fixed icon={s.icon} title={s.title} help={s.help}>
            {s.body}
          </CardSection>
        </div>
      ))}
    </div>
  )
}
