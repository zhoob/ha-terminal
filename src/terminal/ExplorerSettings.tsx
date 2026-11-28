// The Explorer card's own options in the card window (user 2026-11-19), in the same style as the other cards:
// folders by area or by kind, devices as folders, states on the right, settings / diagnostic entities, and
// whether folders start open.
import { Switch } from './Switch'
import { ui } from './settingsUi'
import { CardSection } from './CardSection'
import { FolderTree } from 'lucide-react'
import { cardOpts } from './cardOpts'
import type { ExplorerOpts } from './explorerOpts'
import type { Tab, TabView } from './tabs'

const label = ui.label
const seg = ui.seg

export function ExplorerSettings({ tab, view }: { tab: Tab; view: TabView }) {
  const { set } = cardOpts(tab, view, 'tree')
  const o: ExplorerOpts = view.opts?.tree ?? {}
  const byDomain = o.group === 'domain'
  const sw = (on: boolean, text: string, hint: string, flip: () => void) => <Switch on={on} label={text} hint={hint} onFlip={flip} />
  return (
    <CardSection icon={FolderTree} title="Explorer options" help="How the folders are made and what each row shows.">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <span className={label}>Folders</span>
          <span role="radiogroup" aria-label="Folders" className="inline-flex w-fit rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border-strong)] p-0.5">
            <button type="button" role="radio" aria-checked={!byDomain} onClick={() => set({ group: undefined })} className={seg(!byDomain)}>
              By area
            </button>
            <button type="button" role="radio" aria-checked={byDomain} onClick={() => set({ group: 'domain' })} className={seg(byDomain)}>
              By kind
            </button>
          </span>
          <span className={ui.hint}>{byDomain ? 'One folder per kind of thing: light, sensor, switch…' : 'One folder per Home Assistant area, with anything without an area under “No area”.'}</span>
        </div>
        <div className="flex flex-col gap-2">
          {!byDomain && sw(o.devices !== false, 'Devices as folders', 'Inside each area, a folder per device holding its entities.', () => set({ devices: o.devices === false ? undefined : false }))}
          {sw(o.states !== false, 'States on the right', 'Each entity’s live state, in its colour.', () => set({ states: o.states === false ? undefined : false }))}
          {sw(!!o.extras, 'Settings and diagnostic entities', 'Usually left out, like Home Assistant’s own lists.', () => set({ extras: o.extras ? undefined : true }))}
          {sw(!!o.open, 'Folders start open', 'Otherwise they start closed; open them with the chevrons.', () => set({ open: o.open ? undefined : true }))}
        </div>
      </div>
    </CardSection>
  )
}
