// Card windows on the page (user 2026-11-16: build the dashboard from the GUI). In edit mode, "Add card"
// opens the card picker in a big window, and a card's title opens its settings (what it shows, title,
// look, width, height…) with a live preview, without going through Settings.
import { ArrowDown, ArrowUp, Copy, Layers, Plus, Trash2, Unlink, X } from 'lucide-react'
import { dockWords, useDockedName } from './dockedName'
import { useState } from 'react'
import { PanelBottom, PanelLeft, PanelRight, PanelTop, LayoutGrid } from 'lucide-react'
import type { Tab } from './tabs'
import { DOCK_SIDES, type DockSide } from './sidePanes'
import { useSubPage } from './subPageStore'
import { PageModal } from './PageModal'
import { LayoutMap } from './LayoutMap'
import { PanesEditor } from './PanesSettings'
import { ViewBreadcrumbs, ViewLock, ViewNameIcon, ViewTerminal, ViewTerminalOptions } from './Workspace'
import { CardField, CardSection } from './CardSection'
import { LayoutDashboard, Lock, PanelsTopLeft, SquareTerminal, Type } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { cardLabel } from './cardLabel'
import { CardPicker, CardSettings } from './CardEditor'
import { usePageCards } from './pageCards'
import { ui } from './settingsUi'
import { useTabs } from './tabs'
import { removeWithUndo } from './viewUndo'



/** Mounted once on the page: shows whichever card window is open. */
export function PageCardDialogs() {
  const open = usePageCards((s) => s.open)
  const tabs = useTabs((s) => s.tabs)
  const st = useTabs()
  const close = () => usePageCards.getState().close()
  const push = usePageCards((s) => s.push)
  const nameOf = useDockedName()
  // A page open inside the card's options (an entity's editor): Done and Escape step back to the list instead.
  const sub = useSubPage((x) => x.page)
  if (!open) return null
  const tab = tabs.find((t) => t.id === open.tab)
  if (!tab) return null

  if (open.kind === 'add') return <AddCardWindow key={`${open.side ?? 'page'}-${open.into ?? ''}`} tab={tab} side={open.side} into={open.into} onClose={close} />

  if (open.kind === 'view') {
    return (
      <PageModal
        label={`View settings: ${tab.name}`}
        title={<>View <span className="text-[var(--t-cyan)]">{tab.name}</span></>}
        help="Its name, layout, terminal and docks. Cards themselves are changed right on the page."
        onClose={close}
        footer={
          <>
            <button type="button" className={ui.danger} disabled={tabs.length < 2} onClick={() => (removeWithUndo(`the ${tab.name} view`, () => st.remove(tab.id)), close())}>
              <Trash2 className="size-4" /> Delete view
            </button>
            <span className="flex-1" />
            <button type="button" className={ui.primary} onClick={close}>
              Done
            </button>
          </>
        }
      >
        {/* The same blocks as a card's window (user 2026-11-20: "clean up the view dialogue entirely"). */}
        <div className="flex flex-col gap-4">
          <CardSection icon={Type} title="Name & icon" help="How it shows on the views bar along the top.">
            <ViewNameIcon t={tab} />
          </CardSection>
          <CardSection icon={LayoutDashboard} title="Layout" help="A live picture of the page, and the line that shows where you are on it.">
            <CardField label="The page now">
              <div className="max-w-md">
                <LayoutMap tab={tab} />
              </div>
            </CardField>
            <ViewBreadcrumbs t={tab} />
          </CardSection>
          <CardSection icon={SquareTerminal} title="Terminal" help={tab.views.length ? 'Where you type commands: beside or below the cards, or off. Its options follow.' : 'Where you type commands: on or off (once the page has cards it can sit left, right or below them). Its options follow.'}>
            <ViewTerminal t={tab} />
            <ViewTerminalOptions t={tab} />
          </CardSection>
          <CardSection icon={PanelsTopLeft} title="Docks" help="Cards held at the edges of the page, laid out as on screen. Drag a card to reorder it or move it to another dock; click its name for its settings.">
            <PanesEditor tab={tab} />
          </CardSection>
          <CardSection icon={Lock} title="Lock" help="For a wall screen: nobody can change it on the page. The lock on the views bar unlocks it.">
            <ViewLock t={tab} />
          </CardSection>
        </div>
      </PageModal>
    )
  }

  // A card in the grid, one docked in a side column, or one tab of a tabs card.
  const nested = tab.panes.flatMap((p) => p.tabs ?? []).find((c) => c.id === open.view)
  const view = tab.views.find((v) => v.id === open.view) ?? tab.panes.find((p) => p.id === open.view) ?? nested
  if (!view) return null
  const name = view.title?.trim() || cardLabel(view.line)
  // Other views this card can be copied or moved to (locked ones only change in Settings).
  const others = tabs.filter((t) => t.id !== tab.id && !t.locked)
  const moveTo = (to: string, move: boolean) => {
    const before = useTabs.getState().tabs
    st.copyView(tab.id, view.id, to, move)
    toast(`${move ? 'Moved' : 'Copied'} ${name} to ${tabs.find((t) => t.id === to)?.name ?? to}`, { duration: 8000, action: { label: 'Undo', onClick: () => useTabs.getState().restoreTabs(before) } })
    if (move) close()
  }
  const pane = tab.panes.find((p) => p.id === open.view)
  // Which dock a docked card sits in, and turning it into a tabs card: the only dock settings, kept here.
  const dockChoice = pane && (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13.5px] font-semibold">Dock</span>
      <span role="radiogroup" aria-label={`Dock for ${name}`} className={ui.segGroup}>
        {DOCK_SIDES.map((d) => (
          <button key={d} type="button" role="radio" aria-checked={pane.side === d} onClick={() => st.updatePane(tab.id, pane.id, { side: d })} className={ui.seg(pane.side === d)}>
            {d[0].toUpperCase() + d.slice(1)}
          </button>
        ))}
      </span>
    </div>
  )

  // A tabs card: its own window, listing its cards.
  if (pane?.tabs) {
    return (
      <PageModal
        size="md"
        label={`Tabs card`}
        title="Tabs card"
        help="Several cards in one box, one showing at a time."
        onClose={close}
        footer={
          <>
            <button type="button" className={ui.btn} onClick={() => (st.splitTabsCard(tab.id, pane.id), close())}>
              <Unlink className="size-4" /> Split into cards
            </button>
            <span className="flex-1" />
            <button type="button" className={ui.danger} onClick={() => (removeWithUndo('the tabs card', () => st.removeView(tab.id, pane.id)), close())}>
              <Trash2 className="size-4" /> Remove
            </button>
            <button type="button" className={ui.primary} onClick={close}>
              Done
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-6">
          {dockChoice}
          <div className="flex flex-col gap-1.5">
            <span className="text-[13.5px] font-semibold">Tabs</span>
            <div className="flex flex-col gap-0.5 rounded-xl border border-[var(--t-border-soft)] p-1.5">
              {pane.tabs.map((c, j, all) => (
                <div key={c.id} className="flex items-center gap-1 rounded-lg py-0.5 pr-1 pl-2 hover:bg-[color-mix(in_oklab,var(--t-text)_6%,transparent)]">
                  <button type="button" onClick={() => push({ kind: 'card', tab: tab.id, view: c.id })} className="min-w-0 flex-1 truncate rounded-lg px-1 py-1.5 text-left text-[14px] outline-none hover:text-[var(--t-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
                    {nameOf(c)}
                  </button>
                  <button type="button" className={ui.icon} disabled={j === 0} onClick={() => st.moveInTabsCard(tab.id, pane.id, c.id, -1)} aria-label={`Move tab ${j + 1} earlier`}>
                    <ArrowUp className="size-4" />
                  </button>
                  <button type="button" className={ui.icon} disabled={j === all.length - 1} onClick={() => st.moveInTabsCard(tab.id, pane.id, c.id, 1)} aria-label={`Move tab ${j + 1} later`}>
                    <ArrowDown className="size-4" />
                  </button>
                  <button type="button" className={cn(ui.icon, 'hover:text-[var(--t-red)]')} onClick={() => removeWithUndo(nameOf(c), () => st.removeView(tab.id, c.id))} aria-label={`Remove tab ${j + 1}`}>
                    <X className="size-4" />
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => push({ kind: 'add', tab: tab.id, into: pane.id })} className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg px-2.5 text-[14px] text-[var(--t-muted)] outline-none hover:bg-[var(--t-hover)] hover:text-[var(--t-text)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
                <Plus className="size-4" /> Add tab
              </button>
            </div>
          </div>
        </div>
      </PageModal>
    )
  }

  const isNew = open.isNew
  // Cancelling a brand-new card takes it off the page again (it was added so you could see it while setting it up).
  const cancelNew = () => {
    st.removeView(tab.id, view.id)
    close()
  }
  return (
    <PageModal
      label={`Card settings: ${name}`}
      title={isNew ? <>New card: {name}</> : name}
      help={isNew ? 'Choose what it shows; it’s on the page already so you can see it. Cancel takes it off again.' : 'Changes show on the page straight away. Resize it by dragging its edges on the page.'}
      onClose={sub ? sub.back : isNew ? cancelNew : close}
      footer={
        sub ? (
          <>
            <span className="flex-1" />
            <button type="button" className={ui.primary} onClick={sub.back}>
              Back to {name}
            </button>
          </>
        ) : isNew ? (
          <>
            <span className="flex-1" />
            <button type="button" className={ui.btn} onClick={cancelNew}>
              Cancel
            </button>
            <button type="button" className={ui.primary} onClick={close}>
              Add card
            </button>
          </>
        ) : (
        <>
          <button type="button" className={ui.btn} disabled={!!nested} title={nested ? "use + tab on the tabs card to add another" : undefined} onClick={() => st.copyView(tab.id, view.id, tab.id)}>
            <Copy className="size-4" /> Duplicate
          </button>
          {!nested && others.length > 0 && (
            <>
              <select value="" onChange={(e) => e.target.value && moveTo(e.target.value, false)} aria-label="Copy to another view" className={ui.select}>
                <option value="">Copy to…</option>
                {others.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select value="" onChange={(e) => e.target.value && moveTo(e.target.value, true)} aria-label="Move to another view" className={ui.select}>
                <option value="">Move to…</option>
                {others.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </>
          )}
          <span className="flex-1" />
          <button type="button" className={ui.danger} onClick={() => (removeWithUndo(name, () => st.removeView(tab.id, view.id)), close())}>
            <Trash2 className="size-4" /> Remove card
          </button>
          <button type="button" className={ui.primary} onClick={close}>
            Done
          </button>
        </>
        )
      }
    >
      <CardSettings
        tab={tab}
        view={view}
        top={
          pane ? (
            <>
              {dockChoice}
              <button type="button" className={cn(ui.btn, 'self-start')} onClick={() => st.makeTabsCard(tab.id, pane.id)} title="more cards in this box, one at a time">
                <Layers className="size-4" /> Make this a tabs card
              </button>
            </>
          ) : nested ? (
            <p className={ui.hint}>This card is one tab of a tabs card.</p>
          ) : undefined
        }
      />
    </PageModal>
  )
}

/**
 * Add a card: first where it goes (the page, or one of the docks: left, right, top / bottom),
 * preset from the button you pressed and changeable here, then what kind (user 2026-11-19: it wasn't clear which
 * dock a card was going to). Adding into a tabs card skips the "where".
 */
function AddCardWindow({ tab, side, into, onClose }: { tab: Tab; side?: DockSide; into?: string; onClose: () => void }) {
  const [where, setWhere] = useState<'page' | DockSide>(side ?? 'page')
  const places = [
    { v: 'page' as const, label: 'The page', Icon: LayoutGrid },
    { v: 'left' as const, label: 'Left dock', Icon: PanelLeft },
    { v: 'right' as const, label: 'Right dock', Icon: PanelRight },
    { v: 'top' as const, label: 'Top dock', Icon: PanelTop },
    { v: 'bottom' as const, label: 'Bottom dock', Icon: PanelBottom },
  ]
  const count = (d: string) => tab.panes.filter((p) => p.side === d).length
  return (
    <PageModal
      label={`Add a card to ${tab.name}`}
      title={into ? <>Add a tab</> : where === 'page' ? <>Add a card to <span className="text-[var(--t-cyan)]">{tab.name}</span></> : <>Add a card to the <span className="text-[var(--t-cyan)]">{dockWords(where)}</span></>}
      help={into ? 'Pick a kind. You set it up in the next step, with a live preview.' : 'Where it goes, then what kind. You set it up in the next step, with a live preview.'}
      onClose={onClose}
    >
      {!into && (
        <div className="mb-5 flex flex-col gap-1.5">
          <span className={ui.label}>Put it in</span>
          <div role="radiogroup" aria-label="Where the card goes" className="flex flex-wrap gap-2">
            {places.map(({ v, label, Icon }) => {
              const n = v === 'page' ? tab.views.length : count(v)
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={where === v}
                  onClick={() => setWhere(v)}
                  className={cn('flex items-center gap-2 rounded-xl border px-3.5 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]', where === v ? 'border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_14%,transparent)] text-[var(--t-text)]' : 'border-[var(--t-border-strong)] text-[var(--t-muted)] hover:text-[var(--t-text)]')}
                >
                  <Icon className="size-5 shrink-0" strokeWidth={1.5} />
                  <span className="flex flex-col leading-tight">
                    <span className="text-[14px] font-medium">{label}</span>
                    <span className="text-[12px] text-[var(--t-muted)]">{n ? `${n} card${n === 1 ? '' : 's'}` : v === 'page' ? 'empty' : 'not there yet: starts it'}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
      <CardPicker tab={tab} side={into ? undefined : where === 'page' ? undefined : where} into={into} onCreated={(id) => usePageCards.getState().replace({ kind: 'card', tab: tab.id, view: id, isNew: true })} />
    </PageModal>
  )
}
