"use client";

import { useEffect, useRef, useState } from "react";
import PdfExportDialog from "@/components/editor/PdfExportDialog";
import FileDrop from "./FileDrop";
import SortableGrid from "./SortableGrid";
import { ActionBar, CardButton, DRAG_HINT, ErrorNote, MainButton, newId, RotateIcon, Thumb, TrashIcon } from "./parts";
import {
  IMAGE_ACCEPT,
  imagesToPdf,
  isImage,
  pdfBlob,
  type ImageOrientation,
  type ImagePageSize,
  type ImagesToPdfOptions,
} from "@/lib/pdf-tools";

interface ImageItem {
  id: string;
  file: File;
  url: string;
  rotation: number;
}

const SIZES: { id: ImagePageSize; label: string }[] = [
  { id: "a4", label: "A4" },
  { id: "letter", label: "Letter" },
  { id: "fit", label: "Same as image" },
];

const ORIENTATIONS: { id: ImageOrientation; label: string }[] = [
  { id: "auto", label: "Automatic" },
  { id: "portrait", label: "Portrait" },
  { id: "landscape", label: "Landscape" },
];

const MARGINS: { value: number; label: string }[] = [
  { value: 0, label: "None" },
  { value: 18, label: "Small" },
  { value: 40, label: "Big" },
];

function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-stone-400">{label}</p>
      <div className="inline-flex flex-wrap rounded-lg border border-stone-200 bg-white p-0.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onChange(o.id)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
              value === o.id ? "bg-stone-900 text-white" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ImagesTool() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [options, setOptions] = useState<ImagesToPdfOptions>({ size: "a4", orientation: "auto", margin: 18 });
  const [exporting, setExporting] = useState(false);
  const imagesRef = useRef(images);
  imagesRef.current = images;

  useEffect(() => () => imagesRef.current.forEach((img) => URL.revokeObjectURL(img.url)), []);

  const add = (files: File[]) => {
    setError(null);
    const ok = files.filter(isImage);
    if (ok.length < files.length) setError("Some files were left out. Use JPG, PNG or WebP images.");
    setImages((prev) => [...prev, ...ok.map((file) => ({ id: newId(), file, url: URL.createObjectURL(file), rotation: 0 }))]);
  };

  const remove = (id: string) =>
    setImages((prev) => {
      const gone = prev.find((x) => x.id === id);
      if (gone) URL.revokeObjectURL(gone.url);
      return prev.filter((x) => x.id !== id);
    });

  const clear = () => {
    images.forEach((img) => URL.revokeObjectURL(img.url));
    setImages([]);
  };

  const build = async (onProgress: (done: number, total: number) => void, isCancelled: () => boolean) => {
    const bytes = await imagesToPdf(images, options, onProgress, isCancelled);
    return bytes && pdfBlob(bytes);
  };

  if (images.length === 0) {
    return (
      <>
        {error && <ErrorNote message={error} onClose={() => setError(null)} />}
        <FileDrop accept={IMAGE_ACCEPT} multiple onFiles={add} label="Select images" hint="JPG, PNG or WebP. Phone photos work too." />
      </>
    );
  }

  return (
    <div>
      {error && <ErrorNote message={error} onClose={() => setError(null)} />}

      <div className="mb-5 flex flex-wrap gap-5 rounded-2xl border border-stone-200 bg-white p-4">
        <Choice label="Page size" options={SIZES} value={options.size} onChange={(size) => setOptions((o) => ({ ...o, size }))} />
        {options.size !== "fit" && (
          <Choice
            label="Orientation"
            options={ORIENTATIONS}
            value={options.orientation}
            onChange={(orientation) => setOptions((o) => ({ ...o, orientation }))}
          />
        )}
        <Choice
          label="Margin"
          options={MARGINS.map((m) => ({ id: m.value, label: m.label }))}
          value={options.margin}
          onChange={(margin) => setOptions((o) => ({ ...o, margin }))}
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone-500">{DRAG_HINT}</p>
        <FileDrop accept={IMAGE_ACCEPT} multiple compact onFiles={add} label="Add more images" />
      </div>

      <SortableGrid
        items={images}
        getKey={(img) => img.id}
        onReorder={setImages}
        className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6"
        renderItem={(img, i, dragging) => (
          <div
            className={`relative rounded-xl border bg-white p-2 transition ${
              dragging ? "z-10 scale-105 border-brand-600 shadow-page" : "border-stone-200"
            }`}
          >
            <Thumb src={img.url} rotation={img.rotation} alt={img.file.name} />
            <div className="mt-2 flex items-center justify-between gap-1">
              <span className="pl-1 text-xs font-medium text-stone-500">{i + 1}</span>
              <div className="flex gap-1">
                <CardButton
                  label={`Rotate image ${i + 1}`}
                  onClick={() => setImages((prev) => prev.map((x) => (x.id === img.id ? { ...x, rotation: (x.rotation + 90) % 360 } : x)))}
                >
                  <RotateIcon />
                </CardButton>
                <CardButton label={`Remove image ${i + 1}`} onClick={() => remove(img.id)}>
                  <TrashIcon />
                </CardButton>
              </div>
            </div>
          </div>
        )}
      />

      <ActionBar info={`${images.length} ${images.length === 1 ? "image" : "images"}, one per page`}>
        <button type="button" onClick={clear} className="rounded-lg px-3 py-2 text-sm text-stone-500 hover:text-stone-800">
          Start over
        </button>
        <MainButton onClick={() => setExporting(true)}>Convert to PDF</MainButton>
      </ActionBar>

      {exporting && <PdfExportDialog onClose={() => setExporting(false)} build={build} filename="images.pdf" />}
    </div>
  );
}
