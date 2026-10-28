"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AdSlot, { ResponsiveAd } from "@/components/ads/AdSlot";
import SponsoredLink from "@/components/ads/SponsoredLink";
import Logo from "@/components/site/Logo";
import { ADS } from "@/lib/ads";
import Link from "next/link";
import ToolIcon from "@/components/tools/ToolIcon";
import { downloadBlob } from "@/lib/pdf";
import { formatSize } from "@/lib/pdf-tools";
import { LIVE_TOOLS } from "@/lib/tools";

const AD_HEAD_START_MS = 1500;
const RING_R = 36;
const RING_C = 2 * Math.PI * RING_R;

interface PdfExportDialogProps {
  onClose: () => void;
  /**
   * Makes the file, reporting progress. Called once when the dialog opens
   * (and again on "Try again"); null means it was cancelled.
   */
  build: (onProgress: (done: number, total: number) => void, isCancelled: () => boolean) => Promise<Blob | null>;
  filename: string;
  /** Heading once the file is ready, e.g. "PDFs have been merged!". */
  doneTitle?: string;
  /** Size of the file going in: the finished screen shows how much was saved. */
  originalSize?: number;
  /** The tool this came from: the finished screen links to the other tools. */
  continueFrom?: string;
}

/**
 * "Processing your PDF": a full-screen wait with a progress bar and ads
 * while the PDF is rendered in the background. The download starts when both the
 * countdown and the render have finished, so the wait is never wasted.
 */
export default function PdfExportDialog({ onClose, build, filename, doneTitle, originalSize, continueFrom }: PdfExportDialogProps) {
  const total = ADS.enabled ? ADS.pdfWaitSeconds : 0;
  const [secondsLeft, setSecondsLeft] = useState(total);
  /** Share of the countdown gone, 0 to 1, for a smooth bar. */
  const [elapsed, setElapsed] = useState(total > 0 ? 0 : 1);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const cancelled = useRef(false);
  const closeRef = useRef<HTMLButtonElement>(null);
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
      const ms = Math.max(0, deadline - performance.now());
      setSecondsLeft(Math.ceil(ms / 1000));
      setElapsed(1 - ms / (total * 1000));
      if (ms <= 0) clearInterval(t);
    };
    const t = setInterval(tick, 200);
    return () => clearInterval(t);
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
  const isZip = filename.endsWith(".zip");
  const kind = isZip ? "files" : filename.endsWith(".jpg") ? "image" : "PDF";

  // One bar for both waits: it fills with whichever is further behind, the
  // countdown or the render, and reaches 100% when the download starts.
  const renderShare = blob ? 1 : progress.total ? progress.done / progress.total : 0;
  const percent = downloaded ? 100 : Math.min(99, Math.round(Math.min(renderShare, elapsed) * 100));

  let title = `Processing your ${kind}`;
  let detail = progress.total ? `Preparing page ${Math.min(progress.done + 1, progress.total)} of ${progress.total}` : "Preparing your pages";
  if (error) {
    title = "Something went wrong";
    detail = `Your ${kind} could not be created. Please try again.`;
  } else if (downloaded) {
    title = doneTitle ?? (isZip ? "Your files are ready" : "Your PDF is ready");
    detail = "The download has started. Check your downloads folder.";
  } else if (!waiting && rendering) {
    title = "Almost ready";
  } else if (blob) {
    detail = `${progress.total} ${progress.total === 1 ? "page" : "pages"} ready`;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-dialog-title"
      className="print-hide animate-fade-in fixed inset-0 z-[60] overflow-y-auto bg-stone-50"
    >
      <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center px-4 pb-10 pt-8 text-center sm:pt-12">
        <Logo className="text-[20px]" />

        <h2 id="pdf-dialog-title" className="mt-12 text-2xl font-bold tracking-tight text-stone-900 sm:mt-16 sm:text-3xl">
          {title}
        </h2>
        <p className="mt-1 text-sm font-medium text-stone-500" aria-live="polite">
          {detail}
        </p>

        {!error && !downloaded && (
          <>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="mt-8 h-4 w-full max-w-2xl overflow-hidden bg-white ring-1 ring-stone-200"
            >
              <div className="h-full bg-accent transition-[width] duration-300 ease-linear" style={{ width: `${percent}%` }} />
            </div>
            <p className="mt-6 text-5xl font-bold tabular-nums text-stone-900">{percent}%</p>
            <p className="mt-1 text-xl uppercase tracking-wide text-stone-600">{waiting || rendering ? "Processing" : "Done"}</p>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="mt-6 rounded-lg px-4 py-2 text-sm font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
            >
              Cancel
            </button>
          </>
        )}

        {error && (
          <div className="mt-8 flex w-full max-w-md flex-col gap-3">
            <button type="button" onClick={render} className="rounded-xl bg-accent px-6 py-4 text-lg font-semibold text-paper shadow-card transition hover:bg-accent-hover">
              Try again
            </button>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-200 bg-white px-6 py-3 text-sm font-semibold text-stone-700 transition hover:border-stone-300 hover:bg-stone-50"
            >
              Back
            </button>
          </div>
        )}

        {downloaded && blob && (
          <>
            <div className="mt-8 flex w-full max-w-lg items-center gap-3">
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Back"
                title="Back"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-stone-800 text-white shadow-card transition hover:bg-stone-900"
              >
                <svg aria-hidden width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 10H4M9 5l-5 5 5 5" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => downloadBlob(blob, filename)}
                className="flex flex-1 items-center justify-center gap-3 rounded-xl bg-accent px-6 py-5 text-lg font-semibold text-paper shadow-card transition hover:bg-accent-hover sm:text-xl"
              >
                <svg aria-hidden width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 3v10M5.5 8.5 10 13l4.5-4.5M4 16.5h12" />
                </svg>
                Download {isZip ? "files" : filename.endsWith(".jpg") ? "JPG" : filename.includes("compressed") ? "compressed PDF" : "PDF"}
              </button>
            </div>

            {originalSize !== undefined && <Savings before={originalSize} after={blob.size} />}

            {continueFrom && (
              <nav aria-label="More PDF tools" className="mt-10 w-full rounded-2xl border border-stone-200 bg-white p-5 text-left shadow-sm sm:p-6">
                <h3 className="mb-3 font-semibold text-stone-900">Continue to...</h3>
                <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                  {LIVE_TOOLS.filter((t) => t.slug !== continueFrom).map((t) => (
                    <li key={t.slug}>
                      <Link
                        href={`/tools/${t.slug}`}
                        className="flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm font-medium text-stone-800 transition hover:bg-stone-50"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                          <ToolIcon name={t.icon} className="h-5 w-5" />
                        </span>
                        <span className="flex-1">{t.name}</span>
                        <span aria-hidden className="text-stone-400">›</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </>
        )}

        <div className="mt-12 flex w-full flex-col items-center gap-6">
          <AdSlot unit="pdfWait" eager />
          <ResponsiveAd />
          <SponsoredLink />
        </div>
      </div>
    </div>
  );
}

/** "74% saved" ring with the sizes before and after, as on the compress result. */
function Savings({ before, after }: { before: number; after: number }) {
  const saved = Math.max(0, Math.round((1 - after / before) * 100));
  return (
    <div className="mt-8 flex items-center gap-5 text-left">
      <div className="relative h-24 w-24 shrink-0">
        <svg viewBox="0 0 88 88" className="h-24 w-24 -rotate-90">
          <circle cx="44" cy="44" r={RING_R} fill="none" strokeWidth="7" className="stroke-stone-200" />
          <circle
            cx="44"
            cy="44"
            r={RING_R}
            fill="none"
            strokeWidth="7"
            strokeLinecap="round"
            className="stroke-accent"
            strokeDasharray={RING_C}
            strokeDashoffset={RING_C * (1 - saved / 100)}
          />
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold tabular-nums text-stone-900">{saved}%</span>
          <span className="text-[9px] font-semibold uppercase tracking-wide text-stone-500">Saved</span>
        </span>
      </div>
      <div>
        <p className="text-stone-600">
          {saved > 0 ? `Your PDF is now ${saved}% smaller!` : "This PDF was already well compressed."}
        </p>
        <p className="mt-0.5 text-lg font-semibold tabular-nums text-stone-900">
          {formatSize(before)} → {formatSize(after)}
        </p>
      </div>
    </div>
  );
}
