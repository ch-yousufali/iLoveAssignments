"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AdSlot from "@/components/ads/AdSlot";
import SponsoredLink from "@/components/ads/SponsoredLink";
import { ADS } from "@/lib/ads";
import { downloadBlob } from "@/lib/pdf";

const R = 26;
const C = 2 * Math.PI * R;
const AD_HEAD_START_MS = 1500;

interface PdfExportDialogProps {
  onClose: () => void;
  /**
   * Makes the file, reporting progress. Called once when the dialog opens
   * (and again on "Try again"); null means it was cancelled.
   */
  build: (onProgress: (done: number, total: number) => void, isCancelled: () => boolean) => Promise<Blob | null>;
  filename: string;
}

/**
 * "Your PDF is getting ready": a short countdown with an ad while the PDF
 * is rendered in the background. The download starts when both the
 * countdown and the render have finished, so the wait is never wasted.
 */
export default function PdfExportDialog({ onClose, build, filename }: PdfExportDialogProps) {
  const total = ADS.enabled ? ADS.pdfWaitSeconds : 0;
  const [secondsLeft, setSecondsLeft] = useState(total);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const cancelled = useRef(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  // The file is made from what was on screen when the dialog opened, so a
  // new `build` from a parent re-render must not start it again.
  const buildRef = useRef(build);

  const render = useCallback(async () => {
    setError(false);
    setBlob(null);
    try {
      const result = await buildRef.current((done, n) => setProgress({ done, total: n }), () => cancelled.current);
      if (!cancelled.current) setBlob(result);
    } catch {
      if (!cancelled.current) setError(true);
    }
  }, []);

  // Rendering keeps the main thread busy, and the ad frame shares it, so
  // give the ad a head start; the countdown hides the delay.
  useEffect(() => {
    cancelled.current = false;
    const t = setTimeout(render, total > 0 ? AD_HEAD_START_MS : 50);
    closeRef.current?.focus();
    return () => {
      cancelled.current = true;
      clearTimeout(t);
    };
  }, [render, total]);

  // Countdown against a fixed deadline, not chained 1s timeouts: while the
  // render keeps the main thread busy, timers fire late, and chained ticks
  // would add that delay up (a 10s wait stretching to 20s+ on long content).
  useEffect(() => {
    if (total <= 0) return;
    const deadline = performance.now() + total * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) clearInterval(t);
    };
    const t = setInterval(tick, 200);
    // One continuous, time-based animation for the ring, so it stays in step
    // with the deadline even when frames are dropped.
    const anim = ringRef.current?.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: C }], {
      duration: total * 1000,
      easing: "linear",
      fill: "forwards",
    });
    return () => {
      clearInterval(t);
      anim?.cancel();
    };
  }, [total]);

  // Both done: download once, automatically.
  useEffect(() => {
    if (secondsLeft === 0 && blob && !downloaded) {
      downloadBlob(blob, filename);
      setDownloaded(true);
    }
  }, [secondsLeft, blob, downloaded, filename]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const waiting = secondsLeft > 0;
  const rendering = !blob && !error;

  let title = "Your PDF is getting ready";
  let detail = progress.total ? `Preparing page ${Math.min(progress.done + 1, progress.total)} of ${progress.total}` : "Preparing your pages";
  if (error) {
    title = "Something went wrong";
    detail = "The PDF could not be created. Please try again.";
  } else if (downloaded) {
    title = "Your PDF is ready";
    detail = "The download has started. Check your downloads folder.";
  } else if (!waiting && rendering) {
    title = "Almost ready";
  } else if (blob) {
    detail = `${progress.total} ${progress.total === 1 ? "page" : "pages"} ready`;
  }

  return (
    <div className="print-hide animate-fade-in fixed inset-0 z-[60] flex items-center justify-center bg-stone-900/50 p-2 backdrop-blur-sm sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdf-dialog-title"
        className="animate-pop-in relative w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-4 shadow-card sm:p-6"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={downloaded ? "Close" : "Cancel"}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
        >
          <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M2 2l10 10M12 2 2 12" />
          </svg>
        </button>

        <div className="flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0">
            <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
              <circle cx="32" cy="32" r={R} fill="none" strokeWidth="5" className="stroke-stone-200" />
              <circle
                ref={ringRef}
                cx="32"
                cy="32"
                r={R}
                fill="none"
                strokeWidth="5"
                strokeLinecap="round"
                className="stroke-brand-600"
                strokeDasharray={C}
                strokeDashoffset={total > 0 ? 0 : C}
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-xl font-bold tabular-nums text-stone-900">
              {waiting ? secondsLeft : downloaded ? "✓" : error ? "!" : "…"}
            </span>
          </div>
          <div className="min-w-0">
            <h2 id="pdf-dialog-title" className="text-lg font-semibold text-stone-900">
              {title}
            </h2>
            <p className="mt-0.5 text-sm text-stone-500" aria-live="polite">
              {detail}
            </p>
          </div>
        </div>

        <AdSlot unit="pdfWait" eager className="mt-5" />

        <SponsoredLink className="mt-3" />

        {(error || downloaded) && (
          <div className="mt-5 flex justify-end gap-2">
            {error ? (
              <button type="button" onClick={render} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-paper transition hover:bg-accent-hover">
                Try again
              </button>
            ) : (
              blob && (
                <button
                  type="button"
                  onClick={() => downloadBlob(blob, filename)}
                  className="rounded-lg border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-50"
                >
                  Download again
                </button>
              )
            )}
            <button type="button" onClick={onClose} className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-stone-700">
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
