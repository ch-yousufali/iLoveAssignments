"use client";

import { useEffect, useRef, useState } from "react";
import type { Page } from "@/lib/handwriting";
import { type EditorSettings, type PageGeometry } from "@/lib/paper";
import { PageCanvas } from "./PageCanvas";
import AdSlot, { ResponsiveAd } from "@/components/ads/AdSlot";

/** Narrower previews (phones) show no in-page ad. */
const ADS_MIN_PREVIEW_WIDTH = 600;

type ZoomMode = "fit" | 50 | 75 | 100;

interface PagePreviewProps {
  pages: Page[];
  geometry: PageGeometry;
  settings: EditorSettings;
  contentSeed: number;
  isLoading: boolean;
}

export default function PagePreview({
  pages,
  geometry,
  settings,
  contentSeed,
  isLoading,
}: PagePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [zoom, setZoom] = useState<ZoomMode>("fit");

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const pageWidthPx = geometry.width;
  const pageHeightPx = geometry.height;

  const scale =
    zoom === "fit"
      ? Math.min(1, Math.max(0.2, (containerWidth - 64) / pageWidthPx))
      : zoom / 100;

  const gap = 32;
  const spacerHeight =
    pages.length * pageHeightPx * scale + Math.max(0, pages.length - 1) * gap * scale;

  // A 160x600 fits beside the page only on very wide screens, in the empty
  // gutter right of the page; never over it.
  const sideGutter = (containerWidth - pageWidthPx * scale) / 2;
  const showSkyscraper = !isLoading && pages.length > 0 && sideGutter >= 160 + 48;

  return (
    <div ref={containerRef} className="preview-scroll scroll-thin h-full overflow-auto overscroll-contain bg-stone-100/70">
      <div className="sticky top-0 z-10 flex h-11 items-center justify-between border-b border-stone-200 bg-white/90 px-4 backdrop-blur print-hide">
        <div className="text-sm text-stone-500">
          <span className="font-medium text-stone-700">{pages.length}</span>{" "}
          {pages.length === 1 ? "page" : "pages"}
        </div>
        <div className="flex items-center gap-1">
          {(["fit", 50, 75, 100] as ZoomMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setZoom(mode)}
              className={`rounded-md px-2 py-1 text-xs font-medium transition ${
                zoom === mode
                  ? "bg-stone-900 text-white"
                  : "text-stone-500 hover:bg-stone-100 hover:text-stone-800"
              }`}
            >
              {mode === "fit" ? "Fit" : `${mode}%`}
            </button>
          ))}
        </div>
      </div>

      {showSkyscraper && (
        <div className="print-hide pointer-events-none sticky top-16 z-0 flex h-0 justify-end pr-6">
          <AdSlot unit="skyscraper" className="pointer-events-auto mt-6" />
        </div>
      )}

      <div className="preview-content flex flex-col items-center px-6 py-8">
        {isLoading ? (
          <div className="mt-24 text-sm text-stone-400">Preparing fonts...</div>
        ) : pages.length === 0 ? (
          <div className="mt-24 max-w-xs text-center text-sm text-stone-400">
            Your handwritten pages will appear here as you type.
          </div>
        ) : (
          <div
            className="preview-spacer"
            style={{ width: pageWidthPx * scale, height: spacerHeight }}
          >
            <div
              className="page-scale"
              style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}
            >
              {pages.map((page) => (
                <div key={page.index} style={{ marginBottom: page.index < pages.length - 1 ? gap : 0 }}>
                  <PageCanvas
                    page={page}
                    geometry={geometry}
                    settings={settings}
                    contentSeed={contentSeed}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
        {/* One ad, after the last page: seen only once the user has read
            their pages, never over them. Wide screens only (728px unit). */}
        {/* Tablets and up only: phones keep the preview ad-free (their one
            ad is on the PDF download screen). */}
        {!isLoading && pages.length > 0 && containerWidth >= ADS_MIN_PREVIEW_WIDTH && (
          <ResponsiveAd className="mt-10 max-w-[728px]" />
        )}
      </div>
    </div>
  );
}
