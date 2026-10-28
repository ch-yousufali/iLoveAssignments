"use client";

import { useState } from "react";
import PdfExportDialog from "@/components/editor/PdfExportDialog";
import FileDrop from "./FileDrop";
import Workspace, { PanelOptions, PanelSection } from "./Workspace";
import { ErrorNote, Thumb } from "./parts";
import { baseName, compressPdf, formatSize, isPdf, openPdf, PDF_ACCEPT, pdfBlob, renderThumbnails, ToolError, type CompressLevel } from "@/lib/pdf-tools";

interface Source {
  file: File;
  bytes: Uint8Array;
  pageCount: number;
  thumb?: string;
}

const LEVELS: { id: CompressLevel; title: string; body: string }[] = [
  { id: "extreme", title: "Extreme compression", body: "Smallest file. Pages become pictures, so text can no longer be selected." },
  { id: "recommended", title: "Recommended compression", body: "Good quality, good compression. Text stays as text." },
  { id: "low", title: "Less compression", body: "High quality, a little less small." },
];

export default function CompressTool() {
  const [source, setSource] = useState<Source | null>(null);
  const [level, setLevel] = useState<CompressLevel>("recommended");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const open = async (files: File[]) => {
    const file = files[0];
    setError(null);
    if (!isPdf(file)) return setError("Please choose a PDF file.");
    setLoading(true);
    try {
      const opened = await openPdf(file);
      setSource({ file, ...opened });
      renderThumbnails(opened.bytes, (_, url) => setSource((s) => s && { ...s, thumb: url }), () => false, { pages: [0] }).catch(() => {});
    } catch (err) {
      setError(err instanceof ToolError ? err.message : `"${file.name}" could not be opened.`);
    } finally {
      setLoading(false);
    }
  };

  if (!source) {
    return (
      <>
        {error && <ErrorNote message={error} onClose={() => setError(null)} />}
        {loading ? (
          <p className="py-16 text-center text-sm text-stone-500">Opening your PDF...</p>
        ) : (
          <FileDrop accept={PDF_ACCEPT} onFiles={open} label="Select PDF file" hint="Works best on scanned PDFs and PDFs with photos" />
        )}
      </>
    );
  }

  const build = async (onProgress: (done: number, total: number) => void, isCancelled: () => boolean) => {
    const bytes = await compressPdf(source.bytes, level, onProgress, isCancelled);
    return bytes && pdfBlob(bytes);
  };

  return (
    <Workspace
      title="Compress PDF"
      onStartOver={() => setSource(null)}
      error={error}
      onErrorClose={() => setError(null)}
      info={`${formatSize(source.file.size)}, ${source.pageCount} ${source.pageCount === 1 ? "page" : "pages"}`}
      action={{ label: "Compress PDF", onClick: () => setExporting(true) }}
      panel={
        <PanelSection title="Compression level">
          <PanelOptions label="Compression level" options={LEVELS} value={level} onChange={setLevel} />
        </PanelSection>
      }
    >
      <div className="mx-auto w-48 rounded-xl border border-stone-200 bg-white p-2 shadow-sm md:mt-12">
        <Thumb src={source.thumb} alt={`First page of ${source.file.name}`} />
        <p className="mt-2 truncate px-1 text-sm font-medium text-stone-800" title={source.file.name}>
          {source.file.name}
        </p>
        <p className="px-1 text-xs text-stone-400">{formatSize(source.file.size)}</p>
      </div>

      {exporting && (
        <PdfExportDialog
          onClose={() => setExporting(false)}
          build={build}
          doneTitle="PDF has been compressed!"
          originalSize={source.file.size}
          continueFrom="compress-pdf"
          filename={`${baseName(source.file.name)}-compressed.pdf`}
        />
      )}
    </Workspace>
  );
}
