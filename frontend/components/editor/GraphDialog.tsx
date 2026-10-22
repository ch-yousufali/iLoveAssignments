"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_FIGURE, importPicture, parsePlot, PLOT_ASPECT, type FigureAttrs, type FigureLook } from "@/lib/figures";
import { parseEquation, parsePointList, preparePlot, type Join, type PlotSpec, type Series } from "@/lib/plot";
import { FigureView } from "./FigureView";

type Tab = "equation" | "points" | "picture";

export interface GraphDialogProps {
  /** The graph being edited, or null to make a new one. */
  editing: FigureAttrs | null;
  /** A graph found in the selected text or table, to start from. */
  prefill: PlotSpec | null;
  ink: string;
  fontStack: string;
  onClose: () => void;
  onSave: (attrs: FigureAttrs) => void;
}

const EXAMPLES = ["2x + 1", "x² − 4", "sin x", "1/x", "√x", "2^x"];

const JOINS: { id: Join; label: string }[] = [
  { id: "none", label: "Just points" },
  { id: "straight", label: "Straight lines" },
  { id: "smooth", label: "Smooth curve" },
  { id: "fit", label: "Best-fit line" },
];

type PointSeries = Extract<Series, { type: "points" }>;

const INPUT =
  "w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-[15px] text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-stone-400 focus:ring-4 focus:ring-stone-100";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-medium text-stone-500">{label}</span>
      {children}
    </label>
  );
}

const fmt = (n: number) => String(+n.toPrecision(10));

export default function GraphDialog({ editing, prefill, ink, fontStack, onClose, onSave }: GraphDialogProps) {
  const start = useMemo(() => (editing?.kind === "plot" ? parsePlot(editing.plot) : prefill), [editing, prefill]);
  const startPoints = start?.series.find((s): s is PointSeries => s.type === "points");

  const [tab, setTab] = useState<Tab>(editing?.kind === "image" ? "picture" : startPoints && !start?.series.some((s) => s.type === "function") ? "points" : "equation");
  const [equations, setEquations] = useState<{ expr: string; label?: string }[]>(() => {
    const fns = start?.series.filter((s): s is Extract<Series, { type: "function" }> => s.type === "function") ?? [];
    return fns.length ? fns.map((f) => ({ expr: f.expr, label: f.label })) : start ? [] : [{ expr: "" }];
  });
  const [points, setPoints] = useState<[string, string][]>(() =>
    startPoints ? startPoints.points.map(([x, y]) => [fmt(x), fmt(y)]) : Array.from({ length: 5 }, () => ["", ""] as [string, string]),
  );
  const [join, setJoin] = useState<Join>(startPoints?.join ?? "straight");
  const [title, setTitle] = useState(start?.title ?? "");
  const [xLabel, setXLabel] = useState(start?.xLabel ?? "x");
  const [yLabel, setYLabel] = useState(start?.yLabel ?? "y");
  const [grid, setGrid] = useState(start?.grid ?? false);
  const [xMin, setXMin] = useState(start?.xMin !== undefined ? fmt(start.xMin) : "");
  const [xMax, setXMax] = useState(start?.xMax !== undefined ? fmt(start.xMax) : "");
  // Point sets beyond the first (from pasted code) are kept as they are.
  const extraSets = useMemo(() => start?.series.filter((s): s is PointSeries => s.type === "points").slice(1) ?? [], [start]);

  const [picture, setPicture] = useState<{ src: string; aspect: number } | null>(
    editing?.kind === "image" ? { src: editing.src, aspect: editing.aspect } : null,
  );
  const [look, setLook] = useState<FigureLook>(editing?.look ?? "ink");
  const [pictureError, setPictureError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // A graph from pasted code may hold both equations and points: then
  // both tabs feed it. Otherwise the open tab decides what is drawn.
  const mixed = !!start?.series.some((s) => s.type === "function") && !!startPoints;

  const spec: PlotSpec = useMemo(() => {
    const series: Series[] = [];
    const useEquations = mixed || tab === "equation";
    const usePoints = mixed || tab === "points";
    for (const e of useEquations ? equations : []) {
      const text = e.expr.trim();
      if (!text || !parseEquation(text)) continue;
      series.push({ type: "function", expr: /=/.test(text) ? text : `y = ${text}`, ...(e.label ? { label: e.label } : {}) });
    }
    const pts = points
      .filter(([x, y]) => x.trim() && y.trim())
      .map(([x, y]) => [parseFloat(x.replace("−", "-")), parseFloat(y.replace("−", "-"))] as [number, number])
      .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    if (usePoints && pts.length) series.push({ type: "points", points: pts, join, ...(startPoints?.label ? { label: startPoints.label } : {}) });
    if (usePoints) series.push(...extraSets);
    const lo = parseFloat(xMin.replace("−", "-"));
    const hi = parseFloat(xMax.replace("−", "-"));
    const range = Number.isFinite(lo) && Number.isFinite(hi) && hi > lo ? { xMin: lo, xMax: hi } : {};
    return { title: title.trim(), xLabel: xLabel.trim(), yLabel: yLabel.trim(), grid, series, ...range };
  }, [equations, points, join, title, xLabel, yLabel, grid, xMin, xMax, extraSets, startPoints?.label, mixed, tab]);

  const canDraw = useMemo(() => preparePlot(spec) !== null, [spec]);

  const choosePicture = async (file: File | undefined) => {
    if (!file) return;
    setPictureError("");
    try {
      setPicture(await importPicture(file));
    } catch {
      setPictureError("That file could not be opened as a picture. Try a PNG or JPG.");
    }
  };

  const save = () => {
    if (tab === "picture") {
      // A different picture has different words: read them again.
      const labels = editing?.src === picture?.src ? editing?.labels ?? "" : "";
      if (picture) onSave({ ...DEFAULT_FIGURE, ...(editing ?? {}), kind: "image", src: picture.src, aspect: picture.aspect, plot: "", look, labels });
      return;
    }
    if (canDraw) onSave({ ...DEFAULT_FIGURE, ...(editing ?? {}), kind: "plot", plot: JSON.stringify(spec), src: "", aspect: PLOT_ASPECT });
  };

  const previewFigure: FigureAttrs =
    tab === "picture" && picture
      ? { ...DEFAULT_FIGURE, kind: "image", src: picture.src, aspect: picture.aspect, look }
      : { ...DEFAULT_FIGURE, plot: JSON.stringify(spec) };

  const previewRef = useRef<HTMLDivElement>(null);
  const [previewW, setPreviewW] = useState(360);
  useEffect(() => {
    const box = previewRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setPreviewW(Math.max(200, Math.min(box.clientWidth - 16, 560))));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  const previewH = previewW / (tab === "picture" && picture ? picture.aspect : PLOT_ASPECT);
  const hasPreview = tab === "picture" ? !!picture : canDraw;

  const updatePoint = (i: number, c: 0 | 1, value: string) =>
    setPoints((prev) => prev.map((p, k) => (k === i ? (c === 0 ? [value, p[1]] : [p[0], value]) : p)));

  /** Numbers pasted from a sheet or a chat fill the whole table. */
  const pastePoints = (e: React.ClipboardEvent) => {
    const pairs = parsePointList(e.clipboardData.getData("text/plain"));
    if (pairs.length < 2) return;
    e.preventDefault();
    setPoints(pairs.map(([x, y]) => [fmt(x), fmt(y)]));
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "equation", label: "Equation" },
    { id: "points", label: "Points / data" },
    { id: "picture", label: "Picture" },
  ];

  return (
    <div className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-stone-900/30 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={editing ? "Edit graph" : "Add a graph"} className="animate-sheet-up flex max-h-[100dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-card sm:max-h-[92dvh] sm:max-w-4xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
          <p className="text-[15px] font-semibold text-stone-900">{editing ? "Edit graph" : "Add a graph"}</p>
          <button type="button" onClick={onClose} className="rounded-md px-2 py-1 text-sm font-medium text-stone-500 hover:bg-stone-100">
            Cancel
          </button>
        </div>

        <div role="tablist" className="grid grid-cols-3 gap-1 border-b border-stone-200 p-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-lg py-2 text-[13px] font-medium transition ${tab === t.id ? "bg-stone-900 text-white" : "text-stone-500 hover:bg-stone-100"}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain sm:grid sm:grid-cols-[1fr_1.1fr]">
          {/* Preview: on top on phones, on the right on bigger screens. */}
          <div ref={previewRef} className="flex min-h-[200px] items-center justify-center border-b border-stone-200 bg-stone-50 p-2 sm:order-2 sm:border-b-0 sm:border-l">
            {hasPreview ? (
              <div className="rounded-lg bg-white p-2 shadow-sm">
                <FigureView figure={previewFigure} width={previewW} height={previewH} ink={ink} fontStack={fontStack} fontSize={18} />
              </div>
            ) : (
              <p className="max-w-[240px] text-center text-[13px] text-stone-400">
                {tab === "picture" ? "Your picture will show here." : "Type an equation or some points, and your graph appears here."}
              </p>
            )}
          </div>

          <div className="space-y-4 p-4 sm:order-1">
            {tab === "equation" && (
              <>
                <div className="space-y-2">
                  {equations.map((eq, i) => {
                    const bad = eq.expr.trim() !== "" && !parseEquation(eq.expr);
                    return (
                      <div key={i}>
                        <div className="flex items-center gap-2">
                          {!/=/.test(eq.expr) && <span className="shrink-0 text-[15px] text-stone-500">y =</span>}
                          <input
                            className={`${INPUT} ${bad ? "border-brand-500" : ""}`}
                            value={eq.expr}
                            placeholder="2x + 1"
                            autoFocus={i === 0 && !editing}
                            inputMode="text"
                            autoCapitalize="off"
                            autoCorrect="off"
                            spellCheck={false}
                            onChange={(e) => setEquations((prev) => prev.map((p, k) => (k === i ? { expr: e.target.value } : p)))}
                          />
                          {equations.length > 1 && (
                            <button
                              type="button"
                              aria-label="Remove this equation"
                              onClick={() => setEquations((prev) => prev.filter((_, k) => k !== i))}
                              className="shrink-0 rounded-md px-2 py-1 text-lg leading-none text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                            >
                              ×
                            </button>
                          )}
                        </div>
                        {bad && <p className="mt-1 text-[12px] text-brand-700">I can&apos;t read this one yet. Try something like 2x + 1 or sin x.</p>}
                      </div>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[12px] text-stone-400">Examples:</span>
                  {EXAMPLES.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() =>
                        setEquations((prev) => {
                          const empty = prev.findIndex((p) => !p.expr.trim());
                          return empty >= 0 ? prev.map((p, k) => (k === empty ? { expr: ex } : p)) : [...prev, { expr: ex }];
                        })
                      }
                      className="rounded-full border border-stone-200 px-2.5 py-1 text-[13px] text-stone-700 hover:bg-stone-50"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => setEquations((prev) => [...prev, { expr: "" }])} className="text-[13px] font-medium text-brand-700">
                  + Add another line to the same graph
                </button>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="x from (optional)">
                    <input className={INPUT} value={xMin} placeholder="auto" inputMode="decimal" onChange={(e) => setXMin(e.target.value)} />
                  </Field>
                  <Field label="x to (optional)">
                    <input className={INPUT} value={xMax} placeholder="auto" inputMode="decimal" onChange={(e) => setXMax(e.target.value)} />
                  </Field>
                </div>
              </>
            )}

            {tab === "points" && (
              <>
                <p className="text-[13px] text-stone-500">Type your readings, or paste two columns of numbers from Excel or a chat.</p>
                <div className="overflow-hidden rounded-lg border border-stone-200">
                  <div className="grid grid-cols-[1fr_1fr_32px] bg-stone-50 text-[12px] font-medium text-stone-500">
                    <span className="px-3 py-1.5">{xLabel || "x"}</span>
                    <span className="border-l border-stone-200 px-3 py-1.5">{yLabel || "y"}</span>
                    <span />
                  </div>
                  {points.map(([x, y], i) => (
                    <div key={i} className="grid grid-cols-[1fr_1fr_32px] border-t border-stone-200">
                      <input aria-label={`Row ${i + 1}, ${xLabel || "x"}`} className="min-w-0 px-3 py-2 text-[15px] outline-none focus:bg-stone-50" value={x} inputMode="decimal" onPaste={pastePoints} onChange={(e) => updatePoint(i, 0, e.target.value)} />
                      <input aria-label={`Row ${i + 1}, ${yLabel || "y"}`} className="min-w-0 border-l border-stone-200 px-3 py-2 text-[15px] outline-none focus:bg-stone-50" value={y} inputMode="decimal" onPaste={pastePoints} onChange={(e) => updatePoint(i, 1, e.target.value)} />
                      <button type="button" aria-label="Remove row" onClick={() => setPoints((prev) => prev.filter((_, k) => k !== i))} className="text-stone-300 hover:text-stone-600">
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => setPoints((prev) => [...prev, ["", ""]])} className="text-[13px] font-medium text-brand-700">
                  + Add row
                </button>
                <div>
                  <span className="mb-1.5 block text-[12px] font-medium text-stone-500">Join the points with</span>
                  <div className="flex flex-wrap gap-1.5">
                    {JOINS.map((j) => (
                      <button
                        key={j.id}
                        type="button"
                        aria-pressed={join === j.id}
                        onClick={() => setJoin(j.id)}
                        className={`rounded-full border px-3 py-1.5 text-[13px] transition ${join === j.id ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 text-stone-700 hover:bg-stone-50"}`}
                      >
                        {j.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab !== "picture" && (
              <div className="space-y-3 border-t border-stone-200 pt-4">
                <Field label="Title (optional)">
                  <input className={INPUT} value={title} placeholder="e.g. Distance against time" onChange={(e) => setTitle(e.target.value)} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Across (x axis)">
                    <input className={INPUT} value={xLabel} placeholder="Time (s)" onChange={(e) => setXLabel(e.target.value)} />
                  </Field>
                  <Field label="Up (y axis)">
                    <input className={INPUT} value={yLabel} placeholder="Distance (m)" onChange={(e) => setYLabel(e.target.value)} />
                  </Field>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-[14px] text-stone-700">
                  <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} className="h-4 w-4 accent-brand-600" />
                  Draw grid squares
                </label>
              </div>
            )}

            {tab === "picture" && (
              <>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => choosePicture(e.target.files?.[0])} />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    choosePicture(Array.from(e.dataTransfer.files).find((f) => f.type.startsWith("image/")));
                  }}
                  className="flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed border-stone-300 px-4 py-8 text-center transition hover:border-stone-400 hover:bg-stone-50"
                >
                  <span className="text-[15px] font-medium text-stone-800">{picture ? "Choose a different picture" : "Choose a picture"}</span>
                  <span className="text-[12px] text-stone-500">A graph, diagram or screenshot (PNG or JPG)</span>
                </button>
                {pictureError && <p className="text-[13px] text-brand-700">{pictureError}</p>}
                <p className="text-[13px] text-stone-500">
                  Tip: you can also copy a graph from ChatGPT or any website and paste it straight into your text.
                </p>
                {picture && (
                  <div>
                    <span className="mb-1.5 block text-[12px] font-medium text-stone-500">Colours on the page</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ["ink", "Pen ink (looks hand-drawn)"],
                          ["color", "Original colours"],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={look === id}
                          onClick={() => setLook(id)}
                          className={`rounded-full border px-3 py-1.5 text-[13px] transition ${look === id ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 text-stone-700 hover:bg-stone-50"}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-stone-200 px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClose} className="rounded-lg border border-stone-200 px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-50">
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!hasPreview}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-paper transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {editing ? "Save changes" : tab === "picture" ? "Add picture" : "Add graph"}
          </button>
        </div>
      </div>
    </div>
  );
}
