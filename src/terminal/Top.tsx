// A live `top`-style pane. Clicks and drags run real commands (toggle / dim), so
// they land in the session and history like typed ones. Lights with colour get a swatch that
// opens a palette row (presets + any colour); the fan row has its speed and swing buttons.
import { Floating } from "./Floating";
import {
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { selectOption, toPct } from "@/ha/actions";
import { isUnavailable, useHa } from "@/ha/store";
import { cn } from "@/lib/utils";
import { lightColour } from "@/lib/lightColour";
import { COLOURS } from "./commands";
import { type Target } from "./registry";
import {
  approved,
  controllable,
  formatValue,
  stateless,
  resolveShow,
  MEDIA,
  supports,
  targetFor,
  useDockStyles,
  useTopLayout,
  defaultDockName,
  defaultExtras,
  useDockExtras,
  extraKind,
  useDockChoices,
  choiceLabel,
} from "./topLayout";
import { toggleLine, useMoreInfo } from "./tapAction";
import { HEX, T, bar, lamp } from "./theme";
import { GroupHeading, HeadingReadings } from "./GroupReading";
import { ChevronDown, ChevronRight, Folder, FolderOpen } from "lucide-react";
import { asciiIcon } from "./glanceIcons";
import { DockLookCtx, useTreeClosed, type EntitiesLook } from "./dockLook";
import { InPreview } from "./previewContext";
import { AppItemRow } from "./WallScreen";
import { isAppItem } from "./wallStore";
import { DockEditor } from "./DockEdit";
import { useTabs } from "./tabs";

const BAR = 12;
const clamp = (v: number) => Math.min(100, Math.max(0, Math.round(v)));
const rowCls =
  "flex w-full items-center gap-2 rounded px-1 whitespace-pre hover:bg-[var(--t-hover)]";
const nameCls =
  "min-w-0 flex-1 truncate text-left outline-none focus-visible:text-[var(--t-cyan)]";

/** Name toggles; the text bar is a slider: drag or arrow keys, release runs `dim`. */
function LightRow({ t, run }: { t: Target; run: (line: string) => void }) {
  const e = useHa((s) => s.entities[t.entity]);
  const on = e?.state === "on";
  const actual = on ? toPct(e?.attributes.brightness ?? 255) : 0;
  const [live, setLive] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const barRef = useRef<HTMLSpanElement>(null);
  const keyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toggleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Optimistic on/off after clicking the name. Colour bulbs briefly report warm colour-temp
  // while switching off; without this the bar flashed amber before going dark.
  const [want, setWant] = useState<boolean | null>(null);
  const [palette, setPalette] = useState(false);
  const name = useDockName(t.entity);
  const noColour = useDockExtras((s) => s.noColour[t.entity] ?? false);
  const modes =
    (e?.attributes.supported_color_modes as string[] | undefined) ?? [];
  const hasHs = modes.some((m) =>
    ["hs", "rgb", "rgbw", "rgbww", "xy"].includes(m),
  );
  const hasTemp = modes.includes("color_temp");

  // Hold the dragged value until HA reports it (the hold timer gives up after 6 s).
  const settled = live !== null && !dragging && Math.abs(actual - live) <= 2;
  const pct = settled ? actual : (live ?? actual);
  const [cr, cg, cb] = lightColour(e);
  const colour = lamp(`rgb(${cr * 255} ${cg * 255} ${cb * 255})`);
  const toggling = want !== null && want !== on;
  const shown = toggling ? want : live !== null && !settled ? live > 0 : on;

  function toggle() {
    setWant(!on);
    run(`toggle ${t.path}`);
    clearTimeout(toggleTimer.current);
    toggleTimer.current = setTimeout(() => setWant(null), 6000);
  }

  const at = (x: number) => {
    const r = barRef.current!.getBoundingClientRect();
    return clamp(((x - r.left) / r.width) * 100);
  };
  const commit = (v: number) => {
    run(`dim ${t.path} ${v}`);
    clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(() => setLive(null), 6000);
  };

  function down(ev: PointerEvent<HTMLSpanElement>) {
    if (ev.button !== 0) return;
    ev.currentTarget.setPointerCapture(ev.pointerId);
    setDragging(true);
    setLive(at(ev.clientX));
  }
  function move(ev: PointerEvent<HTMLSpanElement>) {
    if (dragging) setLive(at(ev.clientX));
  }
  function up() {
    if (!dragging) return;
    setDragging(false);
    if (live !== null && live !== actual) commit(live);
    else setLive(null);
  }
  function key(ev: KeyboardEvent<HTMLSpanElement>) {
    const step =
      ev.key === "ArrowRight" || ev.key === "ArrowUp"
        ? 5
        : ev.key === "ArrowLeft" || ev.key === "ArrowDown"
          ? -5
          : 0;
    if (!step) return;
    ev.preventDefault();
    const next = clamp((live ?? actual) + step);
    setLive(next);
    clearTimeout(keyTimer.current);
    keyTimer.current = setTimeout(() => commit(next), 450);
  }

  if (isUnavailable(e)) {
    return (
      <div className={rowCls}>
        <span className={cn(nameCls, T.dim)}>{name}</span>
        <span className={T.dim}>n/a</span>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className={rowCls}>
        <button
          type="button"
          onClick={toggle}
          title={`toggle ${t.path}`}
          aria-label={`${t.label}, ${on ? `${actual}%` : "off"}. Toggle`}
          className={cn(nameCls, shown ? T.text : T.muted)}
        >
          {name}
        </button>
        <Extras entity={t.entity} run={run} />
        {(hasHs || hasTemp) && !noColour && (
          <button
            type="button"
            onClick={() => setPalette((v) => !v)}
            aria-expanded={palette}
            aria-label={`${t.label} colour`}
            title={`colour ${t.path}`}
            className="outline-none hover:scale-125 focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]"
            style={{ color: shown && !toggling ? colour : HEX.dim }}
          >
            ●
          </button>
        )}
        <span
          ref={barRef}
          role="slider"
          tabIndex={0}
          aria-label={`${t.label} brightness`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          title={`drag to dim ${t.path}`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => {
            setDragging(false);
            setLive(null);
          }}
          onKeyDown={key}
          className="cursor-ew-resize touch-none rounded-sm outline-none select-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]"
          style={{ color: shown ? colour : HEX.dim }}
        >
          {bar(pct, BAR)}
        </span>
        <span
          className={cn(
            "tabular-nums",
            dragging ? T.cyan : shown ? T.text : T.dim,
          )}
          style={{ width: "4ch", textAlign: "right" }}
        >
          {shown ? `${toggling ? (want ? "…" : "off") : pct}` : "off"}
        </span>
      </div>
      {palette && (
        <PaletteRow
          t={t}
          run={run}
          hasHs={hasHs}
          hasTemp={hasTemp}
          onDone={() => setPalette(false)}
        />
      )}
    </div>
  );
}

/** Preset swatches plus a picker for any colour; each runs `colour <path> …` so it lands in the session. */
function PaletteRow({
  t,
  run,
  hasHs,
  hasTemp,
  onDone,
}: {
  t: Target;
  run: (line: string) => void;
  hasHs: boolean;
  hasTemp: boolean;
  onDone: () => void;
}) {
  // Floats over the rows (never pushes them down); a click outside or Esc closes it.
  const box = useRef<HTMLDivElement>(null);
  // Where it used to open (under the row's right edge): it floats from there above everything (user 2026-11-21).
  const anchor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const away = (e: globalThis.PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) onDone();
    };
    const esc = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onDone();
    const t = setTimeout(() => window.addEventListener("pointerdown", away), 0);
    window.addEventListener("keydown", esc);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [onDone]);
  const presets = Object.entries(COLOURS).filter(([, c]) =>
    c.kelvin ? hasTemp : hasHs,
  );
  const swatch = (c: (typeof COLOURS)[string]) =>
    c.kelvin
      ? c.kelvin < 3500
        ? "#ffc58a"
        : "#eef3ff"
      : `hsl(${c.hs![0]} ${c.hs![1]}% 60%)`;
  return (
    <>
    <span ref={anchor} aria-hidden className="pointer-events-none absolute top-full right-0 size-0" />
    <Floating
      anchor={anchor}
      panelRef={box}
      align="end"
      className="flex max-w-[260px] flex-wrap items-center gap-1.5 rounded-[var(--t-radius)] border border-[var(--t-border-strong)] bg-[var(--t-popup)] p-2 shadow-[0_10px_30px_rgba(0,0,0,0.35)]"
      role="group"
      aria-label={`${t.label} colours`}
    >
      {presets.map(([key, c]) => (
        <button
          key={key}
          type="button"
          title={`colour ${t.path} ${key}`}
          aria-label={c.name}
          onClick={() => {
            run(`colour ${t.path} ${key}`);
            onDone();
          }}
          className="size-4 rounded-full border border-[var(--t-border-strong)] outline-none hover:scale-125 focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]"
          style={{ background: swatch(c) }}
        />
      ))}
      {hasHs && (
        <label
          title="any colour"
          className="relative ml-1 cursor-pointer text-[var(--t-dim)] hover:text-[var(--t-text)]"
        >
          <span aria-hidden>#hex</span>
          <input
            type="color"
            aria-label={`${t.label} custom colour`}
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(ev) => {
              // The picker fires while dragging; send only when it settles.
              const v = ev.target.value;
              clearTimeout(
                (ev.target as HTMLInputElement & { _t?: number })._t,
              );
              (ev.target as HTMLInputElement & { _t?: number })._t =
                window.setTimeout(() => run(`colour ${t.path} ${v}`), 400);
            }}
          />
        </label>
      )}
    </Floating>
    </>
  );
}

function DeviceRow({ t, run }: { t: Target; run: (line: string) => void }) {
  const e = useHa((s) => s.entities[t.entity]);
  const name = useDockName(t.entity);
  const on = e?.state === "on";
  return (
    <div className={rowCls}>
      <button
        type="button"
        onClick={() => run(`toggle ${t.path}`)}
        title={`toggle ${t.path}`}
        aria-label={`${t.label}, ${on ? "on" : "off"}. Toggle`}
        className={cn(nameCls, on ? T.text : T.muted)}
      >
        {name}
      </button>
      {!isUnavailable(e) && <Extras entity={t.entity} run={run} />}
      {isUnavailable(e) ? (
        <span className={T.dim}>n/a</span>
      ) : (
        <span className={on ? T.green : T.dim}>{on ? "● on " : "○ off"}</span>
      )}
    </div>
  );
}

/** Any other entity: its value, read-only. Click to watch it in the session. */
function SensorRow({
  entity,
  run,
}: {
  entity: string;
  run: (line: string) => void;
}) {
  const e = useHa((s) => s.entities[entity]);
  const t = targetFor(entity, e);
  const name = useDockName(entity);
  const locked = controllable(entity) && !approved(entity);
  const v = formatValue(e);
  return (
    <div className={rowCls}>
      <button
        type="button"
        onClick={() => run(`watch ${t.path}`)}
        title={`${entity} · click to watch`}
        className={cn(nameCls, T.muted)}
      >
        {name}
      </button>
      <Extras entity={entity} run={run} />
      {locked && (
        <span
          className={T.dim}
          title="shown only: controlling it needs your approval"
        >
          ro
        </span>
      )}
      <span className={cn("max-w-[16ch] truncate text-right", v.tone)}>
        {v.text}
      </span>
    </div>
  );
}

/** A select (or dropdown helper): its name and a dropdown of its options. Picking one runs select_option, an
 *  approved service (Settings → Permissions), with the usual toast. */
function SelectRow({ entity }: { entity: string }) {
  const e = useHa((s) => s.entities[entity]);
  const name = useDockName(entity);
  const opts = useDockChoices((s) => s.choices[entity]);
  const all = ((e?.attributes.options as string[] | undefined) ?? []).map(String);
  // Choices you hid stay out, except the current one (it's what HA says it is right now).
  const options = all.filter((o) => !opts?.hide?.includes(o) || o === e?.state);
  const off = isUnavailable(e);
  const label = (o: string) => choiceLabel(o, all, opts);
  const pick = (o: string) => o !== e?.state && void selectOption(entity, String(e?.attributes.friendly_name ?? entity), o);
  const current = e?.state ?? "";
  const style = opts?.style;
  const value = off ? (
    <span className={T.red}>{current || "unavailable"}</span>
  ) : style === "arrows" ? (
    <ChoiceArrows options={options} current={current} label={label} pick={pick} name={name} />
  ) : style === "buttons" ? null : (
    <ChoiceMenu options={options} current={current} label={label} pick={pick} name={name} />
  );
  return (
    <div>
      <div className={rowCls}>
        <span className={cn(nameCls, T.muted)} title={entity}>
          {name}
        </span>
        <Extras entity={entity} run={() => {}} />
        {value}
      </div>
      {/* Buttons: every choice on its own line under the name, the current one lit. */}
      {style === "buttons" && !off && (
        <div role="radiogroup" aria-label={`${name}: choose`} className="flex flex-wrap gap-1.5 px-1 pt-0.5 pb-1">
          {options.map((o) => (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={o === current}
              onClick={() => pick(o)}
              title={o}
              className={cn(
                "rounded-[var(--t-radius)] border px-2 py-0.5 outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]",
                o === current
                  ? "border-[var(--t-cyan)] bg-[color-mix(in_oklab,var(--t-cyan)_22%,transparent)] text-[var(--t-text)]"
                  : "border-[var(--t-border)] text-[var(--t-text2)] hover:border-[var(--t-border-hover)] hover:text-[var(--t-text)]",
              )}
            >
              {label(o)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type ChoiceProps = { options: string[]; current: string; label: (o: string) => string; pick: (o: string) => void; name: string };

/** ‹ choice › : step to the previous or next choice. */
function ChoiceArrows({ options, current, label, pick, name }: ChoiceProps) {
  const i = options.indexOf(current);
  const step = (d: number) => options.length && pick(options[(Math.max(i, 0) + d + options.length) % options.length]);
  const arrow = "px-0.5 text-[var(--t-dim)] outline-none hover:text-[var(--t-cyan)] focus-visible:text-[var(--t-cyan)]";
  return (
    <span className="flex max-w-[60%] min-w-0 shrink-0 items-baseline">
      <button type="button" onClick={() => step(-1)} aria-label={`${name}: previous choice`} className={arrow}>
        ‹
      </button>
      <span className="min-w-0 truncate text-[var(--t-cyan)]" title={current}>
        {label(current)}
      </span>
      <button type="button" onClick={() => step(1)} aria-label={`${name}: next choice`} className={arrow}>
        ›
      </button>
    </span>
  );
}

/** The current choice and ▾, opening a list styled like the dashboard. The list is placed on the screen (not
 *  inside the card), so a narrow card or a dock can't cut it off. Arrow keys, Enter and Escape work. */
function ChoiceMenu({ options, current, label, pick, name }: ChoiceProps) {
  const [at, setAt] = useState<{ x: number; y: number; w: number; up: boolean } | null>(null);
  const [hi, setHi] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const open = () => {
    const r = btn.current!.getBoundingClientRect();
    const tall = Math.min(options.length * 26 + 10, 320);
    const up = r.bottom + tall > window.innerHeight - 8;
    setAt({ x: Math.max(8, r.right), y: up ? r.top - 4 : r.bottom + 4, w: r.width, up });
    setHi(Math.max(0, options.indexOf(current)));
  };
  const close = () => {
    setAt(null);
    btn.current?.focus();
  };
  useEffect(() => {
    if (!at) return;
    const away = (ev: Event) => !(ev.target as HTMLElement).closest("[data-choice-menu]") && setAt(null);
    window.addEventListener("pointerdown", away);
    window.addEventListener("resize", away);
    window.addEventListener("scroll", away, true);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("resize", away);
      window.removeEventListener("scroll", away, true);
    };
  }, [at]);
  return (
    <span className="flex max-w-[60%] min-w-0 shrink-0 justify-end">
      <button
        ref={btn}
        type="button"
        onClick={() => (at ? setAt(null) : open())}
        aria-haspopup="listbox"
        aria-expanded={!!at}
        aria-label={`${name}: ${label(current)}, choose`}
        title={current}
        className="flex min-w-0 items-baseline gap-1 rounded px-1 text-[var(--t-cyan)] outline-none hover:bg-[var(--t-hover)] focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)]"
      >
        <span className="min-w-0 truncate">{label(current)}</span>
        <span className="text-[var(--t-dim)]">▾</span>
      </button>
      {at && (
        <div
          data-choice-menu
          role="listbox"
          aria-label={`${name}: choices`}
          tabIndex={-1}
          ref={(el) => el?.focus()}
          onKeyDown={(ev) => {
            if (ev.key === "Escape") return close();
            if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
              ev.preventDefault();
              setHi((h) => (h + (ev.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
            }
            if (ev.key === "Enter" && options[hi]) {
              pick(options[hi]);
              close();
            }
          }}
          style={{ position: "fixed", right: window.innerWidth - at.x, ...(at.up ? { bottom: window.innerHeight - at.y } : { top: at.y }), minWidth: Math.max(at.w, 160) }}
          className="z-50 max-h-80 max-w-[min(28rem,90vw)] overflow-y-auto rounded-[var(--t-radius)] border border-[var(--t-border-strong)] bg-[var(--t-pane)] p-1 shadow-xl outline-none"
        >
          {options.map((o, i) => (
            <button
              key={o}
              type="button"
              role="option"
              aria-selected={o === current}
              onMouseEnter={() => setHi(i)}
              onClick={() => {
                pick(o);
                close();
              }}
              title={o}
              className={cn("flex w-full items-baseline gap-2 rounded px-2 py-0.5 text-left whitespace-nowrap outline-none", i === hi && "bg-[var(--t-sel)]")}
            >
              <span className={o === current ? "text-[var(--t-cyan)]" : "text-[var(--t-dim)]"}>{o === current ? "●" : "○"}</span>
              <span className={o === current ? "text-[var(--t-text)]" : "text-[var(--t-text2)]"}>{label(o)}</span>
              {/* Your own name for it: its real name beside it, so it's clear which one it is. */}
              {!o.includes(label(o)) && <span className="truncate text-[var(--t-dim)]">{o}</span>}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

/** One item in a group: the right row for what it is and whether it may be controlled. */
function Item({
  entity,
  run,
}: {
  entity: string;
  run: (line: string) => void;
}) {
  if (isAppItem(entity)) return <AppItemRow id={entity} />;
  const t = targetFor(entity, useHa.getState().entities[entity]);
  const ok = approved(entity);
  if (ok && (t.kind === "light" || t.kind === "group"))
    return <LightRow t={t} run={run} />;
  if (ok && (t.kind === "fan" || t.kind === "switch" || t.kind === "toggle"))
    return <DeviceRow t={t} run={run} />;
  if (entity.startsWith("media_player."))
    return <MediaRow entity={entity} run={run} />;
  // Selects: a dropdown when allowed and shown that way (Shows as: Dropdown), else their state.
  if (ok && /^(select|input_select)\./.test(entity)) {
    const k = resolveShow(entity, useHa.getState().entities[entity], ok, useDockStyles.getState().styles).value;
    if (k === "line") return <SelectRow entity={entity} />;
  }
  return <SensorRow entity={entity} run={run} />;
}

/** What sits beside an item (user 2026-11-18: any entity, not just buttons). Defaults: the fan's IR buttons. */
function Extras({
  entity,
  run,
}: {
  entity: string;
  run: (line: string) => void;
}) {
  const mine = useDockExtras((s) => s.extras[entity]);
  const list = mine ?? defaultExtras(entity);
  // Your separator between them (· | /), or a plain gap.
  const sep = useDockExtras((s) => s.seps[entity] ?? "");
  if (!list.length) return null;
  return (
    <span className="flex items-baseline gap-1.5">
      {list.map((x, i) => (
        <span key={x.entity} className="flex items-baseline gap-1.5">
          {i > 0 && sep && <span className={T.dim} aria-hidden>{sep}</span>}
          <ExtraChip entity={x.entity} label={x.label} run={run} />
        </span>
      ))}
    </span>
  );
}

/** One thing beside an item: buttons, scenes and scripts press; allowed lights, switches and fans toggle;
 *  anything else shows its value, and opens more info when clicked. */
function ExtraChip({
  entity,
  label,
  run,
}: {
  entity: string;
  label: string;
  run: (line: string) => void;
}) {
  const e = useHa((s) => s.entities[entity]);
  const kind = extraKind(entity);
  const chip = "outline-none hover:text-[var(--t-cyan)] focus-visible:text-[var(--t-cyan)]";
  if (kind === "press")
    return (
      <button type="button" onClick={() => run(toggleLine(entity))} title={`press ${entity}`} className={cn(T.dim, chip)}>
        [{label}]
      </button>
    );
  if (kind === "toggle") {
    const on = e?.state === "on";
    return (
      <button type="button" onClick={() => run(`toggle ${entity}`)} aria-pressed={on} title={`${entity} is ${e?.state ?? "?"} · click to switch`} className={cn(on ? T.green : T.dim, chip)}>
        [{label}]
      </button>
    );
  }
  const v = formatValue(e);
  return (
    <button type="button" onClick={() => useMoreInfo.getState().open(entity)} title={`${entity} · more info`} className={cn("whitespace-nowrap", chip)}>
      <span className={T.dim}>{label} </span>
      <span className={v.tone}>{v.text}</span>
    </button>
  );
}

/** How an item draws on the card, on its own, for the item options' preview (look only). */
export function DockItemPreview({ entity }: { entity: string }) {
  const styles = useDockStyles((s) => s.styles);
  const e = useHa((s) => s.entities[entity]);
  const run = () => {};
  return resolveShow(entity, e, approved(entity), styles).value === "button" ? (
    <div className="flex flex-wrap gap-1.5 py-0.5">
      <DockButton entity={entity} run={run} />
    </div>
  ) : (
    <Item entity={entity} run={run} />
  );
}

/** A media player: what's playing, and (when allowed) previous / play-pause / next and volume. */
function MediaRow({
  entity,
  run,
}: {
  entity: string;
  run: (line: string) => void;
}) {
  const e = useHa((s) => s.entities[entity]);
  const name = useDockName(entity);
  const ok = approved(entity);
  const v = formatValue(e);
  const vol =
    typeof e?.attributes.volume_level === "number"
      ? Math.round((e.attributes.volume_level as number) * 100)
      : null;
  const off = isUnavailable(e) || e?.state === "off";
  const ctl = (label: string, line: string, title: string) => (
    <button
      type="button"
      onClick={() => run(line)}
      title={title}
      className={cn(
        T.dim,
        "outline-none hover:text-[var(--t-cyan)] focus-visible:text-[var(--t-cyan)]",
      )}
    >
      [{label}]
    </button>
  );
  return (
    <div className="rounded px-1 hover:bg-[var(--t-hover)]">
      <div className="flex w-full items-center gap-2 whitespace-pre">
        <button
          type="button"
          onClick={() => run(`media ${entity}`)}
          title={`${entity} · click for details`}
          className={cn(nameCls, off ? T.muted : T.text)}
        >
          {name}
        </button>
        <Extras entity={entity} run={run} />
        <span className={cn("max-w-[18ch] truncate text-right", v.tone)}>
          {v.text}
        </span>
      </div>
      {ok && !isUnavailable(e) && (
        <div className="flex items-center gap-1 pl-2">
          {/* Only the controls this player reports in supported_features. */}
          {off ? (
            supports(e, MEDIA.TURN_ON) && ctl("on", `media ${entity} on`, "turn on")
          ) : (
            <>
              {supports(e, MEDIA.PREVIOUS_TRACK) && ctl("prev", `media ${entity} prev`, "previous track")}
              {(supports(e, MEDIA.PAUSE) || supports(e, MEDIA.PLAY)) &&
                ctl(
                  e?.state === "playing" ? "pause" : "play",
                  `media ${entity} play`,
                  "play / pause",
                )}
              {supports(e, MEDIA.NEXT_TRACK) && ctl("next", `media ${entity} next`, "next track")}
              {vol !== null && supports(e, MEDIA.VOLUME_SET) && (
                <>
                  {ctl(
                    "−",
                    `media ${entity} vol ${Math.max(0, vol - 10)}`,
                    "quieter",
                  )}
                  <span
                    className={T.dim}
                    style={{ width: "4ch", textAlign: "right" }}
                  >
                    {vol}%
                  </span>
                  {ctl(
                    "+",
                    `media ${entity} vol ${Math.min(100, vol + 10)}`,
                    "louder",
                  )}
                </>
              )}
              {supports(e, MEDIA.TURN_OFF) && ctl("off", `media ${entity} off`, "turn off")}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * A dock item shown as a button. Scenes, scripts and buttons are pressed; on/off things (switches,
 * toggles, lights, binary sensors) fill in with colour while on. Only approved ones act; others watch.
 */
function DockButton({
  entity,
  run,
}: {
  entity: string;
  run: (line: string) => void;
}) {
  const e = useHa((s) => s.entities[entity]);
  const t = targetFor(entity, e);
  const ok = approved(entity);
  const press = stateless(entity);
  const on = !press && e?.state === "on";
  const off = isUnavailable(e);
  const name = useDockName(entity);
  // Lights fill with their own colour; everything else with the accent.
  const [r, g, b] = lightColour(e);
  const fill = entity.startsWith("light.")
    ? lamp(
        `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`,
      )
    : "var(--t-violet)";
  const act = () => {
    if (!ok) return run(`watch ${t.path}`);
    if (press) return run(`scene ${t.path}`);
    run(`toggle ${t.path}`);
  };
  return (
    <button
      type="button"
      onClick={act}
      disabled={off}
      title={
        off
          ? `${entity} is unavailable`
          : ok
            ? press
              ? `run ${name}`
              : `${name} is ${e?.state} · click to switch`
            : `${entity} · shown only (needs approval to control) · click to watch`
      }
      aria-pressed={press ? undefined : on}
      className={cn(
        "rounded-[var(--t-radius)] border px-2 py-0.5 outline-none focus-visible:ring-1 focus-visible:ring-[var(--t-cyan)] disabled:opacity-40",
        on
          ? "text-[var(--t-text)]"
          : "border-[var(--t-border)] text-[var(--t-text2)] hover:border-[var(--t-border-hover)] hover:text-[var(--t-text)]",
        !ok && "border-dashed",
      )}
      style={
        on
          ? {
              background: `color-mix(in oklab, ${fill} 28%, transparent)`,
              borderColor: fill,
            }
          : undefined
      }
    >
      {name}
    </button>
  );
}

/** Your name for an item in the dock, or the default one. */
function useDockName(entity: string) {
  const label = useDockStyles((s) => s.labels[entity]);
  const e = useHa((s) => s.entities[entity]);
  // File names (an entities card's look): the kind as the extension, ceiling.light.
  const look = useContext(DockLookCtx);
  const name = label ?? defaultDockName(entity, e);
  return look.files ? `${name}.${entity.split(".")[0]}` : name;
}

/** The dock. `dock` shows a particular saved dock (a tab module); otherwise the one that's switched on. */
export function Top({
  run,
  dock,
  look = {},
}: {
  run: (line: string) => void;
  dock?: string;
  /** The card's look: list (default) or tree, and file names (opts.entities). */
  look?: EntitiesLook;
}) {
  const closed = useTreeClosed((s) => s.closed);
  const flip = useTreeClosed((s) => s.flip);
  const showing = useTopLayout((s) => s.groups);
  const docks = useTopLayout((s) => s.docks);
  const groups = dock
    ? (docks.find((d) => d.id === dock || d.name === dock)?.groups ?? [])
    : showing;
  const styles = useDockStyles((s) => s.styles);
  const active = useTopLayout((s) => s.active);
  // While the view is being edited, the card is built right here (DockEdit.tsx).
  const editing = useTabs((s) => s.editing !== null && s.editing === s.active);
  const id = dock ? docks.find((d) => d.id === dock || d.name === dock)?.id : active;
  // A card window's live preview shows the real card, even while the page is being edited.
  const inPreview = useContext(InPreview);
  if (editing && id && !inPreview) return <DockEditor dock={id} look={look} />;
  return (
    <DockLookCtx.Provider value={look}>
    <div className={look.tree ? "space-y-0.5" : "space-y-3"}>
      {groups.map((g) => {
        // Buttons that sit next to each other share one wrapping row; lines stack.
        const runs: { kind: "line" | "button" | "value"; items: string[] }[] = [];
        for (const id of g.items) {
          // Same rule as Settings: what HA says it can do, and your choice among those options.
          const k = resolveShow(id, useHa.getState().entities[id], approved(id), styles).value;
          const last = runs[runs.length - 1];
          if (last && last.kind === k && k === "button") last.items.push(id);
          else runs.push({ kind: k, items: [id] });
        }
        const rows = runs.map((rn, i) =>
          rn.kind === "button" ? (
            <div key={i} className="flex flex-wrap gap-1.5 py-0.5">
              {rn.items.map((id) => (
                <DockButton key={id} entity={id} run={run} />
              ))}
            </div>
          ) : look.tree ? (
            // A file: its little ASCII icon, then the usual row.
            <div key={rn.items[0]} className="flex min-w-0 items-center">
              <span aria-hidden className={cn(T.dim, "w-[3.5ch] shrink-0 text-center")}>
                {asciiIcon(rn.items[0], useHa.getState().entities[rn.items[0]]).slice(0, 3)}
              </span>
              <div className="min-w-0 flex-1">
                <Item entity={rn.items[0]} run={run} />
              </div>
            </div>
          ) : (
            <Item key={rn.items[0]} entity={rn.items[0]} run={run} />
          ),
        );
        if (look.tree) {
          // A folder: chevron, folder icon, the section's name, its readings, and how many things are in it.
          const open = !closed[g.id];
          const Icon = open ? FolderOpen : Folder;
          return (
            <div key={g.id}>
              <button
                type="button"
                onClick={() => flip(g.id)}
                aria-expanded={open}
                className="flex w-full min-w-0 items-center gap-1 rounded px-1 text-left outline-none hover:bg-[var(--t-hover)] focus-visible:bg-[var(--t-sel)]"
              >
                <span className="flex w-[1.4ch] shrink-0 items-center text-[var(--t-dim)]">{open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}</span>
                <span className="flex w-[2.2ch] shrink-0 items-center justify-center text-[var(--t-amber)]">
                  <Icon className="size-[1.05em]" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 truncate font-semibold text-[var(--t-text)]">{g.title}</span>
                <span className="min-w-0 flex-1" />
                <HeadingReadings group={g} />
                <span className={cn(T.dim, "ml-1.5 shrink-0")}>{g.items.length}</span>
              </button>
              {open && (
                <div className="mb-1 ml-[0.65ch] border-l border-[var(--t-border)] pl-[0.8ch]">
                  {rows}
                  {!g.items.length && <div className={cn(T.dim, "px-1")}>empty</div>}
                </div>
              )}
            </div>
          );
        }
        return (
          <div key={g.id}>
            <div className="mb-0.5">
              <GroupHeading group={g} />
            </div>
            {rows}
            {!g.items.length && <div className={cn(T.dim, "px-1")}>empty</div>}
          </div>
        );
      })}
    </div>
    </DockLookCtx.Provider>
  );
}
