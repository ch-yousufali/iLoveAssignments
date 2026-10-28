"use client";

import { useEffect, useRef, useState } from "react";
import PdfExportDialog from "@/components/editor/PdfExportDialog";
import FileDrop from "./FileDrop";
import SignatureDialog, { type Signature } from "./SignatureDialog";
import { usePdfPages } from "./usePdfPages";
import Workspace, { PanelSection } from "./Workspace";
import { ErrorNote, newId, TrashIcon } from "./parts";
import {
  applyEdits,
  baseName,
  EDIT_IMAGE_ACCEPT,
  isPdf,
  PDF_ACCEPT,
  pdfBlob,
  prepareOverlayImage,
  readPageSizes,
  TEXT_LINE_HEIGHT,
  ToolError,
  type Overlay,
} from "@/lib/pdf-tools";

type Tool = "select" | "text" | "highlight" | "place";
type Item = Overlay & { id: string; url?: string };
type Size = { width: number; height: number };

/** Something waiting to be placed with a click: a signature or an image. */
interface Pending {
  bytes: Uint8Array;
  format: "png" | "jpg";
  /** Height / width of the picture. */
  aspect: number;
  url: string;
  /** Width as a share of the page. */
  width: number;
  label: string;
}

const TEXT_COLORS = [
  { name: "Black", value: "#111111" },
  { name: "Blue", value: "#1d3fa8" },
  { name: "Red", value: "#c81e1e" },
];
const HIGHLIGHT_COLORS = [
  { name: "Yellow", value: "#fde047" },
  { name: "Green", value: "#86efac" },
  { name: "Pink", value: "#f9a8d4" },
  { name: "Blue", value: "#93c5fd" },
];
const TEXT_SIZES = [8, 10, 12, 14, 16, 20, 24, 32, 40];
const FONT = "Helvetica, Arial, sans-serif";

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

const TOOL_BUTTONS: { id: "select" | "text" | "highlight" | "signature" | "image"; label: string; icon: React.ReactNode }[] = [
  { id: "select", label: "Select", icon: <path d="M3 2l9 5-4 1.2L6.5 12z" /> },
  { id: "text", label: "Text", icon: <path d="M3 3.5h10M8 3.5V13M6 13h4" /> },
  { id: "highlight", label: "Highlight", icon: <path d="M2.5 13.5h11M4.5 10.5l6-6 2 2-6 6H4.5z" /> },
  { id: "signature", label: "Signature", icon: <path d="M2 11.5c2-4 3.5-7 4.5-6s-2 6-.5 6.2S9 8 10 8.5s.2 2.6 1.2 2.6 1.8-1 2.8-1.6M2 14h12" /> },
  { id: "image", label: "Image", icon: <path d="M2.5 3h11v10h-11zM2.5 11l3.5-3.5 3 3 2-2 2.5 2.5M10.5 6.2h.01" /> },
];

export default function EditTool() {
  const { sources, pages, add, reset: resetPages, error, setError, loading, watch } = usePdfPages({ thumbWidth: 900 });
  const [sizes, setSizes] = useState<Size[] | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [tool, setTool] = useState<Tool>("select");
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [signing, setSigning] = useState(false);
  const [draft, setDraft] = useState<{ page: number; x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [textSize, setTextSize] = useState(14);
  const [textColor, setTextColor] = useState(TEXT_COLORS[0].value);
  const [highlightColor, setHighlightColor] = useState(HIGHLIGHT_COLORS[0].value);
  const [exporting, setExporting] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);

  const source = sources[0];

  useEffect(() => {
    if (!source) return setSizes(null);
    let live = true;
    readPageSizes(source.bytes).then(
      (s) => live && setSizes(s),
      () => live && setError("This PDF could not be read."),
    );
    return () => {
      live = false;
    };
  }, [source, setError]);

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const selectedItem = items.find((it) => it.id === selected) ?? null;

  const update = (id: string, change: Partial<Item>) =>
    setItems((prev) => prev.map((it) => (it.id === id ? ({ ...it, ...change } as Item) : it)));

  const remove = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    setSelected((s) => (s === id ? null : s));
    setEditing((s) => (s === id ? null : s));
  };

  // Finished typing: an empty text box is dropped.
  const stopEditing = () => {
    if (editing) setItems((prev) => prev.filter((it) => it.id !== editing || it.kind !== "text" || it.text.trim()));
    setEditing(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editing || signing || exporting) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selected) {
        e.preventDefault();
        remove(selected);
      } else if (e.key === "Escape") {
        setSelected(null);
        setPending(null);
        setTool("select");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, signing, exporting, selected]);

  const open = (files: File[]) => {
    const file = files[0];
    if (!isPdf(file)) return setError("Please choose a PDF file.");
    add(file);
  };

  const reset = () => {
    resetPages();
    setItems([]);
    setSelected(null);
    setEditing(null);
    setPending(null);
    setTool("select");
  };

  const keepUrl = (url: string) => {
    urls.current.push(url);
    return url;
  };

  const pickTool = (id: (typeof TOOL_BUTTONS)[number]["id"]) => {
    stopEditing();
    setPending(null);
    if (id === "signature") return setSigning(true);
    if (id === "image") return imageInput.current?.click();
    setTool(id);
    if (id !== "select") setSelected(null);
  };

  const onImage = async (file: File | undefined) => {
    if (!file) return;
    try {
      const img = await prepareOverlayImage(file);
      setPending({ ...img, url: keepUrl(img.url), width: 0.4, label: "image" });
      setTool("place");
    } catch (err) {
      setError(err instanceof ToolError ? err.message : "That image could not be added.");
    }
  };

  const onSignature = (sig: Signature) => {
    setSigning(false);
    setPending({ bytes: sig.bytes, format: "png", aspect: sig.aspect, url: keepUrl(sig.url), width: 0.28, label: "signature" });
    setTool("place");
  };

  /** Pointer position as shares of the page box. */
  const pagePoint = (e: React.PointerEvent, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    return { u: clamp((e.clientX - rect.left) / rect.width, 0, 1), v: clamp((e.clientY - rect.top) / rect.height, 0, 1) };
  };

  const onPageDown = (e: React.PointerEvent<HTMLDivElement>, page: number) => {
    if (e.button !== 0 || !sizes) return;
    const { u, v } = pagePoint(e, e.currentTarget);
    const size = sizes[page];
    if (editing) {
      stopEditing();
      if (tool === "select") return;
    }
    if (tool === "text") {
      // Placed on click (onPageClick): by then the browser has moved focus
      // for this press, so it cannot steal it from the new text box.
    } else if (tool === "highlight") {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraft({ page, x0: u, y0: v, x1: u, y1: v });
    } else if (tool === "place" && pending) {
      const w = Math.min(pending.width, 1);
      const h = Math.min((w * pending.aspect * size.width) / size.height, 1);
      const id = newId();
      setItems((prev) => [
        ...prev,
        {
          id,
          kind: "image",
          page,
          x: clamp(u - w / 2, 0, 1 - w),
          y: clamp(v - h / 2, 0, 1 - h),
          w,
          h,
          bytes: pending.bytes,
          format: pending.format,
          url: pending.url,
        },
      ]);
      setSelected(id);
      setPending(null);
      setTool("select");
    } else {
      setSelected(null);
    }
  };

  const onPageClick = (e: React.MouseEvent<HTMLDivElement>, page: number) => {
    if (tool !== "text" || !sizes || (e.target as HTMLElement).closest("[data-item]")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const u = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const v = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    const id = newId();
    // The click lands on the middle of the first line.
    const y = clamp(v - (textSize * TEXT_LINE_HEIGHT) / 2 / sizes[page].height, 0, 1);
    setItems((prev) => [...prev, { id, kind: "text", page, x: u, y, text: "", size: textSize, color: textColor }]);
    setSelected(id);
    setEditing(id);
    setTool("select");
  };

  const onPageMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draft) return;
    const { u, v } = pagePoint(e, e.currentTarget);
    setDraft({ ...draft, x1: u, y1: v });
  };

  const onPageUp = () => {
    if (!draft) return;
    const x = Math.min(draft.x0, draft.x1);
    const y = Math.min(draft.y0, draft.y1);
    const w = Math.abs(draft.x1 - draft.x0);
    const h = Math.abs(draft.y1 - draft.y0);
    setDraft(null);
    if (w < 0.01 || h < 0.004) return;
    const id = newId();
    setItems((prev) => [...prev, { id, kind: "highlight", page: draft.page, x, y, w, h, color: highlightColor }]);
    setSelected(id);
  };

  /** Drags an item (or its corner handle) with the pointer. */
  const startDrag = (e: React.PointerEvent, item: Item, mode: "move" | "resize") => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (editing === item.id) return;
    if (editing) stopEditing();
    const pageEl = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-page]");
    if (!pageEl) return;
    e.preventDefault();
    const rect = pageEl.getBoundingClientRect();
    const start = { x: e.clientX, y: e.clientY };
    const wasSelected = selected === item.id;
    setSelected(item.id);
    let moved = false;
    const onMove = (ev: PointerEvent) => {
      const du = (ev.clientX - start.x) / rect.width;
      const dv = (ev.clientY - start.y) / rect.height;
      if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 3) return;
      moved = true;
      if (mode === "move") {
        const w = item.kind === "text" ? 0.02 : item.w;
        const h = item.kind === "text" ? 0.01 : item.h;
        update(item.id, { x: clamp(item.x + du, 0, 1 - w), y: clamp(item.y + dv, 0, 1 - h) });
      } else if (item.kind === "image") {
        // Pictures keep their shape.
        const w = clamp(item.w + du, 0.03, 1 - item.x);
        const h = (w * item.h) / item.w;
        if (item.y + h <= 1) update(item.id, { w, h });
      } else if (item.kind === "highlight") {
        update(item.id, { w: clamp(item.w + du, 0.01, 1 - item.x), h: clamp(item.h + dv, 0.004, 1 - item.y) });
      }
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      // A second tap on a text box opens it for typing.
      if (!moved && wasSelected && item.kind === "text" && mode === "move") setEditing(item.id);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const build = async (onProgress: (done: number, total: number) => void, isCancelled: () => boolean) => {
    const overlays = items
      .filter((it) => it.kind !== "text" || it.text.trim())
      .map(({ id: _id, url: _url, ...o }) => o as Overlay);
    const bytes = await applyEdits(source.bytes, overlays, onProgress, isCancelled);
    return bytes && pdfBlob(bytes);
  };

  const hiddenImageInput = (
    <input
      ref={imageInput}
      type="file"
      accept={EDIT_IMAGE_ACCEPT}
      className="hidden"
      onChange={(e) => {
        onImage(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  if (!source) {
    return (
      <>
        {error && <ErrorNote message={error} onClose={() => setError(null)} />}
        {loading ? (
          <p className="py-16 text-center text-sm text-stone-500">Opening your PDF...</p>
        ) : (
          <FileDrop accept={PDF_ACCEPT} onFiles={open} label="Select PDF file" />
        )}
      </>
    );
  }

  const showTextOptions = tool === "text" || selectedItem?.kind === "text";
  const showHighlightOptions = tool === "highlight" || selectedItem?.kind === "highlight";
  const activeButton = tool === "place" ? (pending?.label === "signature" ? "signature" : "image") : tool;
  const currentSize = selectedItem?.kind === "text" ? selectedItem.size : textSize;
  const currentTextColor = selectedItem?.kind === "text" ? selectedItem.color : textColor;
  const currentHighlight = selectedItem?.kind === "highlight" ? selectedItem.color : highlightColor;

  const setSize = (size: number) => {
    setTextSize(size);
    if (selectedItem?.kind === "text") update(selectedItem.id, { size });
  };
  const stepSize = (dir: 1 | -1) => {
    const i = TEXT_SIZES.findIndex((s) => s >= currentSize);
    const at = i === -1 ? TEXT_SIZES.length - 1 : i;
    setSize(TEXT_SIZES[clamp(TEXT_SIZES[at] === currentSize ? at + dir : dir > 0 ? at : at - 1, 0, TEXT_SIZES.length - 1)]);
  };

  const hint =
    tool === "text"
      ? "Click on a page where the text should go."
      : tool === "highlight"
        ? "Drag over the part of the page to highlight."
        : tool === "place"
          ? `Click on a page to place the ${pending?.label}.`
          : "Pick a tool, then click on a page. Drag anything you added to move it.";

  const saveable = items.some((it) => it.kind !== "text" || it.text.trim());
  const counts = (["text", "highlight", "image"] as const)
    .map((kind) => ({ kind, n: items.filter((it) => it.kind === kind).length }))
    .filter((c) => c.n);

  return (
    <Workspace
      title="Edit PDF"
      onStartOver={reset}
      error={error}
      onErrorClose={() => setError(null)}
      info={items.length ? `${items.length} ${items.length === 1 ? "change" : "changes"}` : "Nothing added yet"}
      action={{
        label: "Save PDF",
        disabled: !saveable,
        onClick: () => {
          stopEditing();
          setExporting(true);
        },
      }}
      panel={
        <>
          <p className="mb-6 rounded-xl bg-brand-50 p-4 text-sm leading-relaxed text-stone-700">{hint}</p>
          <PanelSection title="Your changes">
            {counts.length ? (
              <ul className="space-y-1.5 text-sm text-stone-700">
                {counts.map((c) => (
                  <li key={c.kind} className="flex justify-between">
                    <span className="capitalize">{c.kind === "image" ? "Images and signatures" : c.kind === "text" ? "Text" : "Highlights"}</span>
                    <span className="text-stone-400">{c.n}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-400">Add text, highlights, a signature or an image with the toolbar.</p>
            )}
          </PanelSection>
          <p className="truncate text-xs text-stone-400" title={source.name}>
            {source.name} · {pages.length} {pages.length === 1 ? "page" : "pages"}
          </p>
        </>
      }
    >
      {hiddenImageInput}

      {/* Sticks to the top of the work area while the pages scroll. */}
      <div className="sticky top-0 z-30 mb-4 rounded-2xl border border-stone-200 bg-white/95 p-2 shadow-card backdrop-blur">
        <div className="flex flex-wrap items-center gap-1">
          {TOOL_BUTTONS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => pickTool(b.id)}
              aria-pressed={activeButton === b.id}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                activeButton === b.id ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
              }`}
            >
              <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                {b.icon}
              </svg>
              {b.label}
            </button>
          ))}

          {(showTextOptions || showHighlightOptions || selectedItem) && <span className="mx-1 hidden h-6 w-px bg-stone-200 sm:block" />}

          {showTextOptions && (
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => stepSize(-1)} aria-label="Smaller text" className="h-8 w-8 rounded-lg text-stone-600 hover:bg-stone-100">
                −
              </button>
              <span className="w-12 text-center text-sm tabular-nums text-stone-700">{currentSize} pt</span>
              <button type="button" onClick={() => stepSize(1)} aria-label="Bigger text" className="h-8 w-8 rounded-lg text-stone-600 hover:bg-stone-100">
                +
              </button>
              <Swatches
                colors={TEXT_COLORS}
                value={currentTextColor}
                what="text"
                onPick={(color) => {
                  setTextColor(color);
                  if (selectedItem?.kind === "text") update(selectedItem.id, { color });
                }}
              />
            </div>
          )}

          {showHighlightOptions && (
            <Swatches
              colors={HIGHLIGHT_COLORS}
              value={currentHighlight}
              what="highlight"
              onPick={(color) => {
                setHighlightColor(color);
                if (selectedItem?.kind === "highlight") update(selectedItem.id, { color });
              }}
            />
          )}

          {selectedItem && (
            <button
              type="button"
              onClick={() => remove(selectedItem.id)}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
            >
              <TrashIcon /> Delete
            </button>
          )}
        </div>
        <p className="px-2 pb-1 pt-1.5 text-xs text-stone-500">{hint}</p>
      </div>

      {!sizes ? (
        <p className="py-16 text-center text-sm text-stone-500">Opening your PDF...</p>
      ) : (
        <div className="flex flex-col items-center gap-6">
          {pages.map((p, i) => {
            const size = sizes[i];
            if (!size) return null;
            const box = draft?.page === i ? draft : null;
            return (
              <div key={p.key} className="w-full max-w-3xl">
                <div
                  ref={watch(p.key)}
                  data-page={i}
                  onPointerDown={(e) => onPageDown(e, i)}
                  onClick={(e) => onPageClick(e, i)}
                  onPointerMove={onPageMove}
                  onPointerUp={onPageUp}
                  onPointerCancel={() => setDraft(null)}
                  className={`relative w-full select-none overflow-hidden bg-paper shadow-page ${
                    tool === "highlight" ? "touch-none" : ""
                  } ${tool === "text" ? "cursor-text" : tool === "select" ? "cursor-default" : "cursor-crosshair"}`}
                  style={{ aspectRatio: `${size.width} / ${size.height}`, containerType: "inline-size" }}
                >
                  {p.thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.thumb} alt={`Page ${i + 1}`} draggable={false} className="pointer-events-none absolute inset-0 h-full w-full" />
                  ) : (
                    <span className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border-2 border-stone-300 border-t-brand-600" aria-label="Loading" />
                  )}

                  {items
                    .filter((it) => it.page === i)
                    .map((it) => (
                      <ItemView
                        key={it.id}
                        item={it}
                        pageWidth={size.width}
                        selected={selected === it.id}
                        editing={editing === it.id}
                        onDown={(e, mode) => startDrag(e, it, mode)}
                        onText={(text) => update(it.id, { text })}
                        onDoneEditing={stopEditing}
                      />
                    ))}

                  {box && (
                    <div
                      className="pointer-events-none absolute mix-blend-multiply"
                      style={{
                        left: `${Math.min(box.x0, box.x1) * 100}%`,
                        top: `${Math.min(box.y0, box.y1) * 100}%`,
                        width: `${Math.abs(box.x1 - box.x0) * 100}%`,
                        height: `${Math.abs(box.y1 - box.y0) * 100}%`,
                        background: highlightColor,
                      }}
                    />
                  )}
                </div>
                <p className="mt-2 text-center text-xs text-stone-400">
                  Page {i + 1} of {pages.length}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {signing && <SignatureDialog onDone={onSignature} onClose={() => setSigning(false)} />}
      {exporting && <PdfExportDialog
          doneTitle="PDF has been edited!"
          continueFrom="edit-pdf" onClose={() => setExporting(false)} build={build} filename={`${baseName(source.name)}-edited.pdf`} />}
    </Workspace>
  );
}

function Swatches({ colors, value, what, onPick }: { colors: { name: string; value: string }[]; value: string; what: string; onPick: (c: string) => void }) {
  return (
    <div className="flex items-center gap-1">
      {colors.map((c) => (
        <button
          key={c.value}
          type="button"
          onClick={() => onPick(c.value)}
          aria-label={`${c.name} ${what}`}
          title={`${c.name} ${what}`}
          aria-pressed={value === c.value}
          className={`h-7 w-7 rounded-full border-2 transition ${value === c.value ? "border-stone-900" : "border-transparent hover:border-stone-300"}`}
        >
          <span className="block h-full w-full rounded-full border-2 border-white" style={{ background: c.value }} />
        </button>
      ))}
    </div>
  );
}

interface ItemViewProps {
  item: Item;
  /** Page width in points, to size text the same as in the PDF. */
  pageWidth: number;
  selected: boolean;
  editing: boolean;
  onDown: (e: React.PointerEvent, mode: "move" | "resize") => void;
  onText: (text: string) => void;
  onDoneEditing: () => void;
}

function ItemView({ item, pageWidth, selected, editing, onDown, onText, onDoneEditing }: ItemViewProps) {
  const ring = selected ? "outline outline-2 outline-offset-2 outline-brand-600" : "hover:outline hover:outline-1 hover:outline-stone-400";
  const handle = selected && item.kind !== "text" && (
    <span
      onPointerDown={(e) => onDown(e, "resize")}
      aria-hidden
      className="absolute -bottom-2 -right-2 h-4 w-4 cursor-nwse-resize touch-none rounded-full border-2 border-white bg-brand-600 shadow"
    />
  );

  if (item.kind === "text") {
    const style: React.CSSProperties = {
      // Container units: the text scales with the page, as on paper.
      fontSize: `${(item.size / pageWidth) * 100}cqw`,
      lineHeight: TEXT_LINE_HEIGHT,
      fontFamily: FONT,
      color: item.color,
    };
    return (
      <div
        data-item
        onPointerDown={(e) => onDown(e, "move")}
        className={`absolute touch-none whitespace-pre ${editing ? "cursor-text" : "cursor-move"} ${ring}`}
        style={{ left: `${item.x * 100}%`, top: `${item.y * 100}%`, ...style }}
      >
        {editing ? (
          <div className="relative min-w-[2ch]">
            {/* Sizes the box to the text; the textarea sits on top. */}
            <span aria-hidden className="invisible">
              {item.text + " "}
            </span>
            <textarea
              autoFocus
              value={item.text}
              onChange={(e) => onText(e.target.value)}
              onBlur={onDoneEditing}
              onKeyDown={(e) => e.key === "Escape" && (e.currentTarget as HTMLTextAreaElement).blur()}
              placeholder="Type here"
              spellCheck={false}
              aria-label="Text"
              className="absolute inset-0 m-0 h-full w-full resize-none overflow-hidden border-0 bg-brand-50/40 p-0 outline-none placeholder:text-stone-400"
              style={{ ...style, minWidth: "6ch" }}
            />
          </div>
        ) : (
          item.text || " "
        )}
      </div>
    );
  }

  const box = { left: `${item.x * 100}%`, top: `${item.y * 100}%`, width: `${item.w * 100}%`, height: `${item.h * 100}%` };

  if (item.kind === "highlight") {
    return (
      <div data-item onPointerDown={(e) => onDown(e, "move")} className={`absolute cursor-move touch-none ${ring}`} style={box}>
        <div className="h-full w-full mix-blend-multiply" style={{ background: item.color }} />
        {handle}
      </div>
    );
  }

  return (
    <div data-item onPointerDown={(e) => onDown(e, "move")} className={`absolute cursor-move touch-none ${ring}`} style={box}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.url} alt="" draggable={false} className="pointer-events-none h-full w-full" />
      {handle}
    </div>
  );
}
