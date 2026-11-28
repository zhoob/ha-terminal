// The media player card's own options in the card window (user 2026-11-21: "a working media player"): its name,
// whether this dashboard may control it (the same switch as Settings → Permissions), and which parts show.
import { LookPicker } from './LookPicker'
import { Switch } from './Switch'
import { Music2 } from 'lucide-react'
import { isAllowed, usePermissions } from '@/ha/services'
import { useEntity } from '@/ha/store'
import { cn } from '@/lib/utils'
import { CardSection } from './CardSection'
import { cardOpts } from './cardOpts'
import { LiveInput } from './LiveInput'
import { mediaEntity, type MediaOpts } from './mediaOpts'
import { ui } from './settingsUi'
import type { Tab, TabView } from './tabs'
import { MEDIA, supports } from './topLayout'

const label = ui.label

export function MediaSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const id = mediaEntity(view.line)
  const e = useEntity(id ?? '')
  const allowed = usePermissions(() => !!id && isAllowed(id))
  const o: MediaOpts = view.opts?.media ?? {}
  const { set } = cardOpts(tab, view, 'media')
  const sw = (on: boolean, text: string, flip: () => void, note?: string) => <Switch on={on} label={text} onFlip={flip} note={note} />
  // Shown by default: a switch flips between "default" (undefined) and off.
  const part = (k: keyof Omit<MediaOpts, 'name'>, text: string, has: boolean) => sw(o[k] !== false, text, () => set({ [k]: o[k] === false ? undefined : false }), has ? undefined : 'this player doesn’t have it')
  const a = e?.attributes ?? {}

  return (
    <CardSection icon={Music2} title="Media player options" help="Its name, whether you can control it from here, and what the card shows.">
      <div className="flex flex-col gap-5">
        <LookPicker
          modern={o.look !== 'ascii'}
          onChange={(m) => set({ look: m ? undefined : 'ascii' })}
          modernHint="Cover art, round buttons and sliders."
          asciiHint="The terminal’s font and colours, [buttons] and text bars. Click or drag a bar to scrub, or focus it and use the arrow keys."
        />
        <label className="flex flex-col gap-1.5">
          <span className={label}>Name</span>
          <LiveInput value={o.name ?? ''} onValue={(v) => set({ name: v.trim() ? v : undefined })} placeholder={String(a.friendly_name ?? 'Media player')} className={cn(ui.input, 'h-10 w-full')} />
        </label>

        {id && (
          <div className="flex flex-col gap-1.5 border-t border-[var(--t-border)] pt-4">
            <span className={label}>Control</span>
            {sw(allowed, 'Allow this dashboard to control it', () => usePermissions.getState().set(id, !allowed))}
            <span className={ui.hint}>Off: the card only shows what’s playing. The same switch is in Settings → Permissions.</span>
          </div>
        )}

        <div className="flex flex-col gap-1 border-t border-[var(--t-border)] pt-4">
          <span className={cn(label, 'mb-1')}>Show</span>
          {o.look !== 'ascii' && part('art', 'Cover art', true)}
          {part('progress', 'Time bar (click or drag to jump)', true)}
          {part('volume', 'Volume and mute', supports(e, MEDIA.VOLUME_SET))}
          {part('modes', 'Shuffle and repeat', supports(e, MEDIA.SHUFFLE_SET) || supports(e, MEDIA.REPEAT_SET))}
          {part('source', 'Source picker', supports(e, MEDIA.SELECT_SOURCE) && Array.isArray(a.source_list))}
          {part('power', 'Power button', supports(e, MEDIA.TURN_ON) || supports(e, MEDIA.TURN_OFF))}
        </div>
      </div>
    </CardSection>
  )
}
