// The events log card's own options in the card window (user 2026-11-19), in the same style as the other cards:
// which log this card shows (or a new one just for it), then that log's settings right here: name, where its
// changes come from, which types, what it hides. The same editor as Settings → Events logs (LogFields), so a log
// is edited the same way wherever you are; if other places show the same log, it says so.
import { Plus } from 'lucide-react'
import { CardSection } from './CardSection'
import { ScrollText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useShownIn } from './eventsShown'
import { LogFields } from './EventsSettings'
import { logById, useEvents } from './eventsStore'
import { ui } from './settingsUi'
import { useTabs, type Tab, type TabView } from './tabs'

const label = ui.label

export function EventsCardSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const st = useTabs()
  const logs = useEvents((s) => s.logs)
  const want = view.line.trim().split(/\s+/).slice(1).join(' ').toLowerCase()
  const log = logById(logs, logs.find((l) => l.id === want || l.name.toLowerCase() === want)?.id)
  const isFirst = log?.id === logs[0]?.id
  const where = useShownIn(log, isFirst)
  if (!log) return null
  const others = where.length - 1
  const show = (id: string) => st.setViewLine(tab.id, view.id, `events ${id}`)

  return (
    <CardSection icon={ScrollText} title="Events log options" help="Which log this card shows, and what that log watches.">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <span className={label}>This card shows</span>
          <div className="flex flex-wrap items-center gap-2">
            <select value={log.id} onChange={(e) => show(e.target.value)} aria-label="Which events log" className={cn(ui.select, 'h-10 w-56')}>
              {logs.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            <button type="button" className={ui.btn} onClick={() => show(useEvents.getState().add({ name: `${view.title?.trim() || 'events'} ${logs.length + 1}`.toLowerCase() }))}>
              <Plus className="size-3.5" /> A new log just for this card
            </button>
          </div>
          <span className={ui.hint}>
            {others > 0 ? `This log is also shown in ${others} other place${others === 1 ? '' : 's'}: changes below show there too.` : 'Changes below are saved to this log straight away.'}
          </span>
        </div>
        <LogFields log={log} />
      </div>
    </CardSection>
  )
}
