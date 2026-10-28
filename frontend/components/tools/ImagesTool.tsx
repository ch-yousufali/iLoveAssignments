"use client";

import { useEffect, useRef, useState } from "react";
import PdfExportDialog from "@/components/editor/PdfExportDialog";
import FileDrop from "./FileDrop";
import SortableGrid from "./SortableGrid";
import Workspace, { PanelOptions, PanelSection } from "./Workspace";
import { CardButton, DRAG_HINT, ErrorNote, newId, RotateIcon, Thumb, TrashIcon } from "./parts";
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
    <Workspace
      title="Images to PDF"
      onStartOver={clear}
      error={error}
      onErrorClose={() => setError(null)}
      add={<FileDrop accept={IMAGE_ACCEPT} multiple compact onFiles={add} label="Add more images" />}
      info={`${images.length} ${images.length === 1 ? "image" : "images"}, one per page`}
      action={{ label: "Convert to PDF", onClick: () => setExporting(true) }}
      panel={
        <>
          <PanelSection title="Page size">
            <PanelOptions
              label="Page size"
              columns={3}
              options={SIZES.map((o) => ({ id: o.id, title: o.label }))}
              value={options.size}
              onChange={(size) => setOptions((o) => ({ ...o, size }))}
            />
          </PanelSection>
          {options.size !== "fit" && (
            <PanelSection title="Orientation">
              <PanelOptions
                label="Orientation"
                columns={3}
                options={ORIENTATIONS.map((o) => ({ id: o.id, title: o.label }))}
                value={options.orientation}
                onChange={(orientation) => setOptions((o) => ({ ...o, orientation }))}
              />
            </PanelSection>
          )}
          <PanelSection title="Margin">
            <PanelOptions
              label="Margin"
              columns={3}
              options={MARGINS.map((m) => ({ id: m.value, title: m.label }))}
              value={options.margin}
              onChange={(margin) => setOptions((o) => ({ ...o, margin }))}
            />
          </PanelSection>
          <p className="text-xs text-stone-400">{DRAG_HINT}</p>
        </>
      }
    >
      <SortableGrid
        items={images}
        getKey={(img) => img.id}
        onReorder={setImages}
        className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
        renderItem={(img, i, dragging) => (
          <div
            className={`relative rounded-xl border bg-white p-2 shadow-sm transition ${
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

      {exporting && <PdfExportDialog
          doneTitle="Images have been converted to PDF!"
          continueFrom="images-to-pdf" onClose={() => setExporting(false)} build={build} filename="images.pdf" />}
    </Workspace>
  );
}
