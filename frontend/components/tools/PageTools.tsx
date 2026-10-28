"use client";

import { useState } from "react";
import PdfExportDialog from "@/components/editor/PdfExportDialog";
import FileDrop from "./FileDrop";
import { usePdfPages, type PageItem } from "./usePdfPages";
import Workspace, { PanelOptions, PanelSection } from "./Workspace";
import { CardButton, ErrorNote, RotateIcon, Thumb } from "./parts";
import {
  addPageNumbers,
  addWatermark,
  baseName,
  isPdf,
  PDF_ACCEPT,
  pdfBlob,
  pdfToImages,
  rotatePdf,
  type NumberFormat,
  type NumberPosition,
} from "@/lib/pdf-tools";

/** One PDF opened with page thumbnails: the start of every tool here. */
function useOnePdf() {
  const state = usePdfPages();
  const open = (files: File[]) => {
    if (!isPdf(files[0])) return state.setError("Please choose a PDF file.");
    state.add(files[0]);
  };
  const picker = (
    <>
      {state.error && <ErrorNote message={state.error} onClose={() => state.setError(null)} />}
      {state.loading ? (
        <p className="py-16 text-center text-sm text-stone-500">Opening your PDF...</p>
      ) : (
        <FileDrop accept={PDF_ACCEPT} onFiles={open} label="Select PDF file" />
      )}
    </>
  );
  return { ...state, picker, source: state.sources[0] };
}

const GRID = "grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5";

function Tile({ page, children, tileRef, rotation = 0 }: { page: PageItem; children?: React.ReactNode; tileRef: (el: HTMLElement | null) => void; rotation?: number }) {
  return (
    <div ref={tileRef} className="page-tile relative rounded-xl border border-stone-200 bg-white p-2 shadow-sm">
      <div className="relative">
        <Thumb src={page.thumb} rotation={rotation} alt={`Page ${page.index + 1}`} />
        {children}
      </div>
      <span className="mt-1.5 block text-center text-xs font-medium text-stone-500">{page.index + 1}</span>
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-brand-600 focus:ring-1 focus:ring-brand-600";

/* ---------- Rotate ---------- */

export function RotateTool() {
  const { source, pages, setPages, reset, error, setError, watch, picker } = useOnePdf();
  const [exporting, setExporting] = useState(false);
  if (!source) return picker;

  const turn = (by: number, key?: string) =>
    setPages((prev) => prev.map((p) => (key && p.key !== key ? p : { ...p, rotation: (p.rotation + by + 360) % 360 })));
  const turned = pages.filter((p) => p.rotation).length;

  return (
    <Workspace
      title="Rotate PDF"
      onStartOver={reset}
      error={error}
      onErrorClose={() => setError(null)}
      info={turned ? `${turned} of ${pages.length} pages turned` : "Turn single pages or all of them."}
      action={{ label: "Rotate PDF", disabled: turned === 0, onClick: () => setExporting(true) }}
      panel={
        <PanelSection title="All pages">
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => turn(-90)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50">
              <span className="-scale-x-100">
                <RotateIcon />
              </span>
              Left
            </button>
            <button type="button" onClick={() => turn(90)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50">
              <RotateIcon /> Right
            </button>
          </div>
          <button type="button" onClick={() => setPages((prev) => prev.map((p) => ({ ...p, rotation: 0 })))} className="mt-3 text-sm text-stone-500 underline hover:text-stone-800">
            Reset all
          </button>
        </PanelSection>
      }
    >
      <div className={GRID}>
        {pages.map((p) => (
          <Tile key={p.key} page={p} rotation={p.rotation} tileRef={watch(p.key)}>
            <div className="absolute right-1 top-1">
              <CardButton label={`Rotate page ${p.index + 1}`} onClick={() => turn(90, p.key)}>
                <RotateIcon />
              </CardButton>
            </div>
          </Tile>
        ))}
      </div>
      {exporting && (
        <PdfExportDialog
          doneTitle="PDF has been rotated!"
          continueFrom="rotate-pdf"
          onClose={() => setExporting(false)}
          build={async (onProgress, isCancelled) => {
            const bytes = await rotatePdf(source.bytes, pages.map((p) => p.rotation), onProgress, isCancelled);
            return bytes && pdfBlob(bytes);
          }}
          filename={`${baseName(source.name)}-rotated.pdf`}
        />
      )}
    </Workspace>
  );
}

/* ---------- Page numbers ---------- */

const POSITIONS: { id: NumberPosition; title: string }[] = [
  { id: "top-left", title: "↖" },
  { id: "top-center", title: "↑" },
  { id: "top-right", title: "↗" },
  { id: "bottom-left", title: "↙" },
  { id: "bottom-center", title: "↓" },
  { id: "bottom-right", title: "↘" },
];
const FORMATS: { id: NumberFormat; title: string }[] = [
  { id: "n", title: "1" },
  { id: "page-n", title: "Page 1" },
  { id: "n-of-total", title: "Page 1 of 9" },
];

export function PageNumbersTool() {
  const { source, pages, reset, error, setError, watch, picker } = useOnePdf();
  const [position, setPosition] = useState<NumberPosition>("bottom-center");
  const [format, setFormat] = useState<NumberFormat>("n");
  const [start, setStart] = useState(1);
  const [size, setSize] = useState(12);
  const [exporting, setExporting] = useState(false);
  if (!source) return picker;

  const last = start + pages.length - 1;
  const label = (i: number) => (format === "n" ? `${start + i}` : format === "page-n" ? `Page ${start + i}` : `Page ${start + i} of ${last}`);
  const [v, h] = position.split("-");

  return (
    <Workspace
      title="Page numbers"
      onStartOver={reset}
      error={error}
      onErrorClose={() => setError(null)}
      info={`Numbers ${start} to ${last}`}
      action={{ label: "Add page numbers", onClick: () => setExporting(true) }}
      panel={
        <>
          <PanelSection title="Position">
            <PanelOptions label="Position" columns={3} options={POSITIONS} value={position} onChange={setPosition} />
          </PanelSection>
          <PanelSection title="Text">
            <PanelOptions label="Text" columns={3} options={FORMATS} value={format} onChange={setFormat} />
          </PanelSection>
          <PanelSection title="Numbers">
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm text-stone-700">
                First number
                <input type="number" min={0} value={start} onChange={(e) => setStart(Math.max(0, Number(e.target.value) || 0))} className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-sm text-stone-700">
                Size (pt)
                <input type="number" min={6} max={48} value={size} onChange={(e) => setSize(Math.min(48, Math.max(6, Number(e.target.value) || 12)))} className={`${inputClass} mt-1.5`} />
              </label>
            </div>
          </PanelSection>
        </>
      }
    >
      <div className={GRID}>
        {pages.map((p, i) => (
          <Tile key={p.key} page={p} tileRef={watch(p.key)}>
            <span
              className={`pointer-events-none absolute rounded bg-brand-600 px-1 text-[10px] font-semibold text-white ${v === "top" ? "top-3" : "bottom-3"} ${
                h === "left" ? "left-4" : h === "right" ? "right-4" : "left-1/2 -translate-x-1/2"
              }`}
            >
              {label(i)}
            </span>
          </Tile>
        ))}
      </div>
      {exporting && (
        <PdfExportDialog
          doneTitle="Page numbers have been added!"
          continueFrom="add-page-numbers"
          onClose={() => setExporting(false)}
          build={async (onProgress, isCancelled) => {
            const bytes = await addPageNumbers(source.bytes, { position, format, start, size }, onProgress, isCancelled);
            return bytes && pdfBlob(bytes);
          }}
          filename={`${baseName(source.name)}-numbered.pdf`}
        />
      )}
    </Workspace>
  );
}

/* ---------- Watermark ---------- */

const COLORS = [
  { value: "#9ca3af", name: "Grey" },
  { value: "#c81e1e", name: "Red" },
  { value: "#1d3fa8", name: "Blue" },
  { value: "#111111", name: "Black" },
];
const OPACITIES: { id: number; title: string }[] = [
  { id: 0.15, title: "Light" },
  { id: 0.3, title: "Medium" },
  { id: 0.6, title: "Strong" },
];

export function WatermarkTool() {
  const { source, pages, reset, error, setError, watch, picker } = useOnePdf();
  const [text, setText] = useState("CONFIDENTIAL");
  const [size, setSize] = useState(60);
  const [opacity, setOpacity] = useState(0.3);
  const [color, setColor] = useState(COLORS[0].value);
  const [diagonal, setDiagonal] = useState(true);
  const [exporting, setExporting] = useState(false);
  if (!source) return picker;

  return (
    <Workspace
      title="Add watermark"
      onStartOver={reset}
      error={error}
      onErrorClose={() => setError(null)}
      info={text.trim() ? `On all ${pages.length} pages` : "Type the watermark text."}
      action={{ label: "Add watermark", disabled: !text.trim(), onClick: () => setExporting(true) }}
      panel={
        <>
          <PanelSection title="Text">
            <input value={text} maxLength={60} onChange={(e) => setText(e.target.value)} className={inputClass} aria-label="Watermark text" />
          </PanelSection>
          <PanelSection title="Look">
            <PanelOptions label="Opacity" columns={3} options={OPACITIES} value={opacity} onChange={setOpacity} />
            <div className="mt-3 flex items-center gap-2">
              {COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  aria-label={c.name}
                  aria-pressed={color === c.value}
                  className={`h-8 w-8 rounded-full border-2 ${color === c.value ? "border-stone-900" : "border-transparent"}`}
                >
                  <span className="block h-full w-full rounded-full border-2 border-white" style={{ background: c.value }} />
                </button>
              ))}
            </div>
            <label className="mt-4 block text-sm text-stone-700">
              Size: {size} pt
              <input type="range" min={20} max={120} value={size} onChange={(e) => setSize(Number(e.target.value))} className="mt-1.5 w-full accent-[rgb(var(--accent))]" />
            </label>
            <div className="mt-3">
              <PanelOptions
                label="Angle"
                columns={2}
                options={[
                  { id: "diagonal", title: "Diagonal" },
                  { id: "straight", title: "Straight" },
                ]}
                value={diagonal ? "diagonal" : "straight"}
                onChange={(v) => setDiagonal(v === "diagonal")}
              />
            </div>
          </PanelSection>
        </>
      }
    >
      <div className={GRID}>
        {pages.map((p) => (
          <Tile key={p.key} page={p} tileRef={watch(p.key)}>
            <span
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden whitespace-nowrap font-bold"
              style={{ color, opacity, fontSize: `${Math.max(8, size / 5)}px`, transform: diagonal ? "rotate(-50deg)" : undefined }}
            >
              {text}
            </span>
          </Tile>
        ))}
      </div>
      {exporting && (
        <PdfExportDialog
          doneTitle="Watermark has been added!"
          continueFrom="add-watermark"
          onClose={() => setExporting(false)}
          build={async (onProgress, isCancelled) => {
            const bytes = await addWatermark(source.bytes, { text: text.trim(), size, opacity, color, diagonal }, onProgress, isCancelled);
            return bytes && pdfBlob(bytes);
          }}
          filename={`${baseName(source.name)}-watermarked.pdf`}
        />
      )}
    </Workspace>
  );
}

/* ---------- PDF to JPG ---------- */

const QUALITIES: { id: number; title: string; body: string }[] = [
  { id: 150, title: "Normal quality", body: "Good for screens and sharing." },
  { id: 300, title: "High quality", body: "Sharp enough for printing. Bigger files." },
];

export function PdfToJpgTool() {
  const { source, pages, reset, error, setError, watch, picker } = useOnePdf();
  const [dpi, setDpi] = useState(150);
  const [exporting, setExporting] = useState(false);
  if (!source) return picker;
  const name = baseName(source.name);
  const one = pages.length === 1;

  return (
    <Workspace
      title="PDF to JPG"
      onStartOver={reset}
      error={error}
      onErrorClose={() => setError(null)}
      info={one ? "1 JPG image" : `${pages.length} JPG images in one .zip`}
      action={{ label: "Convert to JPG", onClick: () => setExporting(true) }}
      panel={
        <PanelSection title="Image quality">
          <PanelOptions label="Image quality" options={QUALITIES} value={dpi} onChange={setDpi} />
        </PanelSection>
      }
    >
      <div className={GRID}>
        {pages.map((p) => (
          <Tile key={p.key} page={p} tileRef={watch(p.key)} />
        ))}
      </div>
      {exporting && (
        <PdfExportDialog
          doneTitle={one ? "Your page is now a JPG!" : "Your pages are now JPGs!"}
          continueFrom="pdf-to-jpg"
          onClose={() => setExporting(false)}
          build={(onProgress, isCancelled) => pdfToImages(source.bytes, name, { dpi }, onProgress, isCancelled)}
          filename={one ? `${name}.jpg` : `${name}-images.zip`}
        />
      )}
    </Workspace>
  );
}
