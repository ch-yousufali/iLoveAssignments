"use client";

import { useState } from "react";
import PdfExportDialog from "@/components/editor/PdfExportDialog";
import FileDrop from "./FileDrop";
import Workspace, { PanelOptions, PanelSection } from "./Workspace";
import { ErrorNote } from "./parts";
import { baseName, formatSize, pdfBlob, ToolError } from "@/lib/pdf-tools";
import { isDocx, readDocx, WORD_ACCEPT, wordToPdf, type WordPageSize } from "@/lib/word-to-pdf";

const SIZES: { id: WordPageSize; label: string }[] = [
  { id: "a4", label: "A4" },
  { id: "letter", label: "US Letter" },
];

export default function WordTool() {
  const [file, setFile] = useState<File | null>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [size, setSize] = useState<WordPageSize>("a4");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const open = async (files: File[]) => {
    const picked = files[0];
    setError(null);
    if (/\.doc$/i.test(picked.name)) {
      return setError("Old .doc files are not supported. Open it in Word, choose Save As > .docx, then try again.");
    }
    if (!isDocx(picked)) return setError("Please choose a Word file (.docx).");
    setLoading(true);
    try {
      setHtml(await readDocx(picked));
      setFile(picked);
    } catch (err) {
      setError(err instanceof ToolError ? err.message : `"${picked.name}" could not be opened.`);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setFile(null);
    setHtml(null);
    setError(null);
  };

  if (!file || html === null) {
    return (
      <>
        {error && <ErrorNote message={error} onClose={() => setError(null)} />}
        {loading ? (
          <p className="py-16 text-center text-sm text-stone-500">Opening your document...</p>
        ) : (
          <FileDrop accept={WORD_ACCEPT} onFiles={open} label="Select Word file" hint="Word documents (.docx)" />
        )}
      </>
    );
  }

  const words = new DOMParser().parseFromString(html, "text/html").body.textContent?.trim().split(/\s+/).filter(Boolean).length ?? 0;

  const build = async (onProgress: (done: number, total: number) => void, isCancelled: () => boolean) => {
    const bytes = await wordToPdf(html, size, onProgress, isCancelled);
    return bytes && pdfBlob(bytes);
  };

  return (
    <Workspace
      title="Word to PDF"
      onStartOver={reset}
      error={error}
      onErrorClose={() => setError(null)}
      info="Text, headings, lists, tables and pictures are kept."
      action={{ label: "Convert to PDF", onClick: () => setExporting(true) }}
      panel={
        <>
          <PanelSection title="Page size">
            <PanelOptions label="Page size" columns={2} options={SIZES.map((s) => ({ id: s.id, title: s.label }))} value={size} onChange={setSize} />
          </PanelSection>
          <p className="text-xs leading-relaxed text-stone-400">Fonts may differ a little from Word.</p>
        </>
      }
    >
      <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm md:mt-12">
        <span className="flex h-20 w-16 items-center justify-center rounded-lg bg-blue-50 text-sm font-bold text-blue-700 shadow-card">DOCX</span>
        <p className="mt-5 max-w-full truncate font-medium text-stone-900" title={file.name}>
          {file.name}
        </p>
        <p className="mt-1 text-sm text-stone-500">
          {formatSize(file.size)} · {words.toLocaleString()} {words === 1 ? "word" : "words"}
        </p>
        {words === 0 && <p className="mt-3 text-sm text-stone-500">This document looks empty. The PDF may have blank pages.</p>}
      </div>

      {exporting && <PdfExportDialog
          doneTitle="Word has been converted to PDF!"
          continueFrom="word-to-pdf" onClose={() => setExporting(false)} build={build} filename={`${baseName(file.name)}.pdf`} />}
    </Workspace>
  );
}
