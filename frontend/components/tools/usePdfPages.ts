"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { openPdf, openThumbnailer, ToolError, type PageRef, type Thumbnailer } from "@/lib/pdf-tools";
import { newId } from "./parts";

export interface PdfSource {
  name: string;
  bytes: Uint8Array;
}

export interface PageItem extends PageRef {
  key: string;
  thumb?: string;
}

/** Pages this far below or above the screen get their thumbnail early. */
const THUMB_MARGIN = "600px 0px";
/** Finished thumbnails are shown together, at most this often (ms). */
const FLUSH_MS = 120;

/**
 * The pages of one or more opened PDFs. The page list is ready as soon as
 * a file is read; thumbnails are drawn only for pages near the screen, so
 * a 1000-page PDF stays smooth. Give each page tile `ref={watch(key)}`.
 * `thumbWidth` is the image width in CSS px (bigger for full-size pages).
 */
export function usePdfPages({ thumbWidth = 220 }: { thumbWidth?: number } = {}) {
  const [sources, setSources] = useState<PdfSource[]>([]);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const sourcesRef = useRef<PdfSource[]>([]);
  const generation = useRef(0);

  // Thumbnail state, all outside React so scrolling never re-renders.
  const pagesRef = useRef<PageItem[]>([]);
  pagesRef.current = pages;
  const thumbnailers = useRef(new Map<number, Promise<Thumbnailer>>());
  const visible = useRef(new Set<string>());
  const queued = useRef(new Set<string>());
  const queue = useRef<string[]>([]);
  const drawing = useRef(false);
  const ready = useRef(new Map<string, string>());
  const flushTimer = useRef<ReturnType<typeof setTimeout>>();
  const urls = useRef<string[]>([]);
  const observer = useRef<IntersectionObserver | null>(null);
  const refs = useRef(new Map<string, (el: HTMLElement | null) => void>());
  const elements = useRef(new Map<Element, string>());

  const flush = useCallback(() => {
    flushTimer.current = undefined;
    const done = new Map(ready.current);
    ready.current.clear();
    if (done.size) setPages((prev) => prev.map((p) => (done.has(p.key) ? { ...p, thumb: done.get(p.key) } : p)));
  }, []);

  const pump = useCallback(async () => {
    if (drawing.current) return;
    drawing.current = true;
    const gen = generation.current;
    try {
      while (queue.current.length && gen === generation.current) {
        const key = queue.current.shift()!;
        queued.current.delete(key);
        // Scrolled past before its turn: skip; it queues again if seen.
        if (!visible.current.has(key)) continue;
        const page = pagesRef.current.find((p) => p.key === key);
        if (!page || page.thumb || ready.current.has(key)) continue;
        let thumbnailer = thumbnailers.current.get(page.src);
        if (!thumbnailer) {
          thumbnailer = openThumbnailer(sourcesRef.current[page.src].bytes, thumbWidth);
          thumbnailers.current.set(page.src, thumbnailer);
        }
        try {
          const url = await (await thumbnailer).draw(page.index);
          if (gen !== generation.current) {
            URL.revokeObjectURL(url);
            break;
          }
          urls.current.push(url);
          ready.current.set(key, url);
          flushTimer.current ??= setTimeout(flush, FLUSH_MS);
        } catch {
          // A page pdf.js cannot draw keeps its placeholder.
        }
      }
    } finally {
      drawing.current = false;
      // Reset while a stale page was drawing: start on the new file's queue.
      if (gen !== generation.current && queue.current.length) pump();
    }
  }, [flush, thumbWidth]);

  const getObserver = useCallback(() => {
    observer.current ??= new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const key = elements.current.get(entry.target);
          if (!key) continue;
          if (!entry.isIntersecting) {
            visible.current.delete(key);
            continue;
          }
          visible.current.add(key);
          if (!queued.current.has(key)) {
            queued.current.add(key);
            queue.current.push(key);
          }
        }
        pump();
      },
      { rootMargin: THUMB_MARGIN },
    );
    return observer.current;
  }, [pump]);

  /** Ref callback for a page tile: its thumbnail is drawn once it nears the screen. */
  const watch = useCallback(
    (key: string) => {
      let ref = refs.current.get(key);
      if (!ref) {
        let current: HTMLElement | null = null;
        ref = (el) => {
          if (current) {
            getObserver().unobserve(current);
            elements.current.delete(current);
            visible.current.delete(key);
          }
          current = el;
          if (el) {
            elements.current.set(el, key);
            getObserver().observe(el);
          }
        };
        refs.current.set(key, ref);
      }
      return ref;
    },
    [getObserver],
  );

  const clearThumbs = () => {
    clearTimeout(flushTimer.current);
    flushTimer.current = undefined;
    thumbnailers.current.forEach((t) => t.then((x) => x.destroy(), () => {}));
    thumbnailers.current.clear();
    queue.current = [];
    queued.current.clear();
    ready.current.clear();
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current = [];
  };

  useEffect(() => {
    // Mounted again (React strict mode): watch the tiles already on screen.
    elements.current.forEach((_, el) => getObserver().observe(el));
    const gen = generation; // a counter, not a DOM node
    return () => {
      gen.current++;
      clearThumbs();
      observer.current?.disconnect();
      observer.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getObserver]);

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
      setPages((prev) => [
        ...prev,
        ...Array.from({ length: opened.pageCount }, (_, index) => ({ key: newId(), src, index, rotation: 0 })),
      ]);
    } catch (err) {
      setError(err instanceof ToolError ? err.message : `"${file.name}" could not be opened.`);
    } finally {
      if (gen === generation.current) setLoading(false);
    }
  };

  const reset = () => {
    generation.current++;
    clearThumbs();
    sourcesRef.current = [];
    setSources([]);
    setPages([]);
    setLoading(false);
    setError(null);
  };

  return { sources, pages, setPages, add, reset, error, setError, loading, watch };
}
