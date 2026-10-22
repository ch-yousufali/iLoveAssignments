/**
 * Figures on the handwritten page: graphs drawn from a description (see
 * lib/plot) and pictures pasted or uploaded (a graph from a chat, a
 * diagram). In the layout text a figure is one line holding FIGURE_MARK
 * and its key; the figure itself waits in a registry for the page to draw.
 */

import { FIGURE_MARK, hashString } from "./handwriting";
import { plotFromPython, type PlotSpec } from "./plot";

export type FigureSize = "small" | "medium" | "large";
/** "ink": the picture redrawn in the pen's ink; "color": its own colours. */
export type FigureLook = "ink" | "color";

export interface FigureAttrs {
  kind: "plot" | "image";
  /** PlotSpec as JSON (kind "plot"). */
  plot: string;
  /** Picture as a data: URL (kind "image"); an http URL until it is copied in. */
  src: string;
  /** width / height. */
  aspect: number;
  size: FigureSize;
  look: FigureLook;
  /**
   * Words read from a picture (JSON PictureLabel[]; "" = not read yet). The
   * page rubs them out and writes them again in the chosen handwriting.
   */
  labels: string;
  /** Rewrite the picture's words in handwriting (when any were read). */
  relabel: boolean;
}

/** A word in a picture: its text and box, as fractions of the picture's size. */
export interface PictureLabel {
  t: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const FIGURE_SIZES: { id: FigureSize; label: string; width: number }[] = [
  { id: "small", label: "Small", width: 0.5 },
  { id: "medium", label: "Medium", width: 0.75 },
  { id: "large", label: "Large", width: 1 },
];

/** Graphs are drawn a little wider than tall, like on graph paper. */
export const PLOT_ASPECT = 1.35;

export const DEFAULT_FIGURE: FigureAttrs = { kind: "plot", plot: "", src: "", aspect: PLOT_ASPECT, size: "medium", look: "ink", labels: "", relabel: true };

const registry = new Map<string, FigureAttrs>();

/** The layout line for a figure: mark, key, width fraction and aspect. */
export function figureLine(attrs: FigureAttrs): string {
  const content = attrs.kind === "plot" ? attrs.plot : attrs.src;
  const relabel = attrs.kind === "image" && attrs.relabel && attrs.labels.length > 2 ? `r${hashString(attrs.labels).toString(36)}` : "";
  const key = `${attrs.kind[0]}${hashString(content).toString(36)}${attrs.look[0]}${relabel}`;
  registry.set(key, attrs);
  const width = FIGURE_SIZES.find((s) => s.id === attrs.size)?.width ?? 0.75;
  return `${FIGURE_MARK}${key}|${width}|${attrs.aspect.toFixed(4)}`;
}

export function getFigure(key: string): FigureAttrs | undefined {
  return registry.get(key);
}

export function parseLabels(json: string): PictureLabel[] {
  try {
    const list = JSON.parse(json) as PictureLabel[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function parsePlot(json: string): PlotSpec | null {
  try {
    const spec = JSON.parse(json) as PlotSpec;
    return spec && Array.isArray(spec.series) ? spec : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ *
 * Pictures
 * ------------------------------------------------------------------ */

/** Longest side kept: sharp in print, small enough to stay quick. */
const MAX_SIDE = 1600;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read this picture"));
    img.src = src;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Brings a picture into the document: a file, a data: URL, or a web
 * address (fetched; many sites do not allow that, which throws). It is
 * scaled down and stored inside the document, so it still prints later.
 */
export async function importPicture(source: Blob | string): Promise<{ src: string; aspect: number }> {
  let dataUrl: string;
  if (typeof source === "string" && !source.startsWith("data:")) {
    const res = await fetch(source, { mode: "cors" });
    if (!res.ok) throw new Error("Could not download this picture");
    dataUrl = await blobToDataUrl(await res.blob());
  } else {
    dataUrl = typeof source === "string" ? source : await blobToDataUrl(source);
  }
  const img = await loadImage(dataUrl);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) throw new Error("Could not read this picture");
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not read this picture");
  ctx.fillStyle = "#ffffff"; // transparent PNGs: on white, like paper
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { src: canvas.toDataURL("image/png"), aspect: canvas.width / canvas.height };
}

/** Picture files on the clipboard or dropped on the editor. */
export function pictureFiles(data: DataTransfer | null): File[] {
  return Array.from(data?.files ?? []).filter((f) => f.type.startsWith("image/"));
}

const prepared = new Map<string, Promise<HTMLCanvasElement>>();

/**
 * The picture as ink on paper: the white page (or a dark chat background)
 * becomes see-through, so the ruled lines show through it. In "ink" each
 * mark keeps only its strength (the page tints it with the pen colour); in
 * "color" it keeps its own colour. Cached per picture and look.
 */
export function inkPicture(src: string, look: FigureLook): Promise<HTMLCanvasElement> {
  const key = `${look}:${src}`;
  let job = prepared.get(key);
  if (!job) {
    job = loadImage(src).then((img) => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const px = image.data;

      // The picture's background, from its border (median, so grid lines and
      // labels touching the edge do not count). A dark-mode screenshot is
      // turned light first (lightness flipped, colours kept: cyan stays cyan).
      const lighten = (r: number, g: number, b: number): [number, number, number] => {
        const shift = 255 - Math.max(r, g, b) - Math.min(r, g, b);
        return [r + shift, g + shift, b + shift];
      };
      const edge: [number, number, number][] = [];
      const sample = (x: number, y: number) => {
        const i = (y * canvas.width + x) * 4;
        edge.push([px[i], px[i + 1], px[i + 2]]);
      };
      for (let x = 0; x < canvas.width; x += 3) {
        sample(x, 0);
        sample(x, canvas.height - 1);
      }
      for (let y = 0; y < canvas.height; y += 3) {
        sample(0, y);
        sample(canvas.width - 1, y);
      }
      const median = (c: 0 | 1 | 2) => edge.map((p) => p[c]).sort((a, b) => a - b)[edge.length >> 1] ?? 255;
      let bg: [number, number, number] = [median(0), median(1), median(2)];
      const dark = (bg[0] + bg[1] + bg[2]) / 3 < 110;
      if (dark) bg = lighten(...bg);
      // Each channel scaled so the background becomes paper white.
      const gain = bg.map((c) => 255 / Math.max(60, c));

      for (let i = 0; i < px.length; i += 4) {
        let [r, g, b] = dark ? lighten(px[i], px[i + 1], px[i + 2]) : [px[i], px[i + 1], px[i + 2]];
        r = Math.min(255, r * gain[0]);
        g = Math.min(255, g * gain[1]);
        b = Math.min(255, b * gain[2]);
        // White -> transparent: how far the colour is from paper white.
        const strength = (255 - Math.min(r, g, b)) / 255;
        if (look === "ink") {
          // Faint greys (chart backgrounds, light grid) fade out; lines go solid.
          const a = Math.max(0, Math.min(1, (strength - 0.1) / 0.5));
          px[i] = px[i + 1] = px[i + 2] = 0;
          px[i + 3] = Math.round(a * 255);
        } else {
          const a = strength;
          const un = (c: number) => (a > 0 ? Math.round((c - 255 * (1 - a)) / a) : 0);
          px[i] = un(r);
          px[i + 1] = un(g);
          px[i + 2] = un(b);
          px[i + 3] = Math.round(a * 255);
        }
      }
      ctx.putImageData(image, 0, 0);
      return canvas;
    });
    prepared.set(key, job);
    job.catch(() => prepared.delete(key));
  }
  return job;
}

/**
 * Plotting code in pasted HTML (a chat's code block) becomes the graph it
 * draws; the editor reads the <figure> as a graph block.
 */
export function htmlCodeToFigures(html: string): string {
  if (!/<pre[\s>]/i.test(html) || !/plt\.|pyplot/.test(html)) return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("pre").forEach((pre) => {
    const code = (pre.querySelector("code") ?? pre).textContent ?? "";
    const spec = plotFromPython(code);
    if (!spec) return;
    const figure = doc.createElement("figure");
    figure.setAttribute("data-figure", "plot");
    figure.setAttribute("data-plot", JSON.stringify(spec));
    figure.setAttribute("data-aspect", String(PLOT_ASPECT));
    pre.replaceWith(figure);
  });
  return doc.body.innerHTML;
}

/**
 * Reads the words in a picture (axis names, numbers, titles of a pasted
 * graph) with OCR in the browser, so the page can write them in the
 * chosen handwriting. The reader (tesseract.js) loads only when a picture
 * is added. Each line of text becomes one label; a line the reader only
 * partly understood, and sideways text, stay as they are in the picture.
 */
export async function readLabels(src: string): Promise<PictureLabel[]> {
  // Read the cleaned picture: dark text on white, even from a dark-mode screenshot.
  const clean = await inkPicture(src, "color");
  const flat = document.createElement("canvas");
  flat.width = clean.width;
  flat.height = clean.height;
  const ctx = flat.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, flat.width, flat.height);
  ctx.drawImage(clean, 0, 0);
  const W = flat.width;
  const H = flat.height;

  const { createWorker, PSM } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    // Sparse text: labels scattered around a chart, not paragraphs.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const { data } = await worker.recognize(flat);
    const words: Box[] = data.words
      .filter((w) => w.confidence >= 55 && /[A-Za-z0-9]/.test(w.text) && w.bbox.y1 - w.bbox.y0 < H * 0.12 && w.bbox.y1 - w.bbox.y0 > 6)
      .map((w) => ({ t: w.text, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 }));
    if (!words.length) return [];
    const heights = words.map((b) => b.y1 - b.y0).sort((a, b) => a - b);
    const typical = heights[heights.length >> 1];
    const parts = textParts(ctx, W, H, typical);
    const inWord = (p: Box) => words.some((w) => near(w, p, 2));

    // Words side by side on one line make one label ("Time (s)"). A line
    // with unread letters touching it was misread: it is left alone.
    const lines = groupLines(words, typical).filter(
      (line) => !parts.some((p) => !inWord(p) && sameBand(p, line, typical) && gapBetween(p, line) < typical * 0.8),
    );

    // Lone numbers (0, 2, 4 on an axis) are too small for the page reader:
    // text-sized marks it skipped are read one group at a time. Only
    // numbers are kept, and letters stacked like sideways text are skipped.
    const free = parts.filter((p) => !words.some((w) => near(w, p, typical * 0.3)));
    const sideways = (p: Box) =>
      free.filter((q) => q !== p && Math.abs(centerX(q) - centerX(p)) < typical * 0.6 && Math.abs(centerY(q) - centerY(p)) < typical * 1.6).length >= 1 &&
      free.filter((q) => Math.abs(centerX(q) - centerX(p)) < typical * 0.6).length >= 3;
    for (const group of groupLines(free.filter((p) => !sideways(p)), typical).slice(0, 80)) {
      const pad = Math.round(typical * 0.4);
      const scale = 64 / (group.y1 - group.y0);
      const crop = document.createElement("canvas");
      crop.width = Math.round((group.x1 - group.x0 + 2 * pad) * scale);
      crop.height = Math.round((group.y1 - group.y0 + 2 * pad) * scale);
      const c = crop.getContext("2d")!;
      c.fillStyle = "#ffffff";
      c.fillRect(0, 0, crop.width, crop.height);
      c.drawImage(flat, group.x0 - pad, group.y0 - pad, group.x1 - group.x0 + 2 * pad, group.y1 - group.y0 + 2 * pad, 0, 0, crop.width, crop.height);
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE });
      const { data: one } = await worker.recognize(crop);
      const text = one.text.trim().replace(/^-/, "−");
      if (one.confidence >= 60 && /^[−+]?\d+(?:[.,]\d+)?%?$/.test(text)) lines.push({ ...group, t: text });
    }

    return lines.map((b) => ({ t: b.t, x: b.x0 / W, y: b.y0 / H, w: (b.x1 - b.x0) / W, h: (b.y1 - b.y0) / H }));
  } finally {
    await worker.terminate();
  }
}

interface Box {
  t: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const centerX = (b: Box) => (b.x0 + b.x1) / 2;
const centerY = (b: Box) => (b.y0 + b.y1) / 2;
const near = (a: Box, b: Box, m: number) => a.x0 - m < b.x1 && b.x0 - m < a.x1 && a.y0 - m < b.y1 && b.y0 - m < a.y1;
const sameBand = (a: Box, b: Box, typical: number) => Math.abs(centerY(a) - centerY(b)) < typical * 0.5;
const gapBetween = (a: Box, b: Box) => Math.max(a.x0 - b.x1, b.x0 - a.x1, 0);

/** Boxes on one text line, close together, joined left to right. */
function groupLines(boxes: Box[], typical: number): Box[] {
  const lines: Box[] = [];
  for (const b of boxes.slice().sort((p, q) => p.x0 - q.x0)) {
    const line = lines.find((l) => sameBand(l, b, typical) && gapBetween(l, b) < typical * 0.9);
    if (line) {
      line.t = line.t && b.t ? `${line.t} ${b.t}` : line.t || b.t;
      line.x0 = Math.min(line.x0, b.x0);
      line.y0 = Math.min(line.y0, b.y0);
      line.x1 = Math.max(line.x1, b.x1);
      line.y1 = Math.max(line.y1, b.y1);
    } else lines.push({ ...b });
  }
  return lines;
}

/** Ink marks the size of a letter or digit (lines and shapes are too long or big). */
function textParts(ctx: CanvasRenderingContext2D, W: number, H: number, typical: number): Box[] {
  const px = ctx.getImageData(0, 0, W, H).data;
  const ink = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i += 1) ink[i] = px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2] < 420 ? 1 : 0;

  const parts: Box[] = [];
  const stack: number[] = [];
  for (let start = 0; start < W * H; start += 1) {
    if (!ink[start]) continue;
    let x0 = W;
    let y0 = H;
    let x1 = 0;
    let y1 = 0;
    let count = 0;
    ink[start] = 0;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % W;
      const y = (p - x) / W;
      count += 1;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (const q of [p - 1, p + 1, p - W, p + W]) {
        if (q >= 0 && q < W * H && ink[q] && Math.abs((q % W) - x) <= 1) {
          ink[q] = 0;
          stack.push(q);
        }
      }
    }
    const h = y1 - y0 + 1;
    const w = x1 - x0 + 1;
    if (count >= 4 && h >= typical * 0.25 && h <= typical * 1.4 && w <= typical * 1.5) parts.push({ t: "", x0, y0, x1: x1 + 1, y1: y1 + 1 });
  }
  return parts;
}
