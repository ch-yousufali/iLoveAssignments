"use client";

import { useEffect, useRef, useState } from "react";
import PdfExportDialog from "@/components/editor/PdfExportDialog";
import FileDrop from "./FileDrop";
import SortableGrid from "./SortableGrid";
import { ActionBar, CardButton, DRAG_HINT, ErrorNote, MainButton, newId, Thumb, TrashIcon } from "./parts";
import { buildPdf, formatSize, isPdf, openPdf, PDF_ACCEPT, pdfBlob, renderThumbnails, ToolError, type PageRef } from "@/lib/pdf-tools";

interface PdfFile {
  id: string;
  name: string;
  size: number;
  bytes: Uint8Array;
  pageCount: number;
  thumb?: string;
}

export default function MergeTool() {
  const [files, setFiles] = useState<PdfFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const unmounted = useRef(false);

  useEffect(() => () => void (unmounted.current = true), []);

  const add = async (list: File[]) => {
    setError(null);
    const pdfs = list.filter(isPdf);
    if (pdfs.length < list.length) setError("Only PDF files can be merged. Other files were left out.");
    for (const file of pdfs) {
      try {
        const opened = await openPdf(file);
        const id = newId();
        setFiles((prev) => [...prev, { id, name: file.name, size: file.size, ...opened }]);
        renderThumbnails(opened.bytes, (_, url) => setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, thumb: url } : f))), () => unmounted.current, {
          pages: [0],
        }).catch(() => {});
      } catch (err) {
        setError(err instanceof ToolError ? err.message : `"${file.name}" could not be opened.`);
      }
    }
  };

  const totalPages = files.reduce((n, f) => n + f.pageCount, 0);

  const build = async (onProgress: (done: number, total: number) => void, isCancelled: () => boolean) => {
    const pages: PageRef[] = files.flatMap((f, src) => Array.from({ length: f.pageCount }, (_, index) => ({ src, index, rotation: 0 })));
    const bytes = await buildPdf(
      files.map((f) => f.bytes),
      pages,
      onProgress,
      isCancelled,
    );
    return bytes && pdfBlob(bytes);
  };

  if (files.length === 0) {
    return (
      <>
        {error && <ErrorNote message={error} onClose={() => setError(null)} />}
        <FileDrop accept={PDF_ACCEPT} multiple onFiles={add} label="Select PDF files" hint="Choose two or more PDFs" />
      </>
    );
  }

  return (
    <div>
      {error && <ErrorNote message={error} onClose={() => setError(null)} />}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone-500">{DRAG_HINT}</p>
        <FileDrop accept={PDF_ACCEPT} multiple compact onFiles={add} label="Add more PDFs" />
      </div>

      <SortableGrid
        items={files}
        getKey={(f) => f.id}
        onReorder={setFiles}
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
        renderItem={(f, i, dragging) => (
          <div
            className={`relative rounded-xl border bg-white p-2 transition ${
              dragging ? "z-10 scale-105 border-brand-600 shadow-page" : "border-stone-200"
            }`}
          >
            <Thumb src={f.thumb} alt={`First page of ${f.name}`} />
            <div className="mt-2 flex items-start justify-between gap-1 px-1">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-stone-800" title={f.name}>
                  {i + 1}. {f.name}
                </p>
                <p className="text-xs text-stone-400">
                  {f.pageCount} {f.pageCount === 1 ? "page" : "pages"}, {formatSize(f.size)}
                </p>
              </div>
              <CardButton label={`Remove ${f.name}`} onClick={() => setFiles((prev) => prev.filter((x) => x.id !== f.id))}>
                <TrashIcon />
              </CardButton>
            </div>
          </div>
        )}
      />

      <ActionBar
        info={
          files.length < 2
            ? "Add at least one more PDF to merge."
            : `${files.length} files, ${totalPages} pages in total`
        }
      >
        <button type="button" onClick={() => setFiles([])} className="rounded-lg px-3 py-2 text-sm text-stone-500 hover:text-stone-800">
          Start over
        </button>
        <MainButton disabled={files.length < 2} onClick={() => setExporting(true)}>
          Merge PDF
        </MainButton>
      </ActionBar>

      {exporting && <PdfExportDialog onClose={() => setExporting(false)} build={build} filename="merged.pdf" />}
    </div>
  );
}
