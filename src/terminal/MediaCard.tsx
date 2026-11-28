// The media player card (user 2026-11-21: "a working media player"). What's playing with its cover, a live time
// bar you can click to jump, previous / play-pause / next, a volume slider with mute, shuffle, repeat, the source
// and power. Every control shows only when this player supports it (supported_features), and acts only when the
// player is allowed in Settings → Permissions; otherwise the card watches and says how to allow it.
import { Music2, Pause, Play, Power, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { mediaControl, mediaSet } from '@/ha/actions'
import { haBase, savedConnection } from '@/ha/savedConnection'
import { isAllowed, usePermissions } from '@/ha/services'
import { useEntity, isUnavailable } from '@/ha/store'
import { useNow } from '@/ha/useData'
import { cn } from '@/lib/utils'
import { useContentAlign } from './contentAlign'
import { Err } from './Out'
import { T, useTermSettings } from './theme'
import { AsciiSlider } from './AsciiSlider'
import { MEDIA, supports } from './topLayout'
import type { MediaOpts } from './mediaOpts'

const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s))
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const sec = String(t % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

const STATE_TONE: Record<string, string> = { playing: 'var(--t-green)', paused: 'var(--t-amber)', buffering: 'var(--t-cyan)', idle: 'var(--t-muted)', on: 'var(--t-muted)', off: 'var(--t-dim)' }

/** A slider that keeps its own value while you drag and sends it once you stop (never a call per pixel or key). */
function useCommit(value: number, send: (v: number) => void, wait = 350) {
  const [draft, setDraft] = useState<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const change = (v: number) => {
    setDraft(v)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      send(v)
      // Let the player's own value take over once it reports back.
      setTimeout(() => setDraft(null), 1500)
    }, wait)
  }
  return [draft ?? value, change] as const
}

export function MediaCard({ entity, opts = {} }: { entity?: string; opts?: MediaOpts }) {
  const e = useEntity(entity ?? '')
  // Follows the card's Position: centred (or right) it stacks and centres its own rows, so it lines up with the
  // cards around it even when it fills a narrow dock.
  const place = useContentAlign()
  const mid = place === 'center'
  const end = place === 'end'
  const a = e?.attributes ?? {}
  const state = e?.state ?? 'unavailable'
  const playing = state === 'playing'
  const name = opts.name || String(a.friendly_name ?? entity ?? 'media player')
  const can = (bit: number) => supports(e, bit)
  // Follows Settings → Permissions (and the card's own switch) as you change it.
  const allowed = usePermissions(() => !!entity && isAllowed(entity))
  const live = !!e && !isUnavailable(e)
  const off = state === 'off' || state === 'standby'

  // Where it is in the track: the reported position plus the time since, while playing.
  const now = useNow(1000, playing)
  const duration = Number(a.media_duration) || 0
  const reported = Number(a.media_position) || 0
  const at = a.media_position_updated_at ? Date.parse(String(a.media_position_updated_at)) : NaN
  const position = Math.min(duration || Infinity, playing && Number.isFinite(at) ? reported + (now - at) / 1000 : reported)

  const vol = typeof a.volume_level === 'number' ? Math.round(a.volume_level * 100) : null
  const muted = a.is_volume_muted === true
  const [volume, setVolume] = useCommit(vol ?? 0, (v) => entity && void mediaControl(entity, name, 'volume', v))
  const [seekAt, seekTo] = useCommit(position, (v) => entity && void mediaSet(entity, name, { seek: v }), 250)

  // Play / pause shows the new state straight away, until the player reports any change of its own.
  const [pending, setPending] = useState<{ to: string; from: string } | null>(null)

  if (!entity) return <Err>no media player · pick one in the card’s options</Err>
  if (!e) return <Err>{entity} isn’t in Home Assistant</Err>

  const title = String(a.media_title ?? '')
  const artist = String(a.media_artist ?? a.media_album_artist ?? '')
  const album = String(a.media_album_name ?? '')
  const app = String(a.app_name ?? a.source ?? '')
  const pic = (a.entity_picture_local ?? a.entity_picture) as string | undefined
  const art = pic ? (pic.startsWith('/') && savedConnection() ? haBase() + pic : pic) : undefined
  const sources = Array.isArray(a.source_list) ? (a.source_list as string[]) : []
  const repeat = (a.repeat as 'off' | 'all' | 'one' | undefined) ?? undefined
  const shuffle = a.shuffle as boolean | undefined
  const shownState = pending && pending.from === state ? pending.to : state

  const act = (fn: () => unknown) => (allowed ? () => void fn() : undefined)
  const btn = (label: string, icon: React.ReactNode, onClick: (() => void) | undefined, extra?: string, on?: boolean) => (
    <button
      type="button"
      aria-label={label}
      title={allowed ? label : `${label} · allow this player in Settings → Permissions`}
      aria-pressed={on}
      disabled={!onClick}
      onClick={onClick}
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-full text-[var(--t-text)] outline-none hover:bg-[var(--t-hover)] focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent',
        on && 'text-[var(--t-cyan)]',
        extra,
      )}
    >
      {icon}
    </button>
  )

  const showArt = opts.art !== false
  const showProgress = opts.progress !== false && live && !off && duration > 0
  const showVolume = opts.volume !== false && live && !off && vol !== null && can(MEDIA.VOLUME_SET)
  const showModes = opts.modes !== false && live && !off
  const showSource = opts.source !== false && live && !off && sources.length > 0 && can(MEDIA.SELECT_SOURCE)
  const showPower = opts.power !== false && live && (off ? can(MEDIA.TURN_ON) : can(MEDIA.TURN_OFF))
  const togglePlay = () => {
    setPending({ to: playing ? 'paused' : 'playing', from: state })
    void mediaControl(entity, name, 'play_pause').then((ok) => !ok && setPending(null))
  }

  // ASCII look (user 2026-11-21: "media player in ascii as an option"): the terminal's own font and colours,
  // [bracket] buttons, and text bars you click, drag or arrow-key to scrub and set the volume.
  if (opts.look === 'ascii') {
    const glyph = isUnavailable(e) ? '×' : shownState === 'playing' ? '▶' : shownState === 'paused' ? '‖' : off ? '○' : '■'
    const ctl = (text: string, title: string, fn: (() => void) | undefined, tone?: string) => (
      <button
        type="button"
        title={allowed ? title : `${title} · allow this player in Settings → Permissions`}
        aria-label={title}
        disabled={!fn}
        onClick={fn}
        className={cn('rounded-[var(--t-radius)] whitespace-pre outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)] disabled:cursor-not-allowed disabled:opacity-45', fn && 'hover:text-[var(--t-cyan)]', tone ?? T.dim)}
      >
        [{text}]
      </button>
    )
    const row = cn('flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1', mid && 'justify-center', end && 'justify-end')
    return (
      <div className={cn('flex min-w-0 flex-col gap-1.5 font-[family-name:var(--t-font)]', mid && 'items-center text-center', end && 'items-end text-right')}>
        <div className={row}>
          <span className={T.text}>{name.toLowerCase()}</span>
          <span style={{ color: STATE_TONE[shownState] ?? 'var(--t-red)' }}>
            {glyph} {isUnavailable(e) ? 'offline' : shownState}
          </span>
          {app && live && !off && <span className={cn(T.dim, 'min-w-0 truncate')}>· {app.toLowerCase()}</span>}
          {showPower && ctl(off ? 'on' : 'off', off ? 'Turn on' : 'Turn off', act(() => mediaControl(entity, name, off ? 'on' : 'off')))}
        </div>
        <div className={cn('flex min-w-0 max-w-full flex-col', mid && 'items-center', end && 'items-end')}>
          <span className={cn('max-w-full truncate', title ? cn(T.text, 'font-semibold') : T.muted)}>
            <span className={T.violet}>♪ </span>
            {title || (isUnavailable(e) ? 'not reachable' : off ? 'off' : 'nothing playing')}
          </span>
          {(artist || album) && <span className={cn(T.muted, 'max-w-full truncate')}>{[artist, album].filter(Boolean).join(' · ')}</span>}
        </div>
        {showProgress && (
          <div className="flex w-full min-w-0 items-center gap-2 tabular-nums">
            <span className={T.dim}>{clock(seekAt)}</span>
            <AsciiSlider value={Math.min(seekAt, duration)} max={duration} onChange={seekTo} disabled={!allowed || !can(MEDIA.SEEK)} label="Position in the track" valueText={`${clock(seekAt)} of ${clock(duration)}`} step={5} />
            <span className={T.dim}>{clock(duration)}</span>
          </div>
        )}
        {live && !off && (
          <div className={row}>
            {showModes && can(MEDIA.SHUFFLE_SET) && ctl(shuffle ? 'shuf:on' : 'shuf', shuffle ? 'Shuffle on' : 'Shuffle off', act(() => mediaSet(entity, name, { shuffle: !shuffle })), shuffle ? T.cyan : undefined)}
            {can(MEDIA.PREVIOUS_TRACK) && ctl('|<', 'Previous track', act(() => mediaControl(entity, name, 'previous')))}
            {(can(MEDIA.PAUSE) || can(MEDIA.PLAY)) && ctl(shownState === 'playing' ? '‖ pause' : '▶ play', shownState === 'playing' ? 'Pause' : 'Play', allowed ? togglePlay : undefined, cn(T.cyan, 'font-semibold'))}
            {can(MEDIA.NEXT_TRACK) && ctl('>|', 'Next track', act(() => mediaControl(entity, name, 'next')))}
            {showModes && can(MEDIA.REPEAT_SET) && ctl(`rep:${repeat ?? 'off'}`, `Repeat ${repeat ?? 'off'}`, act(() => mediaSet(entity, name, { repeat: repeat === 'off' || !repeat ? 'all' : repeat === 'all' ? 'one' : 'off' })), repeat && repeat !== 'off' ? T.cyan : undefined)}
          </div>
        )}
        {showVolume && (
          <div className={cn('flex min-w-0 items-center gap-2 tabular-nums', mid && 'justify-center', end && 'justify-end')}>
            <span className={T.dim}>vol</span>
            <AsciiSlider value={muted ? 0 : volume} max={100} onChange={(v) => setVolume(Math.round(v))} disabled={!allowed} label="Volume" valueText={`${volume}%`} step={5} chars={12} tone={muted ? 'var(--t-amber)' : undefined} />
            <span className={cn(T.muted, 'w-[4ch] text-right')}>{volume}%</span>
            {can(MEDIA.VOLUME_MUTE) && ctl(muted ? 'unmute' : 'mute', muted ? 'Unmute' : 'Mute', act(() => mediaSet(entity, name, { mute: !muted })), muted ? T.amber : undefined)}
          </div>
        )}
        {showSource && (
          <label className={cn('flex min-w-0 items-center gap-2', mid && 'justify-center', end && 'justify-end')}>
            <span className={T.dim}>src</span>
            <select
              value={String(a.source ?? '')}
              disabled={!allowed}
              onChange={(ev) => void mediaSet(entity, name, { source: ev.target.value })}
              className="min-w-0 rounded-[var(--t-radius)] border border-[var(--t-border)] bg-[var(--t-raised)] px-1.5 py-0.5 font-[family-name:var(--t-font)] text-[var(--t-text)] outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)] disabled:opacity-50"
            >
              {!a.source && <option value="">—</option>}
              {sources.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </label>
        )}
        {!allowed && live && (
          <div className={cn(T.dim, 'flex flex-wrap items-center gap-x-1.5', mid && 'justify-center', end && 'justify-end')}>
            view only ·
            <button type="button" onClick={() => useTermSettings.getState().show('permissions')} className="text-[var(--t-cyan)] underline-offset-2 outline-none hover:underline focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]">
              allow in permissions
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 font-sans text-[14px]">
      {/* Name, state and power. */}
      <div className={cn('flex min-w-0 flex-wrap items-center gap-2', mid && 'justify-center', end && 'justify-end')}>
        <span className="min-w-0 truncate font-semibold text-[var(--t-text)]">{name}</span>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--t-border-strong)] px-2 py-0.5 text-[12px]" style={{ color: STATE_TONE[shownState] ?? 'var(--t-red)' }}>
          <span className={cn('size-1.5 rounded-full bg-current', shownState === 'playing' && 'animate-pulse')} aria-hidden />
          {isUnavailable(e) ? 'offline' : shownState}
        </span>
        {app && live && !off && <span className="min-w-0 truncate text-[12.5px] text-[var(--t-muted)]">{app}</span>}
        {place === 'start' && <span className="flex-1" />}
        {showPower && btn(off ? 'Turn on' : 'Turn off', <Power className="size-4" />, act(() => mediaControl(entity, name, off ? 'on' : 'off')), off ? undefined : 'text-[var(--t-muted)]')}
      </div>

      {/* What's playing. */}
      <div className={cn('flex min-w-0 gap-3', mid ? 'flex-col items-center text-center' : 'items-center', end && 'flex-row-reverse text-right')}>
        {showArt && (
          <div className="grid size-[72px] shrink-0 place-items-center overflow-hidden rounded-[calc(var(--t-radius)+2px)] border border-[var(--t-border)] bg-[var(--t-raised)]">
            {art && live ? <img src={art} alt="" draggable={false} className="size-full object-cover" /> : <Music2 className="size-7 text-[var(--t-dim)]" aria-hidden />}
          </div>
        )}
        <div className={cn('flex min-w-0 flex-col gap-0.5', mid && 'items-center', end && 'items-end')}>
          <span className={cn('line-clamp-2 text-[16px] leading-snug font-semibold', title ? 'text-[var(--t-text)]' : 'text-[var(--t-muted)]')}>
            {title || (isUnavailable(e) ? 'Not reachable' : off ? 'Off' : 'Nothing playing')}
          </span>
          {(artist || album) && <span className="truncate text-[13.5px] text-[var(--t-muted)]">{[artist, album].filter(Boolean).join(' · ')}</span>}
        </div>
      </div>

      {/* Time bar: drag or click to jump, when the player can. */}
      {showProgress && (
        <div className="flex items-center gap-2.5 text-[12px] text-[var(--t-muted)] tabular-nums">
          <span className="w-[5ch] text-right">{clock(seekAt)}</span>
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.round(duration))}
            step={1}
            value={Math.round(Math.min(seekAt, duration))}
            disabled={!allowed || !can(MEDIA.SEEK)}
            onChange={(ev) => seekTo(Number(ev.target.value))}
            aria-label="Position in the track"
            aria-valuetext={`${clock(seekAt)} of ${clock(duration)}`}
            className="t-media-range h-1.5 min-w-0 flex-1 cursor-pointer disabled:cursor-default"
            style={{ ['--pct' as string]: `${(Math.min(seekAt, duration) / Math.max(1, duration)) * 100}%` }}
          />
          <span className="w-[5ch]">{clock(duration)}</span>
        </div>
      )}

      {/* Controls. */}
      {live && !off && (
        <div className={cn('flex flex-wrap items-center gap-x-1 gap-y-2', mid && 'justify-center', end && 'justify-end')}>
          {showModes && can(MEDIA.SHUFFLE_SET) && btn(shuffle ? 'Shuffle on' : 'Shuffle off', <Shuffle className="size-4" />, act(() => mediaSet(entity, name, { shuffle: !shuffle })), undefined, !!shuffle)}
          {can(MEDIA.PREVIOUS_TRACK) && btn('Previous track', <SkipBack className="size-[18px]" />, act(() => mediaControl(entity, name, 'previous')))}
          {(can(MEDIA.PAUSE) || can(MEDIA.PLAY)) && (
            <button
              type="button"
              aria-label={playing ? 'Pause' : 'Play'}
              title={allowed ? (playing ? 'Pause' : 'Play') : 'Allow this player in Settings → Permissions'}
              disabled={!allowed}
              onClick={togglePlay}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--t-cyan)] text-[var(--t-bg)] outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--t-surface)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {shownState === 'playing' ? <Pause className="size-5" fill="currentColor" /> : <Play className="ml-0.5 size-5" fill="currentColor" />}
            </button>
          )}
          {can(MEDIA.NEXT_TRACK) && btn('Next track', <SkipForward className="size-[18px]" />, act(() => mediaControl(entity, name, 'next')))}
          {showModes &&
            can(MEDIA.REPEAT_SET) &&
            btn(
              `Repeat ${repeat ?? 'off'}`,
              repeat === 'one' ? <Repeat1 className="size-4" /> : <Repeat className="size-4" />,
              act(() => mediaSet(entity, name, { repeat: repeat === 'off' || !repeat ? 'all' : repeat === 'all' ? 'one' : 'off' })),
              undefined,
              !!repeat && repeat !== 'off',
            )}

          {showVolume && (
            <div className={cn('flex min-w-[9rem] flex-1 items-center gap-1.5 sm:max-w-[14rem]', mid ? 'basis-full justify-center sm:mx-auto' : 'ml-auto')}>
              {can(MEDIA.VOLUME_MUTE)
                ? btn(muted ? 'Unmute' : 'Mute', muted ? <VolumeX className="size-4" /> : volume < 50 ? <Volume1 className="size-4" /> : <Volume2 className="size-4" />, act(() => mediaSet(entity, name, { mute: !muted })), muted ? 'text-[var(--t-amber)]' : undefined)
                : <Volume2 className="mx-2.5 size-4 shrink-0 text-[var(--t-muted)]" aria-hidden />}
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={volume}
                disabled={!allowed}
                onChange={(ev) => setVolume(Number(ev.target.value))}
                aria-label="Volume"
                aria-valuetext={`${volume}%`}
                className="t-media-range h-1.5 min-w-0 flex-1 cursor-pointer disabled:cursor-default"
                style={{ ['--pct' as string]: `${volume}%` }}
              />
              <span className="w-[4ch] text-right text-[12px] text-[var(--t-muted)] tabular-nums">{volume}%</span>
            </div>
          )}
        </div>
      )}

      {showSource && (
        <label className="flex items-center gap-2 text-[13px] text-[var(--t-muted)]">
          Source
          <select
            value={String(a.source ?? '')}
            disabled={!allowed}
            onChange={(ev) => void mediaSet(entity, name, { source: ev.target.value })}
            className="h-8 min-w-0 flex-1 rounded-[var(--t-radius)] border border-[var(--t-border-strong)] bg-[var(--t-raised)] px-2 text-[13px] text-[var(--t-text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)] disabled:opacity-50"
          >
            {!a.source && <option value="">—</option>}
            {sources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      )}

      {/* View-only: say why, with a way to fix it. */}
      {!allowed && live && (
        <div className={cn('flex flex-wrap items-center gap-2 text-[12.5px] text-[var(--t-muted)]', mid && 'justify-center text-center', end && 'justify-end text-right')}>
          View only: this player isn’t allowed to be controlled yet.
          <button type="button" onClick={() => useTermSettings.getState().show('permissions')} className="rounded-[var(--t-radius)] px-1.5 py-0.5 text-[var(--t-cyan)] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--t-cyan)]">
            Allow it in Permissions
          </button>
        </div>
      )}
    </div>
  )
}
