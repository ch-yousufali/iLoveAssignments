"use client";

import { useEffect, useRef, useState } from "react";
import { openPdf, renderThumbnails, ToolError, type PageRef } from "@/lib/pdf-tools";
import { newId } from "./parts";

export interface PdfSource {
  name: string;
  bytes: Uint8Array;
}

export interface PageItem extends PageRef {
  key: string;
  thumb?: string;
}

/**
 * The pages of one or more opened PDFs, each with a thumbnail that fills
 * in as it renders. Used by the tools that work page by page.
 */
export function usePdfPages() {
  const [sources, setSources] = useState<PdfSource[]>([]);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const sourcesRef = useRef<PdfSource[]>([]);
  const generation = useRef(0);

  useEffect(() => () => void generation.current++, []);

  const add = async (file: File) => {
    setError(null);
    setLoading(true);
    const gen = generation.current;
    try {
      const opened = await openPdf(file);
      if (gen !== generation.current) return;
      const src = sourcesRef.current.length;
      sourcesRef.current = [...sourcesRef.current, { name: file.name, bytes: opened.bytes }];
      setSources(sourcesRef.current);
      const keys = Array.from({ length: opened.pageCount }, () => newId());
      setPages((prev) => [...prev, ...keys.map((key, index) => ({ key, src, index, rotation: 0 }))]);
      const byIndex = new Map(keys.map((k, i) => [i, k]));
      await renderThumbnails(
        opened.bytes,
        (index, url) => {
          const key = byIndex.get(index);
          setPages((prev) => prev.map((p) => (p.key === key ? { ...p, thumb: url } : p)));
        },
        () => gen !== generation.current,
      ).catch(() => {});
    } catch (err) {
      setError(err instanceof ToolError ? err.message : `"${file.name}" could not be opened.`);
    } finally {
      if (gen === generation.current) setLoading(false);
    }
  };

  const reset = () => {
    generation.current++;
    sourcesRef.current = [];
    setSources([]);
    setPages([]);
    setLoading(false);
    setError(null);
  };

  return { sources, pages, setPages, add, reset, error, setError, loading };
}
