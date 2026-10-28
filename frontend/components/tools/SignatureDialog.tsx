"use client";

import { useEffect, useRef, useState } from "react";

const INKS = [
  { name: "Black", value: "#111111" },
  { name: "Blue", value: "#1d3fa8" },
];

/** Canvas size in CSS px; drawn at the screen's pixel ratio for a sharp line. */
const PAD_W = 560;
const PAD_H = 200;

export interface Signature {
  bytes: Uint8Array;
  /** Height / width. */
  aspect: number;
  url: string;
}

/**
 * Draw a signature with mouse, finger or pen. The result is a transparent
 * PNG trimmed to the ink, so it sits on any page without a white box.
 */
export default function SignatureDialog({ onDone, onClose }: { onDone: (sig: Signature) => void; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const bounds = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [ink, setInk] = useState(INKS[0].value);
  const [empty, setEmpty] = useState(true);
  const ratio = typeof window === "undefined" ? 2 : Math.min(3, Math.max(2, window.devicePixelRatio || 1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * PAD_W, y: ((e.clientY - rect.top) / rect.height) * PAD_H };
  };

  const stroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    const b = bounds.current ?? { x0: to.x, y0: to.y, x1: to.x, y1: to.y };
    bounds.current = {
      x0: Math.min(b.x0, from.x, to.x),
      y0: Math.min(b.y0, from.y, to.y),
      x1: Math.max(b.x1, from.x, to.x),
      y1: Math.max(b.y1, from.y, to.y),
    };
    setEmpty(false);
  };

  const clear = () => {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    bounds.current = null;
    setEmpty(true);
  };

  const done = () => {
    const canvas = canvasRef.current;
    const b = bounds.current;
    if (!canvas || !b) return;
    const pad = 4;
    const x = Math.max(0, Math.floor((b.x0 - pad) * ratio));
    const y = Math.max(0, Math.floor((b.y0 - pad) * ratio));
    const w = Math.min(canvas.width - x, Math.ceil((b.x1 - b.x0 + 2 * pad) * ratio));
    const h = Math.min(canvas.height - y, Math.ceil((b.y1 - b.y0 + 2 * pad) * ratio));
    const out = document.createElement("canvas");
    out.width = Math.max(1, w);
    out.height = Math.max(1, h);
    out.getContext("2d")?.drawImage(canvas, x, y, w, h, 0, 0, w, h);
    out.toBlob(async (blob) => {
      if (!blob) return;
      onDone({ bytes: new Uint8Array(await blob.arrayBuffer()), aspect: out.height / out.width, url: URL.createObjectURL(blob) });
    }, "image/png");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Draw your signature"
        className="w-full max-w-xl rounded-2xl bg-white p-5 shadow-page"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-semibold text-stone-900">Draw your signature</h2>
          <div className="flex items-center gap-1.5">
            {INKS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setInk(c.value)}
                aria-label={`${c.name} ink`}
                title={`${c.name} ink`}
                className={`h-7 w-7 rounded-full border-2 transition ${ink === c.value ? "border-stone-900" : "border-transparent"}`}
              >
                <span className="block h-full w-full rounded-full border-2 border-white" style={{ background: c.value }} />
              </button>
            ))}
          </div>
        </div>
        <canvas
          ref={canvasRef}
          width={PAD_W * ratio}
          height={PAD_H * ratio}
          className="block w-full touch-none rounded-xl border border-dashed border-stone-300 bg-stone-50"
          style={{ aspectRatio: `${PAD_W} / ${PAD_H}` }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            last.current = point(e);
            stroke(last.current, last.current);
          }}
          onPointerMove={(e) => {
            if (!last.current) return;
            const next = point(e);
            stroke(last.current, next);
            last.current = next;
          }}
          onPointerUp={() => (last.current = null)}
          onPointerCancel={() => (last.current = null)}
        />
        <p className="mt-2 text-xs text-stone-400">Sign with your mouse, finger or pen.</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" onClick={clear} className="rounded-lg px-3 py-2 text-sm text-stone-500 hover:text-stone-800">
            Clear
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={empty}
              onClick={done}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-paper transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              Use signature
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
