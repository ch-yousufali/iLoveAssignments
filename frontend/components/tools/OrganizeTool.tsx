"use client";

import { useState } from "react";
import PdfExportDialog from "@/components/editor/PdfExportDialog";
import FileDrop from "./FileDrop";
import SortableGrid from "./SortableGrid";
import { usePdfPages } from "./usePdfPages";
import Workspace, { PanelSection } from "./Workspace";
import { CardButton, DRAG_HINT, ErrorNote, RotateIcon, Thumb, TrashIcon } from "./parts";
import { baseName, buildPdf, isPdf, PDF_ACCEPT, pdfBlob } from "@/lib/pdf-tools";

export default function OrganizeTool() {
  const { sources, pages, setPages, add, reset, error, setError, loading, watch } = usePdfPages();
  const [exporting, setExporting] = useState(false);

  const addFiles = async (files: File[]) => {
    const pdfs = files.filter(isPdf);
    if (pdfs.length < files.length) setError("Only PDF files can be added.");
    for (const file of pdfs) await add(file);
  };

  const rotate = (key: string, by: number) =>
    setPages((prev) => prev.map((p) => (p.key === key ? { ...p, rotation: (p.rotation + by + 360) % 360 } : p)));

  const build = async (onProgress: (done: number, total: number) => void, isCancelled: () => boolean) => {
    const bytes = await buildPdf(
      sources.map((s) => s.bytes),
      pages,
      onProgress,
      isCancelled,
    );
    return bytes && pdfBlob(bytes);
  };

  if (sources.length === 0) {
    return (
      <>
        {error && <ErrorNote message={error} onClose={() => setError(null)} />}
        {loading ? (
          <p className="py-16 text-center text-sm text-stone-500">Opening your PDF...</p>
        ) : (
          <FileDrop accept={PDF_ACCEPT} multiple onFiles={addFiles} label="Select PDF file" />
        )}
      </>
    );
  }

  const changed = sources.length > 1 || pages.some((p, i) => p.rotation || p.index !== i);

  return (
    <Workspace
      title="Organize PDF"
      onStartOver={reset}
      error={error}
      onErrorClose={() => setError(null)}
      add={<FileDrop accept={PDF_ACCEPT} multiple compact onFiles={addFiles} label="Add another PDF" />}
      info={pages.length ? `${pages.length} ${pages.length === 1 ? "page" : "pages"}` : "All pages were deleted. Add a PDF to continue."}
      action={{ label: "Organize", disabled: pages.length === 0 || loading, onClick: () => setExporting(true) }}
      panel={
        <>
          <p className="mb-6 rounded-xl bg-brand-50 p-4 text-sm leading-relaxed text-stone-700">
            {DRAG_HINT} Use the buttons on each page to rotate or delete it.
          </p>
          <PanelSection title="All pages">
            <button
              type="button"
              onClick={() => setPages((prev) => prev.map((p) => ({ ...p, rotation: (p.rotation + 90) % 360 })))}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-50"
            >
              <RotateIcon /> Rotate all
            </button>
          </PanelSection>
          {!changed && pages.length > 0 && <p className="text-xs text-stone-400">No changes yet. Drag, rotate or delete pages first.</p>}
        </>
      }
    >
      <SortableGrid
        items={pages}
        getKey={(p) => p.key}
        onReorder={setPages}
        className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
        renderItem={(p, i, dragging) => (
          <div
            ref={watch(p.key)}
            className={`page-tile relative rounded-xl border bg-white p-2 shadow-sm transition ${
              dragging ? "z-10 scale-105 border-brand-600 shadow-page" : "border-stone-200"
            }`}
          >
            <Thumb src={p.thumb} rotation={p.rotation} alt={`Page ${p.index + 1}`} />
            <div className="mt-2 flex items-center justify-between gap-1">
              <span className="pl-1 text-xs font-medium text-stone-500">
                {i + 1}
                {sources.length > 1 && <span className="text-stone-400"> · file {p.src + 1}</span>}
              </span>
              <div className="flex gap-1">
                <CardButton label={`Rotate page ${i + 1}`} onClick={() => rotate(p.key, 90)}>
                  <RotateIcon />
                </CardButton>
                <CardButton label={`Delete page ${i + 1}`} onClick={() => setPages((prev) => prev.filter((x) => x.key !== p.key))}>
                  <TrashIcon />
                </CardButton>
              </div>
            </div>
          </div>
        )}
      />
      {loading && <p className="mt-4 text-sm text-stone-500">Opening your PDF...</p>}

      {exporting && (
        <PdfExportDialog
          doneTitle="PDF has been organized!"
          continueFrom="organize-pdf" onClose={() => setExporting(false)} build={build} filename={`${baseName(sources[0].name)}-organized.pdf`} />
      )}
    </Workspace>
  );
}
