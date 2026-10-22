"use client";

import { useRef, useState } from "react";

interface FileDropProps {
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  /** Big box before any file is chosen; a small button after. */
  compact?: boolean;
  label: string;
  hint?: string;
}

/** A file picker that also takes files dropped onto it. */
export default function FileDrop({ accept, multiple = false, onFiles, compact = false, label, hint }: FileDropProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  const take = (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  };

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept={accept}
      multiple={multiple}
      className="hidden"
      onChange={(e) => {
        take(e.target.files);
        e.target.value = "";
      }}
    />
  );

  const dropProps = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(false);
      take(e.dataTransfer.files);
    },
  };

  if (compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          {...dropProps}
          className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition ${
            over ? "border-brand-600 bg-brand-50 text-brand-700" : "border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50"
          }`}
        >
          <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M7 2v10M2 7h10" />
          </svg>
          {label}
        </button>
        {input}
      </>
    );
  }

  return (
    <div
      {...dropProps}
      className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-16 text-center transition ${
        over ? "border-brand-600 bg-brand-50" : "border-stone-300 bg-white"
      }`}
    >
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="rounded-xl bg-accent px-8 py-4 text-base font-semibold text-paper shadow-card transition hover:bg-accent-hover"
      >
        {label}
      </button>
      <p className="mt-4 text-sm text-stone-500">or drop {multiple ? "files" : "a file"} here</p>
      {hint && <p className="mt-1 text-xs text-stone-400">{hint}</p>}
      {input}
    </div>
  );
}
