"use client";

/** Small pieces shared by the PDF tools. */

export function RotateIcon() {
  return (
    <svg aria-hidden width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M13.5 8A5.5 5.5 0 1 1 11.6 3.8" />
      <path d="M13.5 2.5v3.3h-3.3" />
    </svg>
  );
}

export function TrashIcon() {
  return (
    <svg aria-hidden width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4" />
    </svg>
  );
}

export function CardButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 shadow-sm transition hover:border-stone-300 hover:text-stone-900"
    >
      {children}
    </button>
  );
}

interface ThumbProps {
  /** Image URL; a spinner shows until it is ready. */
  src?: string;
  /** Clockwise turn in degrees. */
  rotation?: number;
  alt: string;
}

/** A page or image preview inside a fixed square, turned by `rotation`. */
export function Thumb({ src, rotation = 0, alt }: ThumbProps) {
  return (
    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-stone-100 p-2">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="max-h-full max-w-full bg-paper shadow-card transition-transform duration-200"
          style={{
            transform: `rotate(${rotation}deg)${rotation % 180 ? " scale(0.75)" : ""}`,
          }}
        />
      ) : (
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-stone-300 border-t-brand-600" aria-label="Loading" />
      )}
    </div>
  );
}

export function ErrorNote({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div role="alert" className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <span>{message}</span>
      <button type="button" onClick={onClose} className="shrink-0 font-medium underline">
        OK
      </button>
    </div>
  );
}

/** The bar under the work area with the one main button. Sticks to the bottom on phones. */
export function ActionBar({ info, children }: { info: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-stone-200 bg-stone-50/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:rounded-2xl sm:border sm:bg-white sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone-500">{info}</p>
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      </div>
    </div>
  );
}

export function MainButton({ disabled, onClick, children }: { disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-paper transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export const DRAG_HINT = "Drag to change the order. On a phone, press and hold, then drag.";

let nextId = 0;
export const newId = () => `i${++nextId}`;
