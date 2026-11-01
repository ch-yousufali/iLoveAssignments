"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Logo from "@/components/site/Logo";
import { ResponsiveAd } from "@/components/ads/AdSlot";
import { ErrorNote } from "./parts";

interface WorkspaceProps {
  /** Tool name, shown at the top of the side panel. */
  title: string;
  /** Options in the side panel. */
  panel?: React.ReactNode;
  /** One line above the main button (counts, tips). */
  info?: React.ReactNode;
  action: { label: string; disabled?: boolean; onClick: () => void };
  /** Small "add more" control, floating over the work area. */
  add?: React.ReactNode;
  onStartOver: () => void;
  error?: string | null;
  onErrorClose?: () => void;
  children: React.ReactNode;
}

/**
 * The full-screen work area once files are open, laid out like iLovePDF:
 * pages on the left, a panel with the options and the one main button on
 * the right. On phones the button sticks to the bottom and the options open
 * as a sheet.
 */
export default function Workspace({ title, panel, info, action, add, onStartOver, error, onErrorClose, children }: WorkspaceProps) {
  const [sheetOpen, setSheetOpen] = useState(false);

  // The workspace covers the page, so the page behind must not scroll.
  useEffect(() => {
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => void (root.style.overflow = before);
  }, []);

  const button = (
    <button
      type="button"
      disabled={action.disabled}
      onClick={() => {
        setSheetOpen(false);
        action.onClick();
      }}
      className="flex w-full items-center justify-center gap-3 rounded-xl bg-accent px-6 py-4 text-lg font-semibold text-paper shadow-card transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
    >
      {action.label}
      <svg aria-hidden width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 10h12M11 5l5 5-5 5" />
      </svg>
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-stone-100">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-stone-200 bg-white px-4">
        <Link href="/" className="flex items-center gap-2">
          <Logo className="text-[15px]" />
        </Link>
        <button
          type="button"
          onClick={onStartOver}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
        >
          <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M2 2l10 10M12 2 2 12" />
          </svg>
          Start over
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="relative min-w-0 flex-1 overflow-y-auto">
          {add && <div className="sticky top-0 z-20 flex justify-end px-4 pt-4 md:px-8">{add}</div>}
          <div className="px-4 pb-8 pt-4 md:px-8">
            {/* One banner above the pages: it scrolls away with them (never
                sticky, never over the panel or the main button), and its
                size is fixed once picked, so the pages don't jump around. */}
            <ResponsiveAd className="mb-6" />
            {error && onErrorClose && <ErrorNote message={error} onClose={onErrorClose} />}
            {children}
          </div>
        </main>

        <aside className="hidden w-[360px] shrink-0 flex-col border-l border-stone-200 bg-white md:flex lg:w-[400px]">
          <h2 className="border-b border-stone-200 px-6 py-5 text-center text-2xl font-bold tracking-tight text-stone-900">{title}</h2>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{panel}</div>
          <div className="border-t border-stone-200 px-6 py-5">
            {info && <p className="mb-3 text-center text-sm text-stone-500">{info}</p>}
            {button}
          </div>
        </aside>
      </div>

      {/* Phones: the button at the bottom, options in a sheet. */}
      <div className="shrink-0 border-t border-stone-200 bg-white px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 md:hidden">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-xs text-stone-500">{info}</p>
          {panel && (
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="shrink-0 rounded-lg border border-stone-200 px-3 py-1.5 text-sm font-medium text-stone-700"
            >
              Options
            </button>
          )}
        </div>
        {button}
      </div>

      {sheetOpen && panel && (
        <div className="animate-fade-in fixed inset-0 z-[55] flex items-end bg-stone-900/50 md:hidden" onClick={() => setSheetOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${title} options`}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up max-h-[80vh] w-full overflow-y-auto rounded-t-2xl bg-white px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-stone-900">{title}</h2>
              <button type="button" onClick={() => setSheetOpen(false)} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-stone-700 hover:bg-stone-100">
                Done
              </button>
            </div>
            {panel}
          </div>
        </div>
      )}
    </div>
  );
}

/** A titled group inside the side panel. */
export function PanelSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6 last:mb-0">
      <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-stone-400">{title}</h3>
      {children}
    </section>
  );
}

/** Big selectable cards stacked in the panel (split mode, page size...). */
export function PanelOptions<T extends string | number>({
  label,
  options,
  value,
  onChange,
  columns = 1,
}: {
  label: string;
  options: { id: T; title: string; body?: string }[];
  value: T;
  onChange: (v: T) => void;
  columns?: 1 | 2 | 3;
}) {
  const grid = columns === 3 ? "grid-cols-3" : columns === 2 ? "grid-cols-2" : "grid-cols-1";
  return (
    <div className={`grid gap-2 ${grid}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-xl border p-3 text-left transition ${
            value === o.id ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-stone-200 bg-white hover:border-stone-300"
          } ${o.body ? "" : "text-center"}`}
        >
          <span className="block text-sm font-semibold text-stone-900">{o.title}</span>
          {o.body && <span className="mt-1 block text-xs text-stone-500">{o.body}</span>}
        </button>
      ))}
    </div>
  );
}
