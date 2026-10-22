"use client";

import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { CATEGORY_LABEL, HANDWRITING_FONTS, getHandwritingFont, type HandwritingCategory } from "@/lib/fonts";
import { MARKER_COLORS, TEXT_SIZES } from "@/lib/handwriting";
import {
  CUSTOM_INK_ID,
  INK_COLORS,
  PAGE_FORMATS,
  PAPER_TEMPLATES,
  getInkColor,
  getPageFormat,
  getPaperTemplate,
  type EditorSettings,
} from "@/lib/paper";

interface ToolbarProps {
  settings: EditorSettings;
  onChange: (patch: Partial<EditorSettings>) => void;
  /** The text editor the formatting buttons act on (null while it loads). */
  editor: Editor | null;
  /**
   * Phones: a compact two-row bar, text tools above page tools, the same in
   * Write and Preview. Each menu slides up as a sheet. Omitted: the full
   * toolbar for tablets and up.
   */
  phone?: boolean;
  /** Opens the graph maker (on the selected graph, if one is selected). */
  onGraph: () => void;
}

/* ------------------------------------------------------------------ *
 * Primitives
 * ------------------------------------------------------------------ */

function Chevron() {
  return (
    <svg aria-hidden width="10" height="10" viewBox="0 0 10 10" className="ml-1.5 shrink-0 text-stone-400">
      <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-stone-200" />;
}

const BUTTON =
  "flex h-8 items-center rounded-md px-2 text-[13px] font-medium text-stone-700 transition hover:bg-stone-100";

/** Phone bar buttons: thumb-sized. */
const BAR_ICON = "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-stone-700 transition";
const BAR_ITEM = "flex h-9 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-stone-700 transition";

/**
 * Button that opens a floating panel; closes on outside tap, Escape, scroll
 * or resize. The panel is position: fixed, placed under the button and
 * clamped to the viewport, so it is never clipped and never runs off a
 * small screen. With `sheet` (the phone bar) the button is unstyled and the
 * panel slides up from the bottom of the screen instead.
 */
function Dropdown({
  label,
  title,
  heading,
  width = 240,
  sheet,
  children,
}: {
  label: React.ReactNode;
  title: string;
  /** Sheet heading; defaults to the title. */
  heading?: string;
  width?: number;
  /** Phone bar: class for the button, and the menu opens as a bottom sheet. */
  sheet?: string;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; maxHeight: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);

  const toggle = () => {
    if (open || !buttonRef.current) return close();
    if (!sheet) {
      const r = buttonRef.current.getBoundingClientRect();
      const margin = 8;
      const w = Math.min(width, window.innerWidth - 2 * margin);
      const left = Math.min(Math.max(margin, r.left), window.innerWidth - margin - w);
      const top = r.bottom + 4;
      setPos({ left, top, width: w, maxHeight: window.innerHeight - top - margin });
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !buttonRef.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    // A sheet stays put while the page scrolls or the keyboard opens.
    if (sheet) {
      return () => {
        document.removeEventListener("pointerdown", onDown);
        document.removeEventListener("keydown", onKey);
      };
    }
    // Close once a scroll actually moves the button away (a tap can nudge
    // the scrolling toolbar by a pixel or two, which must not close it).
    const start = buttonRef.current?.getBoundingClientRect();
    const onScroll = () => {
      const now = buttonRef.current?.getBoundingClientRect();
      if (!start || !now || Math.abs(now.left - start.left) > 8 || Math.abs(now.top - start.top) > 8) close();
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open, sheet]);

  return (
    <div className="shrink-0">
      <button
        ref={buttonRef}
        type="button"
        title={title}
        aria-label={sheet ? heading ?? title : undefined}
        aria-haspopup="true"
        aria-expanded={open}
        // Phone bar: keep the keyboard up while writing (focus stays in the text).
        onMouseDown={sheet ? (e) => e.preventDefault() : undefined}
        onClick={toggle}
        className={sheet ? `${sheet} ${open ? "bg-stone-100" : ""}` : `${BUTTON} ${open ? "bg-stone-100" : ""}`}
      >
        {label}
        {!sheet && <Chevron />}
      </button>
      {open && sheet && (
        <div className="animate-fade-in fixed inset-0 z-50 flex flex-col justify-end bg-stone-900/25">
          <div
            ref={panelRef}
            role="dialog"
            aria-label={heading ?? title}
            className="animate-sheet-up scroll-thin max-h-[75dvh] overflow-y-auto overscroll-contain rounded-t-2xl bg-white px-3 pb-[max(16px,env(safe-area-inset-bottom))] pt-2 shadow-card"
          >
            <div aria-hidden className="mx-auto mb-2 h-1 w-10 rounded-full bg-stone-300" />
            <div className="mb-1 flex items-center justify-between px-2.5">
              <p className="text-sm font-semibold text-stone-900">{heading ?? title}</p>
              <button type="button" onClick={close} className="rounded-md px-2 py-1 text-sm font-medium text-brand-700">
                Done
              </button>
            </div>
            {children(close)}
          </div>
        </div>
      )}
      {open && !sheet && pos && (
        <div
          ref={panelRef}
          className="animate-pop-in scroll-thin fixed z-50 origin-top overflow-y-auto overscroll-contain rounded-xl border border-stone-200 bg-white p-1.5 shadow-card"
          style={{ left: pos.left, top: pos.top, width: pos.width, maxHeight: pos.maxHeight }}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}

function MenuItem({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] transition ${
        active ? "bg-brand-50 text-brand-700" : "text-stone-700 hover:bg-stone-50"
      }`}
    >
      {children}
    </button>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  unit = "",
  formatValue,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  formatValue?: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-center justify-between text-sm">
        <span className="text-stone-600">{label}</span>
        <span className="tabular-nums text-stone-400">
          {formatValue ? formatValue(value) : `${value}${unit}`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-stone-200 accent-brand-600"
      />
    </label>
  );
}

/** Compact "− value +" box, like the font-size control in Google Docs. */
function Stepper({
  title,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  title: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const stepButton = "flex h-8 w-7 items-center justify-center text-stone-500 transition hover:bg-stone-100 disabled:opacity-30";
  return (
    <div title={title} className="flex shrink-0 items-center overflow-hidden rounded-md border border-stone-200">
      <button type="button" aria-label={`Decrease ${title}`} disabled={value <= min} onClick={() => onChange(clamp(value - step))} className={stepButton}>
        −
      </button>
      <span className="min-w-[52px] border-x border-stone-200 px-1 text-center text-[13px] tabular-nums text-stone-700">
        {value} {unit}
      </span>
      <button type="button" aria-label={`Increase ${title}`} disabled={value >= max} onClick={() => onChange(clamp(value + step))} className={stepButton}>
        +
      </button>
    </div>
  );
}

const ALIGNMENTS = [
  { id: "left", label: "Left align", shortcut: "Ctrl+Shift+L", icon: "M2 3h12M2 6.5h8M2 10h12M2 13.5h8" },
  { id: "center", label: "Center align", shortcut: "Ctrl+Shift+E", icon: "M2 3h12M4 6.5h8M2 10h12M4 13.5h8" },
  { id: "right", label: "Right align", shortcut: "Ctrl+Shift+R", icon: "M2 3h12M6 6.5h8M2 10h12M6 13.5h8" },
] as const;

const TABLE_PICKER_ROWS = 10;
const TABLE_PICKER_COLS = 8;

/** Google Docs-style grid: hover to pick rows x columns, click to insert. */
function TablePicker({ onPick }: { onPick: (rows: number, cols: number) => void }) {
  const [hover, setHover] = useState({ rows: 1, cols: 1 });
  return (
    <div className="p-1.5" onMouseLeave={() => setHover({ rows: 1, cols: 1 })}>
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${TABLE_PICKER_COLS}, 18px)` }}>
        {Array.from({ length: TABLE_PICKER_ROWS * TABLE_PICKER_COLS }, (_, i) => {
          const rows = Math.floor(i / TABLE_PICKER_COLS) + 1;
          const cols = (i % TABLE_PICKER_COLS) + 1;
          const on = rows <= hover.rows && cols <= hover.cols;
          return (
            <button
              key={i}
              type="button"
              aria-label={`${rows} by ${cols} table`}
              onMouseEnter={() => setHover({ rows, cols })}
              onFocus={() => setHover({ rows, cols })}
              onClick={() => onPick(rows, cols)}
              className={`h-[18px] w-[18px] rounded-[3px] border transition-colors ${
                on ? "border-brand-600 bg-brand-50" : "border-stone-300 bg-white"
              }`}
            />
          );
        })}
      </div>
      <p className="mt-2 text-center text-[13px] tabular-nums text-stone-600">
        {hover.rows} x {hover.cols}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Toolbar
 * ------------------------------------------------------------------ */

const CATEGORY_ORDER: HandwritingCategory[] = ["ours", "print", "casual", "script"];

/** Small icon button that shows when its style is on, like Docs. */
function IconButton({
  title,
  active = false,
  disabled = false,
  size = "flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-stone-700 transition",
  onClick,
  children,
}: {
  title: string;
  active?: boolean;
  disabled?: boolean;
  /** Box classes; the phone bar passes BAR_ICON. */
  size?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      // Keep the text selection: the click must not take focus from the editor.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`${size} disabled:opacity-30 ${
        active ? "bg-brand-50 text-brand-700" : "hover:bg-stone-100"
      }`}
    >
      {children}
    </button>
  );
}

const ICON_PROPS = { "aria-hidden": true, width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor" } as const;

function UndoIcon() {
  return (
    <svg {...ICON_PROPS} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5.5 3 2.5 6l3 3" />
      <path d="M2.5 6h7a4 4 0 0 1 0 8H7" />
    </svg>
  );
}

function RedoIcon() {
  return (
    <svg {...ICON_PROPS} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.5 3l3 3-3 3" />
      <path d="M13.5 6h-7a4 4 0 0 0 0 8H9" />
    </svg>
  );
}

function MarkerIcon({ color }: { color: string }) {
  return (
    <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" className="shrink-0">
      <path d="M10.5 1.5 14.5 5.5 7 13H3v-4z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M2 15h12" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function AlignIcon({ path }: { path: string }) {
  return (
    <svg {...ICON_PROPS} strokeWidth="1.6" strokeLinecap="round">
      <path d={path} />
    </svg>
  );
}

function GraphIcon() {
  return (
    <svg {...ICON_PROPS} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M2.5 1.5v12h12" />
      <path d="M4.5 11c2-6 4-7 5-4s2 2 4-4" />
    </svg>
  );
}

function TableIcon() {
  return (
    <svg {...ICON_PROPS} strokeWidth="1.4" className="shrink-0">
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
      <path d="M1.5 6.5h13M1.5 10h13M6 2.5v11M10.5 2.5v11" />
    </svg>
  );
}

export default function Toolbar({ settings, onChange, editor, phone, onGraph }: ToolbarProps) {
  const run = () => editor?.chain().focus();
  const markerColor = editor?.isActive("marker") ? MARKER_COLORS.find((c) => c.id === editor.getAttributes("marker").color) : undefined;
  const textSize = editor?.isActive("textSize") ? TEXT_SIZES.find((s) => s.id === editor.getAttributes("textSize").size) : undefined;
  const inTable = editor?.isActive("table") ?? false;
  const onFigure = editor?.isActive("figure") ?? false;
  const graphTitle = onFigure ? "Edit graph" : "Add a graph: from an equation, your readings, or a picture";
  const alignment =
    ALIGNMENTS.find((a) => a.id !== "left" && editor?.isActive({ textAlign: a.id })) ?? ALIGNMENTS[0];

  const font = getHandwritingFont(settings.fontId);
  const paper = getPaperTemplate(settings.paperStyle);
  const format = getPageFormat(settings.formatId);
  const ink = getInkColor(settings.inkColorId, settings.customInk);

  /* Menu contents, shared by the full toolbar and the phone bar. */

  const markerMenu = (close: () => void) => (
    <div className="p-1.5">
      <p className="mb-2 text-xs text-stone-500">Select text, then pick a marker color</p>
      <div className="flex gap-2">
        {MARKER_COLORS.map((color) => (
          <button
            key={color.id}
            type="button"
            title={`${color.label} marker`}
            aria-label={`${color.label} marker`}
            aria-pressed={markerColor?.id === color.id}
            onClick={() => {
              run()?.setMark("marker", { color: color.id }).run();
              close();
            }}
            className={`h-8 w-8 rounded-full border transition ${
              markerColor?.id === color.id ? "ring-2 ring-brand-600 ring-offset-2 ring-offset-white" : "hover:scale-110"
            }`}
            style={{ backgroundColor: color.value, borderColor: "rgba(0,0,0,0.12)" }}
          />
        ))}
      </div>
      {markerColor && (
        <button
          type="button"
          onClick={() => {
            run()?.unsetMark("marker").run();
            close();
          }}
          className="mt-3 w-full border-t border-stone-200 px-1 pt-2 text-left text-sm text-stone-600 hover:text-stone-900"
        >
          Remove marker
        </button>
      )}
    </div>
  );

  const sizeMenu = (close: () => void) => (
    <>
      {[null, ...TEXT_SIZES].map((size) => (
        <MenuItem
          key={size?.id ?? "normal"}
          active={textSize?.id === size?.id}
          onClick={() => {
            if (size) run()?.setMark("textSize", { size: size.id }).run();
            else run()?.unsetMark("textSize").run();
            close();
          }}
        >
          <span style={{ fontSize: `${13 * (size?.scale ?? 1)}px` }}>{size?.label ?? "Normal"}</span>
          {size && size.scale >= 1.6 && <span className="ml-3 text-[11px] text-stone-400">Uses 2 lines</span>}
        </MenuItem>
      ))}
    </>
  );

  const alignMenu = (close: () => void) => (
    <>
      {ALIGNMENTS.map((a) => (
        <MenuItem
          key={a.id}
          active={a.id === alignment.id}
          onClick={() => {
            run()?.setTextAlign(a.id).run();
            close();
          }}
        >
          <span className="flex items-center gap-3">
            <AlignIcon path={a.icon} />
            {a.label}
          </span>
        </MenuItem>
      ))}
    </>
  );

  const tableMenu = (close: () => void) =>
    inTable ? (
      <>
        {(
          [
            ["Insert row above", () => run()?.addRowBefore().run()],
            ["Insert row below", () => run()?.addRowAfter().run()],
            ["Insert column left", () => run()?.addColumnBefore().run()],
            ["Insert column right", () => run()?.addColumnAfter().run()],
            ["Delete row", () => run()?.deleteRow().run()],
            ["Delete column", () => run()?.deleteColumn().run()],
            ["Delete table", () => run()?.deleteTable().run()],
          ] as const
        ).map(([label, action]) => (
          <MenuItem
            key={label}
            active={false}
            onClick={() => {
              action();
              close();
            }}
          >
            <span className={label === "Delete table" ? "text-brand-700" : ""}>{label}</span>
          </MenuItem>
        ))}
      </>
    ) : (
      <TablePicker
        onPick={(rows, cols) => {
          run()?.insertTable({ rows, cols, withHeaderRow: true }).run();
          close();
        }}
      />
    );

  const fontMenu = (close: () => void) => (
    <div className="scroll-thin max-h-[420px] space-y-2 overflow-y-auto">
      {CATEGORY_ORDER.map((category) => (
        <div key={category}>
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-400">
            {CATEGORY_LABEL[category]}
          </p>
          {HANDWRITING_FONTS.filter((f) => f.category === category).map((f) => (
            <MenuItem
              key={f.id}
              active={f.id === settings.fontId}
              onClick={() => {
                onChange({ fontId: f.id });
                close();
              }}
            >
              <span className="text-[20px] leading-none text-stone-900" style={{ fontFamily: f.stack }}>
                {f.name}
              </span>
              <span className="ml-3 text-[11px] text-stone-400">{f.note}</span>
            </MenuItem>
          ))}
        </div>
      ))}
    </div>
  );

  const paperMenu = (close: () => void) => (
    <>
      <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-400">Paper</p>
      {PAPER_TEMPLATES.map((p) => (
        <MenuItem
          key={p.id}
          active={p.id === settings.paperStyle}
          onClick={() => {
            onChange({ paperStyle: p.id });
            close();
          }}
        >
          <span>{p.label}</span>
          <span className="ml-3 text-[11px] text-stone-400">{p.description}</span>
        </MenuItem>
      ))}
      <p className="mt-1 border-t border-stone-200 px-2.5 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-400">
        Page size
      </p>
      {PAGE_FORMATS.map((f) => (
        <MenuItem
          key={f.id}
          active={f.id === settings.formatId}
          onClick={() => {
            onChange({ formatId: f.id });
            close();
          }}
        >
          {f.label}
        </MenuItem>
      ))}
    </>
  );

  const inkMenu = (close: () => void) => (
    <div className="p-1.5">
      <p className="mb-2 text-xs text-stone-500">{ink.label}</p>
      <div className="grid grid-cols-5 gap-2">
        {INK_COLORS.map((color) => (
          <button
            key={color.id}
            type="button"
            title={color.label}
            aria-label={color.label}
            onClick={() => {
              onChange({ inkColorId: color.id });
              close();
            }}
            className={`h-8 w-8 rounded-full border transition ${
              settings.inkColorId === color.id ? "ring-2 ring-brand-600 ring-offset-2 ring-offset-white" : "hover:scale-110"
            }`}
            style={{ backgroundColor: color.value, borderColor: "rgba(0,0,0,0.12)" }}
          />
        ))}
      </div>
      <label className="mt-3 flex cursor-pointer items-center justify-between gap-2 border-t border-stone-200 pt-3 text-sm text-stone-600">
        <span>Custom</span>
        <span className="flex items-center gap-2">
          <span className="font-mono text-xs uppercase text-stone-400">{settings.customInk}</span>
          <input
            type="color"
            value={settings.customInk}
            onChange={(e) => onChange({ inkColorId: CUSTOM_INK_ID, customInk: e.target.value })}
            className={`h-8 w-8 cursor-pointer rounded-full border-0 bg-transparent p-0 ${
              settings.inkColorId === CUSTOM_INK_ID ? "ring-2 ring-brand-600 ring-offset-2 ring-offset-white" : ""
            }`}
          />
        </span>
      </label>
      <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 border-t border-stone-200 pt-3 text-sm text-stone-600">
        <span>
          Natural variation
          <span className="block text-[11px] text-stone-400">Slight irregularities, like a real pen</span>
        </span>
        <input
          type="checkbox"
          checked={settings.naturalVariation}
          onChange={(e) => onChange({ naturalVariation: e.target.checked })}
          className="h-4 w-4 shrink-0 cursor-pointer accent-brand-600"
        />
      </label>
    </div>
  );

  const textSizeStepper = (
    <Stepper title="Text size (whole page)" value={settings.textSize} min={70} max={130} step={5} unit="%" onChange={(textSize) => onChange({ textSize })} />
  );
  const lineHeightStepper = (
    <Stepper title="Line height" value={settings.lineHeight} min={6} max={12} step={0.5} unit="mm" onChange={(lineHeight) => onChange({ lineHeight })} />
  );

  const spacingSliders = (
    <div className="space-y-4 p-2.5">
      <Slider
        label="Top space"
        value={settings.headerRows}
        min={0}
        max={8}
        step={1}
        formatValue={(v) => `${v} rows (${Math.round(v * settings.lineHeight)} mm)`}
        onChange={(headerRows) => onChange({ headerRows })}
      />
      <Slider label="Letter spacing" value={settings.letterSpacing} min={0} max={2} step={0.1} unit="px" onChange={(letterSpacing) => onChange({ letterSpacing })} />
      <Slider label="Word spacing" value={settings.wordSpacing} min={0} max={6} step={0.5} unit="px" onChange={(wordSpacing) => onChange({ wordSpacing })} />
    </div>
  );

  /* ---------- Phones: every tool, in two rows ---------- */
  if (phone) {
    return (
      <div className="border-b border-stone-200 bg-white">
        <div className="flex items-center justify-between px-2 pt-1">
          <IconButton size={BAR_ICON} title="Undo" disabled={!editor?.can().undo()} onClick={() => run()?.undo().run()}>
            <UndoIcon />
          </IconButton>
          <IconButton size={BAR_ICON} title="Redo" disabled={!editor?.can().redo()} onClick={() => run()?.redo().run()}>
            <RedoIcon />
          </IconButton>
          <IconButton size={BAR_ICON} title="Bold" active={editor?.isActive("bold")} onClick={() => run()?.toggleBold().run()}>
            <span className="text-[16px] font-bold">B</span>
          </IconButton>
          <IconButton size={BAR_ICON} title="Underline" active={editor?.isActive("underline")} onClick={() => run()?.toggleMark("underline").run()}>
            <span className="text-[16px] underline underline-offset-2">U</span>
          </IconButton>
          <Dropdown sheet={`${BAR_ICON} ${markerColor ? "text-brand-700" : ""}`} title="Marker" label={<MarkerIcon color={(markerColor ?? MARKER_COLORS[0]).value} />}>
            {markerMenu}
          </Dropdown>
          <Dropdown sheet={`${BAR_ICON} ${textSize ? "text-brand-700" : ""}`} title="Text size" label={<span aria-hidden className="font-semibold"><span className="text-[12px]">A</span><span className="text-[17px]">A</span></span>}>
            {sizeMenu}
          </Dropdown>
          <Dropdown sheet={BAR_ICON} title="Align" label={<AlignIcon path={alignment.icon} />}>
            {alignMenu}
          </Dropdown>
          <Dropdown sheet={`${BAR_ICON} ${inTable ? "text-brand-700" : ""}`} title={inTable ? "Edit table" : "Insert table"} label={<TableIcon />}>
            {tableMenu}
          </Dropdown>
          <IconButton size={BAR_ICON} title={onFigure ? "Edit graph" : "Add a graph"} active={onFigure} onClick={onGraph}>
            <GraphIcon />
          </IconButton>
        </div>
        <div className="flex items-center justify-around px-2 pb-1">
          <Dropdown
            sheet={BAR_ITEM}
            title="Handwriting"
            label={
              <>
                <span aria-hidden className="text-[17px] leading-none text-stone-900" style={{ fontFamily: font.stack }}>
                  Aa
                </span>
                Handwriting
              </>
            }
          >
            {fontMenu}
          </Dropdown>
          <Dropdown
            sheet={BAR_ITEM}
            title="Paper"
            heading="Paper and page size"
            label={
              <>
                <svg {...ICON_PROPS} width="16" height="16" strokeWidth="1.3" className="text-stone-700">
                  <rect x="3" y="1.5" width="10" height="13" rx="1" />
                  <path d="M5 5h6M5 7.5h6M5 10h6" />
                </svg>
                Paper
              </>
            }
          >
            {paperMenu}
          </Dropdown>
          <Dropdown
            sheet={BAR_ITEM}
            title="Ink"
            heading="Ink color"
            label={
              <>
                <span aria-hidden className="h-4 w-4 rounded-full border" style={{ backgroundColor: ink.value, borderColor: "rgba(0,0,0,0.12)" }} />
                Ink
              </>
            }
          >
            {inkMenu}
          </Dropdown>
          <Dropdown
            sheet={BAR_ITEM}
            title="Layout"
            heading="Size and spacing"
            label={
              <>
                <svg {...ICON_PROPS} width="16" height="16" strokeWidth="1.4" strokeLinecap="round" className="text-stone-700">
                  <path d="M2 3h12M2 6.5h12M2 10h12M2 13.5h7" />
                </svg>
                Layout
              </>
            }
          >
            {() => (
              <>
                <div className="flex items-center justify-between px-2.5 py-2 text-sm text-stone-600">
                  Text size
                  {textSizeStepper}
                </div>
                <div className="flex items-center justify-between px-2.5 py-2 text-sm text-stone-600">
                  Line height
                  {lineHeightStepper}
                </div>
                {spacingSliders}
              </>
            )}
          </Dropdown>
        </div>
      </div>
    );
  }

  /* ---------- Tablets and up: the full toolbar ---------- */
  return (
    // Wraps onto a second row when the screen is too narrow for one.
    <div className="flex flex-wrap items-center gap-1 border-b border-stone-200 bg-white px-3 py-1.5">
      <IconButton title="Undo (Ctrl+Z)" disabled={!editor?.can().undo()} onClick={() => run()?.undo().run()}>
        <UndoIcon />
      </IconButton>
      <IconButton title="Redo (Ctrl+Y)" disabled={!editor?.can().redo()} onClick={() => run()?.redo().run()}>
        <RedoIcon />
      </IconButton>

      <Divider />

      <IconButton title="Bold (Ctrl+B)" active={editor?.isActive("bold")} onClick={() => run()?.toggleBold().run()}>
        <span className="text-[15px] font-bold">B</span>
      </IconButton>
      <IconButton title="Underline (Ctrl+U)" active={editor?.isActive("underline")} onClick={() => run()?.toggleMark("underline").run()}>
        <span className="text-[15px] underline underline-offset-2">U</span>
      </IconButton>

      <Dropdown
        title="Marker (Dollar 604/605 style): select text, then pick a color"
        width={230}
        label={
          <span className={`flex items-center gap-1.5 ${markerColor ? "text-brand-700" : ""}`}>
            <MarkerIcon color={(markerColor ?? MARKER_COLORS[0]).value} />
            Marker
          </span>
        }
      >
        {markerMenu}
      </Dropdown>

      <Dropdown title="Size of selected text" label={<span className="w-[46px] text-left">{textSize?.label ?? "Normal"}</span>} width={180}>
        {sizeMenu}
      </Dropdown>

      <Divider />

      {ALIGNMENTS.map((a) => (
        <IconButton
          key={a.id}
          title={`${a.label} (${a.shortcut})`}
          active={a.id === alignment.id}
          onClick={() => run()?.setTextAlign(a.id).run()}
        >
          <AlignIcon path={a.icon} />
        </IconButton>
      ))}

      <Divider />

      <Dropdown
        title={inTable ? "Edit table" : "Insert table. You can also paste a table from Excel, Sheets, Word or a chat."}
        width={inTable ? 220 : 196}
        label={
          <span className={`flex items-center gap-1.5 ${inTable ? "text-brand-700" : ""}`}>
            <TableIcon />
            Table
          </span>
        }
      >
        {tableMenu}
      </Dropdown>

      <button
        type="button"
        title={graphTitle}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onGraph}
        className={`${BUTTON} gap-1.5 ${onFigure ? "bg-brand-50 text-brand-700" : ""}`}
      >
        <GraphIcon />
        Graph
      </button>

      <Divider />

      <Dropdown
        title="Handwriting style"
        width={300}
        label={
          <span className="w-[116px] truncate text-left text-[17px] leading-none" style={{ fontFamily: font.stack }}>
            {font.name}
          </span>
        }
      >
        {fontMenu}
      </Dropdown>

      {textSizeStepper}

      <Divider />

      <Dropdown title="Paper and page size" label={`${paper.label} · ${format.short}${format.widthMm > format.heightMm ? " Landscape" : ""}`} width={320}>
        {paperMenu}
      </Dropdown>

      <Divider />

      <Dropdown
        title="Ink color"
        width={232}
        label={
          <span className="flex items-center gap-2">
            <span className="h-4 w-4 rounded-full border" style={{ backgroundColor: ink.value, borderColor: "rgba(0,0,0,0.12)" }} />
            Ink
          </span>
        }
      >
        {inkMenu}
      </Dropdown>

      <Divider />

      <span className="ml-1 mr-1 shrink-0 text-[12px] text-stone-400">Lines</span>
      {lineHeightStepper}

      <Dropdown title="Spacing" label="Spacing" width={320}>
        {() => spacingSliders}
      </Dropdown>
    </div>
  );
}
