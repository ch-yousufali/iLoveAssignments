"use client";

import { memo, useCallback, useState } from "react";
import PdfExportDialog from "@/components/editor/PdfExportDialog";
import FileDrop from "./FileDrop";
import { usePdfPages, type PageItem } from "./usePdfPages";
import { ActionBar, ErrorNote, MainButton, Thumb } from "./parts";
import { baseName, buildPdf, isPdf, PDF_ACCEPT, pdfBlob, splitToZip } from "@/lib/pdf-tools";

type Mode = "pick" | "every";

const MODES: { id: Mode; title: string; body: string }[] = [
  { id: "pick", title: "Pick pages", body: "Tap the pages you want. They are saved as one new PDF." },
  { id: "every", title: "Every page separately", body: "Each page becomes its own PDF, all in one .zip file." },
];

export default function SplitTool() {
  const { sources, pages, add, reset, error, setError, loading, watch } = usePdfPages();
  const [mode, setMode] = useState<Mode>("pick");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [exporting, setExporting] = useState(false);

  const open = (files: File[]) => {
    const file = files[0];
    if (!isPdf(file)) return setError("Please choose a PDF file.");
    setSelected(new Set());
    add(file);
  };

  const toggle = useCallback(
    (index: number) =>
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(index)) next.delete(index);
        else next.add(index);
        return next;
      }),
    [],
  );

  if (sources.length === 0) {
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

  const source = sources[0];
  const name = baseName(source.name);
  const picked = Array.from(selected).sort((a, b) => a - b);

  const build = async (onProgress: (done: number, total: number) => void, isCancelled: () => boolean) => {
    if (mode === "every") return splitToZip(source.bytes, name, onProgress, isCancelled);
    const bytes = await buildPdf(
      [source.bytes],
      picked.map((index) => ({ src: 0, index, rotation: 0 })),
      onProgress,
      isCancelled,
    );
    return bytes && pdfBlob(bytes);
  };

  return (
    <div>
      {error && <ErrorNote message={error} onClose={() => setError(null)} />}

      <div className="mb-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="How to split">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={mode === m.id}
            onClick={() => setMode(m.id)}
            className={`rounded-xl border p-4 text-left transition ${
              mode === m.id ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-stone-200 bg-white hover:border-stone-300"
            }`}
          >
            <span className="block text-sm font-semibold text-stone-900">{m.title}</span>
            <span className="mt-1 block text-xs text-stone-500">{m.body}</span>
          </button>
        ))}
      </div>

      {mode === "pick" && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <button
            type="button"
            onClick={() => setSelected(new Set(pages.map((p) => p.index)))}
            className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium text-stone-700 hover:bg-stone-50"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium text-stone-700 hover:bg-stone-50"
          >
            Clear
          </button>
          <span className="text-stone-500">{source.name}</span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {pages.map((p) => (
          <PageTile
            key={p.key}
            page={p}
            pickable={mode === "pick"}
            on={mode === "pick" && selected.has(p.index)}
            onToggle={toggle}
            tileRef={watch(p.key)}
          />
        ))}
      </div>

      <ActionBar
        info={
          mode === "every"
            ? `${pages.length} separate PDFs in one .zip`
            : picked.length
              ? `${picked.length} of ${pages.length} pages picked`
              : "Tap the pages you want to keep."
        }
      >
        <button
          type="button"
          onClick={() => {
            reset();
            setSelected(new Set());
          }}
          className="rounded-lg px-3 py-2 text-sm text-stone-500 hover:text-stone-800"
        >
          Start over
        </button>
        <MainButton disabled={mode === "pick" && picked.length === 0} onClick={() => setExporting(true)}>
          Split PDF
        </MainButton>
      </ActionBar>

      {exporting && (
        <PdfExportDialog
          onClose={() => setExporting(false)}
          build={build}
          filename={mode === "every" ? `${name}-pages.zip` : `${name}-pages.pdf`}
        />
      )}
    </div>
  );
}

/** One page in the grid. Memoized: picking a page or a thumbnail arriving redraws only that tile. */
const PageTile = memo(function PageTile({
  page,
  pickable,
  on,
  onToggle,
  tileRef,
}: {
  page: PageItem;
  pickable: boolean;
  on: boolean;
  onToggle: (index: number) => void;
  tileRef: (el: HTMLElement | null) => void;
}) {
  return (
    <button
      ref={tileRef}
      type="button"
      disabled={!pickable}
      aria-pressed={pickable ? on : undefined}
      onClick={() => onToggle(page.index)}
      className={`page-tile relative rounded-xl border bg-white p-2 text-left transition disabled:cursor-default ${
        on ? "border-brand-600 ring-2 ring-brand-600" : "border-stone-200 enabled:hover:border-stone-300"
      }`}
    >
      <Thumb src={page.thumb} alt={`Page ${page.index + 1}`} />
      <span className="mt-1.5 block text-center text-xs font-medium text-stone-500">{page.index + 1}</span>
      {on && (
        <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
          ✓
        </span>
      )}
    </button>
  );
});
