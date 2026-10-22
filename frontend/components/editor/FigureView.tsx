"use client";

import { memo, useLayoutEffect, useMemo, useRef } from "react";
import { mulberry32 } from "@/lib/handwriting";
import { inkPicture, parseLabels, parsePlot, type FigureAttrs, type PictureLabel } from "@/lib/figures";
import { bestFit, formatTick, preparePlot, type PlotSpec } from "@/lib/plot";

/* ------------------------------------------------------------------ *
 * Hand-drawn strokes
 * Every line bows and wobbles a little, seeded by its position, so the
 * graph looks drawn with a ruler and pen, yet never changes between renders.
 * ------------------------------------------------------------------ */

function ruled(x1: number, y1: number, x2: number, y2: number): string {
  const rand = mulberry32(Math.round(x1 * 7 + y1 * 13 + x2 * 17 + y2 * 19));
  const j = () => (rand() - 0.5) * 1.1;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const bow = (rand() - 0.5) * Math.min(2.5, len * 0.008);
  const mx = (x1 + x2) / 2 - ((y2 - y1) / len) * bow;
  const my = (y1 + y2) / 2 + ((x2 - x1) / len) * bow;
  return `M ${(x1 + j()).toFixed(1)} ${(y1 + j()).toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${(x2 + j()).toFixed(1)} ${(y2 + j()).toFixed(1)}`;
}

/** A freehand curve through points: tiny tremor, smooth joins. */
function freehand(pts: [number, number][], seed: number): string {
  if (pts.length < 2) return "";
  const rand = mulberry32(seed);
  const p = pts.map(([x, y]) => [x + (rand() - 0.5) * 0.5, y + (rand() - 0.5) * 0.5]);
  let d = `M ${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 1; i += 1) {
    const mx = (p[i][0] + p[i + 1][0]) / 2;
    const my = (p[i][1] + p[i + 1][1]) / 2;
    d += ` Q ${p[i][0].toFixed(1)} ${p[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = p[p.length - 1];
  return `${d} L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
}

/** Catmull-Rom curve through data points ("join with a smooth curve"). */
function smoothThrough(pts: [number, number][]): [number, number][] {
  if (pts.length < 3) return pts;
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let t = 0; t < 1; t += 0.1) {
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/* ------------------------------------------------------------------ *
 * Graph
 * ------------------------------------------------------------------ */

function HandPlot({ spec, width, height, ink, fontStack, fontSize }: { spec: PlotSpec; width: number; height: number; ink: string; fontStack: string; fontSize: number }) {
  const plot = useMemo(() => preparePlot(spec), [spec]);
  if (!plot) return null;
  const fs = Math.max(9, Math.min(fontSize * 0.78, width / 22));
  const pen = Math.max(1, fs * 0.09);

  // Room for tick numbers, axis names and the title.
  const left = fs * 2.6;
  // The x axis name goes just past the arrow when it is short ("x", "t (s)").
  const xNameWidth = spec.xLabel.length * fs * 0.5;
  const nameBeside = xNameWidth < width * 0.22;
  const right = nameBeside ? fs * 1.1 + xNameWidth : fs * 1.2;
  const top = spec.title ? fs * 2.9 : fs * 1.1;
  const bottom = fs * 2.4;
  const W = Math.max(10, width - left - right);
  const H = Math.max(10, height - top - bottom);
  const { x, y } = plot;
  const px = (v: number) => left + ((v - x.min) / (x.max - x.min)) * W;
  const py = (v: number) => top + H - ((v - y.min) / (y.max - y.min)) * H;

  // Axes cross at the origin when it is in view, like school graphs;
  // otherwise they run along the bottom and left edges.
  const ax = y.min <= 0 && y.max >= 0 ? py(0) : top + H;
  const ay = x.min <= 0 && x.max >= 0 ? px(0) : left;
  const atOrigin = ax !== top + H || ay !== left;

  const strokes: string[] = [];
  const grid: string[] = [];
  const texts: { x: number; y: number; s: string; anchor: "start" | "middle" | "end"; size?: number; halo?: boolean }[] = [];

  if (spec.grid) {
    for (const t of x.ticks) grid.push(ruled(px(t), top, px(t), top + H));
    for (const t of y.ticks) grid.push(ruled(left, py(t), left + W, py(t)));
  }

  // Axes with arrowheads at the positive ends.
  const arrow = fs * 0.45;
  const xe = left + W + fs * 0.5;
  const ye = top - fs * 0.5;
  strokes.push(ruled(left, ax, xe, ax), ruled(ay, top + H, ay, ye));
  strokes.push(ruled(xe - arrow, ax - arrow * 0.6, xe, ax), ruled(xe - arrow, ax + arrow * 0.6, xe, ax));
  strokes.push(ruled(ay - arrow * 0.6, ye + arrow, ay, ye), ruled(ay + arrow * 0.6, ye + arrow, ay, ye));

  // Ticks and their numbers. At the origin a single "0" serves both axes.
  const tick = fs * 0.28;
  for (const t of x.ticks) {
    const X = px(t);
    if (Math.abs(X - xe) < fs) continue;
    if (t === 0 && atOrigin && ay === X) continue;
    strokes.push(ruled(X, ax - tick, X, ax + tick));
    texts.push({ x: X, y: ax + tick + fs * 1.05, s: formatTick(t, x.step, plot.piUnits), anchor: "middle", halo: true });
  }
  for (const t of y.ticks) {
    const Y = py(t);
    if (Math.abs(Y - ye) < fs * 0.8) continue;
    if (t === 0 && atOrigin && ax === Y) continue;
    strokes.push(ruled(ay - tick, Y, ay + tick, Y));
    texts.push({ x: ay - tick - fs * 0.3, y: Y + fs * 0.35, s: formatTick(t, y.step, false), anchor: "end", halo: true });
  }
  if (atOrigin) texts.push({ x: ay - fs * 0.35, y: ax + fs * 1.05, s: "0", anchor: "end" });

  // Axis names at the arrow tips, the title above.
  if (nameBeside) texts.push({ x: xe + fs * 0.3, y: ax + fs * 0.35, s: spec.xLabel, anchor: "start" });
  else texts.push({ x: xe, y: ax < top + H - fs * 2.5 ? ax + tick + fs * 2.1 : ax - fs * 0.6, s: spec.xLabel, anchor: "end" });
  texts.push({ x: ay + fs * 0.6, y: ye + fs * 0.4, s: spec.yLabel, anchor: "start" });
  if (spec.title) texts.push({ x: left + W / 2, y: fs * 1.1, s: spec.title, anchor: "middle", size: fs * 1.15 });

  // Curves: clipped to the axes, broken where the equation is undefined.
  const curves: { d: string; dashed: boolean }[] = [];
  const legend: { label: string; dashed: boolean }[] = [];
  plot.curves.forEach((c, ci) => {
    let run: [number, number][] = [];
    const flush = () => {
      if (run.length > 1) curves.push({ d: freehand(run, ci * 977 + run.length), dashed: c.dashed });
      run = [];
    };
    for (const p of c.pts) {
      if (!p || p[1] < y.min || p[1] > y.max) {
        if (p) run.push([px(p[0]), py(Math.max(y.min, Math.min(y.max, p[1])))]);
        flush();
        continue;
      }
      run.push([px(p[0]), py(p[1])]);
    }
    flush();
    if (c.label) legend.push({ label: c.label, dashed: c.dashed });
  });

  // Curve names: a small key in the top right corner, a stroke of each
  // line beside its name, as students label a graph with two lines.
  if (legend.length > 0) {
    const kx = left + W * 0.58;
    legend.forEach((item, i) => {
      const ky = top + fs * (0.6 + i * 1.3);
      curves.push({ d: ruled(kx, ky - fs * 0.3, kx + fs * 1.4, ky - fs * 0.3), dashed: item.dashed });
      texts.push({ x: kx + fs * 1.8, y: ky, s: item.label, anchor: "start", halo: true });
    });
  }

  // Data points: small crosses, joined as asked.
  const marks: string[] = [];
  plot.marks.forEach((m, mi) => {
    const pts = m.pts.slice().sort((a, b) => a[0] - b[0]);
    const s = fs * 0.28;
    for (const [vx, vy] of pts) {
      const X = px(vx);
      const Y = py(vy);
      marks.push(ruled(X - s, Y - s, X + s, Y + s), ruled(X - s, Y + s, X + s, Y - s));
    }
    const scr = pts.map(([vx, vy]) => [px(vx), py(vy)] as [number, number]);
    if (m.join === "straight") for (let i = 1; i < scr.length; i += 1) curves.push({ d: ruled(scr[i - 1][0], scr[i - 1][1], scr[i][0], scr[i][1]), dashed: false });
    if (m.join === "smooth") curves.push({ d: freehand(smoothThrough(scr), mi * 131 + 7), dashed: false });
    if (m.join === "fit") {
      const fit = bestFit(pts);
      if (fit) {
        const [k, c] = fit;
        const x1 = x.min;
        const x2 = x.max;
        const clampY = (v: number) => Math.max(y.min, Math.min(y.max, v));
        const ya = clampY(k * x1 + c);
        const yb = clampY(k * x2 + c);
        const xa = k ? (ya - c) / k : x1;
        const xb = k ? (yb - c) / k : x2;
        curves.push({ d: ruled(px(xa), py(ya), px(xb), py(yb)), dashed: false });
      }
    }
    if (m.label) {
      const lastPt = scr[scr.length - 1];
      texts.push({ x: lastPt[0] - fs * 0.3, y: lastPt[1] - fs * 0.6, s: m.label, anchor: "end" });
    }
  });

  return (
    <svg aria-hidden width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: "block", overflow: "visible" }}>
      {grid.length > 0 && <path d={grid.join(" ")} fill="none" stroke={ink} strokeWidth={pen * 0.5} opacity={0.22} />}
      <path d={strokes.join(" ")} fill="none" stroke={ink} strokeWidth={pen} strokeLinecap="round" opacity={0.9} />
      {curves.map((c, i) => (
        <path key={i} d={c.d} fill="none" stroke={ink} strokeWidth={pen * 1.25} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={c.dashed ? `${fs * 0.5} ${fs * 0.35}` : undefined} />
      ))}
      {marks.length > 0 && <path d={marks.join(" ")} fill="none" stroke={ink} strokeWidth={pen * 1.1} strokeLinecap="round" />}
      {texts.map((t, i) =>
        t.s ? (
          <text
            key={i}
            x={t.x}
            y={t.y}
            textAnchor={t.anchor}
            fill={ink}
            fontFamily={fontStack}
            fontSize={t.size ?? fs}
            // A curve's name stays readable where it crosses grid lines.
            {...(t.halo ? { stroke: "#ffffff", strokeWidth: fs * 0.3, paintOrder: "stroke", strokeLinejoin: "round" } : {})}
          >
            {t.s}
          </text>
        ) : null,
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ *
 * Picture
 * ------------------------------------------------------------------ */

/** Render scale of pictures: sharp in the 2x PDF and on phone screens. */
const PICTURE_SCALE = 2.5;

let measure: CanvasRenderingContext2D | null = null;

/** Width of text in a font at a size, as the page will draw it. */
function textWidth(text: string, fontStack: string, size: number): number {
  measure ??= document.createElement("canvas").getContext("2d");
  if (!measure) return text.length * size * 0.5;
  measure.font = `${size}px ${fontStack}`;
  return measure.measureText(text).width;
}

/** Room rubbed out around a word, as a fraction of its height. */
const LABEL_PAD = 0.22;

function InkPicture({
  src,
  look,
  width,
  height,
  ink,
  tilt,
  labels,
  fontStack,
}: {
  src: string;
  look: FigureAttrs["look"];
  width: number;
  height: number;
  ink: string;
  tilt: number;
  /** Words to rub out of the picture and write in handwriting. */
  labels: PictureLabel[];
  fontStack: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const typical = useMemo(() => {
    const hs = labels.map((l) => l.h).sort((a, b) => a - b);
    return hs[hs.length >> 1] ?? 0;
  }, [labels]);
  useLayoutEffect(() => {
    let alive = true;
    inkPicture(src, look)
      .then((picture) => {
        const canvas = ref.current;
        if (!alive || !canvas) return;
        canvas.width = Math.round(width * PICTURE_SCALE);
        canvas.height = Math.round(height * PICTURE_SCALE);
        const ctx = canvas.getContext("2d")!;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
        if (look === "ink") {
          // Keep the marks' shapes, fill them with the pen colour.
          ctx.globalCompositeOperation = "source-in";
          ctx.fillStyle = ink;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.globalCompositeOperation = "source-over";
        }
        // The picture's own lettering is rubbed out; the page writes it again.
        for (const l of labels) {
          const pad = l.h * LABEL_PAD;
          const padX = pad * 1.4 * (height / width);
          ctx.clearRect((l.x - padX) * canvas.width, (l.y - pad) * canvas.height, (l.w + 2 * padX) * canvas.width, (l.h + 2 * pad) * canvas.height);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [src, look, width, height, ink, labels]);
  return (
    <div style={{ position: "relative", width, height, transform: `rotate(${tilt}deg)` }}>
      <canvas ref={ref} style={{ width, height, display: "block", opacity: 0.94 }} />
      {labels.map((l, i) => {
        // Chart lettering is mostly one size: lines are written at the usual
        // height, a title bigger; never wider than the line it replaces.
        const own = l.h > typical * 1.35 ? l.h : typical;
        const boxW = l.w * width;
        const bySize = own * height * 2;
        // Short numbers (2, 8) keep the common size; words fit their line.
        const size = Math.max(7, l.t.length < 3 ? bySize : Math.min(bySize, (boxW * 1.15 * 20) / Math.max(1, textWidth(l.t, fontStack, 20))));
        return (
          <span
            key={i}
            style={{
              position: "absolute",
              left: (l.x + l.w / 2) * width,
              top: (l.y + l.h / 2) * height,
              transform: "translate(-50%, -55%)",
              fontFamily: fontStack,
              fontSize: size,
              lineHeight: 1,
              color: ink,
              whiteSpace: "nowrap",
            }}
          >
            {l.t}
          </span>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */

export interface FigureViewProps {
  figure: FigureAttrs;
  width: number;
  height: number;
  ink: string;
  fontStack: string;
  fontSize: number;
  seed?: number;
}

const NO_LABELS: PictureLabel[] = [];

function FigureViewImpl({ figure, width, height, ink, fontStack, fontSize, seed = 1 }: FigureViewProps) {
  const spec = useMemo(() => (figure.kind === "plot" ? parsePlot(figure.plot) : null), [figure.kind, figure.plot]);
  const labels = useMemo(() => (figure.relabel ? parseLabels(figure.labels) : NO_LABELS), [figure.relabel, figure.labels]);
  if (figure.kind === "plot") {
    return spec ? <HandPlot spec={spec} width={width} height={height} ink={ink} fontStack={fontStack} fontSize={fontSize} /> : null;
  }
  if (!figure.src.startsWith("data:")) return null;
  // A slight tilt, as if pasted in or traced by hand.
  const tilt = (mulberry32(seed)() - 0.5) * 0.8;
  const w = Math.min(width, height * figure.aspect);
  return (
    <div style={{ width, height, display: "flex", justifyContent: "center", alignItems: "center" }}>
      <InkPicture src={figure.src} look={figure.look} width={w} height={w / figure.aspect} ink={ink} tilt={tilt} labels={labels} fontStack={fontStack} />
    </div>
  );
}

export const FigureView = memo(FigureViewImpl);
