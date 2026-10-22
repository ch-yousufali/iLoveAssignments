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
}

export const FIGURE_SIZES: { id: FigureSize; label: string; width: number }[] = [
  { id: "small", label: "Small", width: 0.5 },
  { id: "medium", label: "Medium", width: 0.75 },
  { id: "large", label: "Large", width: 1 },
];

/** Graphs are drawn a little wider than tall, like on graph paper. */
export const PLOT_ASPECT = 1.35;

export const DEFAULT_FIGURE: FigureAttrs = { kind: "plot", plot: "", src: "", aspect: PLOT_ASPECT, size: "medium", look: "ink" };

const registry = new Map<string, FigureAttrs>();

/** The layout line for a figure: mark, key, width fraction and aspect. */
export function figureLine(attrs: FigureAttrs): string {
  const content = attrs.kind === "plot" ? attrs.plot : attrs.src;
  const key = `${attrs.kind[0]}${hashString(content).toString(36)}${attrs.look[0]}`;
  registry.set(key, attrs);
  const width = FIGURE_SIZES.find((s) => s.id === attrs.size)?.width ?? 0.75;
  return `${FIGURE_MARK}${key}|${width}|${attrs.aspect.toFixed(4)}`;
}

export function getFigure(key: string): FigureAttrs | undefined {
  return registry.get(key);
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
