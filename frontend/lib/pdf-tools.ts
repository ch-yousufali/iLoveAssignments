/**
 * PDF work for the /tools pages, all in the browser: pdf-lib builds the
 * output files and pdf.js draws the page thumbnails. Both are imported on
 * first use so they never load with the rest of the site.
 */

export const PDF_ACCEPT = "application/pdf,.pdf";
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.bmp";

/** An error whose message is safe to show to the user as is. */
export class ToolError extends Error {}

export interface OpenedPdf {
  bytes: Uint8Array;
  pageCount: number;
}

/**
 * pdf-lib parses in one go by default, which freezes the page for seconds
 * on a big file; parsing in slices lets the browser keep drawing between.
 */
const LOAD_OPTIONS = { updateMetadata: false, parseSpeed: 1500 };

export const isPdf = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);
export const isImage = (file: File) => file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name);

/** Reads a PDF and checks pdf-lib can work with it. */
export async function openPdf(file: File): Promise<OpenedPdf> {
  const { PDFDocument } = await import("pdf-lib");
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    const doc = await PDFDocument.load(bytes, LOAD_OPTIONS);
    return { bytes, pageCount: doc.getPageCount() };
  } catch (err) {
    if (err instanceof Error && /encrypt/i.test(err.message)) {
      throw new ToolError(`"${file.name}" is locked with a password. Unlock it first, then try again.`);
    }
    throw new ToolError(`"${file.name}" could not be opened. It may be damaged or not a real PDF.`);
  }
}

type PdfJs = typeof import("pdfjs-dist");
let pdfjsPromise: Promise<PdfJs> | null = null;

function loadPdfJs(): Promise<PdfJs> {
  pdfjsPromise ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.js", import.meta.url).toString();
    return pdfjs;
  });
  return pdfjsPromise;
}

async function drawThumb(page: import("pdfjs-dist").PDFPageProxy, canvas: HTMLCanvasElement, width: number): Promise<string> {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: (width * ratio) / base.width });
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  page.cleanup();
  // A blob URL, not a data URL: encoded off the main thread and kept out
  // of the JS heap, which matters with hundreds of pages.
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  if (!blob) throw new Error("no image");
  return URL.createObjectURL(blob);
}

/**
 * Draws small page images, one at a time, calling `onThumb` as each is
 * ready so the grid fills in while the rest render. `pages` limits which
 * pages are drawn (0-based); all pages by default. The caller owns the
 * blob URLs it receives and revokes them when done.
 */
export async function renderThumbnails(
  bytes: Uint8Array,
  onThumb: (index: number, url: string) => void,
  isCancelled: () => boolean,
  { width = 220, pages }: { width?: number; pages?: number[] } = {},
): Promise<void> {
  const pdfjs = await loadPdfJs();
  // pdf.js hands the buffer to its worker, so give it a copy.
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  try {
    const list = pages ?? Array.from({ length: doc.numPages }, (_, i) => i);
    const canvas = document.createElement("canvas");
    for (const index of list) {
      if (isCancelled()) return;
      const url = await drawThumb(await doc.getPage(index + 1), canvas, width);
      if (isCancelled()) return URL.revokeObjectURL(url);
      onThumb(index, url);
    }
  } finally {
    doc.destroy();
  }
}

/**
 * Page images drawn on demand: the PDF stays open and `draw` renders one
 * page at a time, in the order asked. Lets a 1000-page file show only the
 * pages on screen instead of drawing them all up front.
 */
export interface Thumbnailer {
  draw: (index: number) => Promise<string>;
  destroy: () => void;
}

export async function openThumbnailer(bytes: Uint8Array, width = 220): Promise<Thumbnailer> {
  const pdfjs = await loadPdfJs();
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const canvas = document.createElement("canvas");
  let chain: Promise<unknown> = Promise.resolve();
  return {
    draw: (index) => {
      const next = chain.then(async () => drawThumb(await doc.getPage(index + 1), canvas, width));
      chain = next.catch(() => {});
      return next;
    },
    destroy: () => void doc.destroy(),
  };
}

/** One page of the output: page `index` (0-based) of source `src`. */
export interface PageRef {
  src: number;
  index: number;
  /** Extra clockwise turn in degrees, on top of the page's own rotation. */
  rotation: number;
}

type Progress = (done: number, total: number) => void;

/** Builds one PDF from pages of the given sources, in the given order. */
export async function buildPdf(sources: Uint8Array[], pages: PageRef[], onProgress?: Progress, isCancelled?: () => boolean): Promise<Uint8Array | null> {
  const { PDFDocument, degrees } = await import("pdf-lib");
  const out = await PDFDocument.create();
  const docs = await Promise.all(sources.map((bytes) => PDFDocument.load(bytes, LOAD_OPTIONS)));
  onProgress?.(0, pages.length);
  for (let i = 0; i < pages.length; i++) {
    if (isCancelled?.()) return null;
    const ref = pages[i];
    const [page] = await out.copyPages(docs[ref.src], [ref.index]);
    if (ref.rotation) page.setRotation(degrees((page.getRotation().angle + ref.rotation) % 360));
    out.addPage(page);
    onProgress?.(i + 1, pages.length);
  }
  return out.save();
}

/** Every page as its own PDF, packed in one .zip. */
export async function splitToZip(bytes: Uint8Array, baseName: string, onProgress?: Progress, isCancelled?: () => boolean): Promise<Blob | null> {
  const [{ PDFDocument }, { zipSync }] = await Promise.all([import("pdf-lib"), import("fflate")]);
  const doc = await PDFDocument.load(bytes, LOAD_OPTIONS);
  const count = doc.getPageCount();
  const width = String(count).length;
  const files: Record<string, Uint8Array> = {};
  onProgress?.(0, count);
  for (let i = 0; i < count; i++) {
    if (isCancelled?.()) return null;
    const out = await PDFDocument.create();
    const [page] = await out.copyPages(doc, [i]);
    out.addPage(page);
    files[`${baseName}-page-${String(i + 1).padStart(width, "0")}.pdf`] = await out.save();
    onProgress?.(i + 1, count);
  }
  // PDFs are already compressed, so store them as they are.
  return new Blob([zipSync(files, { level: 0 })], { type: "application/zip" });
}

export type ImagePageSize = "a4" | "letter" | "fit";
export type ImageOrientation = "auto" | "portrait" | "landscape";

export interface ImagesToPdfOptions {
  size: ImagePageSize;
  orientation: ImageOrientation;
  /** Space around each image, in points (72 per inch). */
  margin: number;
}

const PAGE_POINTS: Record<Exclude<ImagePageSize, "fit">, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

/** Longest side, in pixels, an image is kept at: sharp when printed, but phone photos stay small. */
const MAX_IMAGE_SIDE = 2400;

/**
 * Decodes an image (the browser applies the photo's own orientation),
 * turns it by `rotation`, scales big photos down and returns a JPEG.
 */
async function prepareImage(file: File, rotation: number): Promise<{ jpeg: Uint8Array; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new ToolError(`"${file.name}" could not be read as an image.`);
    });
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale);
    const h = Math.round(img.naturalHeight * scale);
    const sideways = rotation % 180 !== 0;
    const canvas = document.createElement("canvas");
    canvas.width = sideways ? h : w;
    canvas.height = sideways ? w : h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new ToolError("Your browser could not prepare the images.");
    // White behind transparent PNGs, as on paper.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw new ToolError("Your browser could not prepare the images.");
    return { jpeg: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function imagesToPdf(
  images: { file: File; rotation: number }[],
  options: ImagesToPdfOptions,
  onProgress?: Progress,
  isCancelled?: () => boolean,
): Promise<Uint8Array | null> {
  const { PDFDocument } = await import("pdf-lib");
  const out = await PDFDocument.create();
  onProgress?.(0, images.length);
  for (let i = 0; i < images.length; i++) {
    if (isCancelled?.()) return null;
    const { jpeg, width, height } = await prepareImage(images[i].file, images[i].rotation);
    const image = await out.embedJpg(jpeg);
    const m = options.margin;
    let pageW: number;
    let pageH: number;
    if (options.size === "fit") {
      // Page takes the image's shape; 150 px per inch keeps sizes sensible.
      pageW = (width / 150) * 72 + 2 * m;
      pageH = (height / 150) * 72 + 2 * m;
    } else {
      const [short, long] = PAGE_POINTS[options.size];
      const landscape = options.orientation === "landscape" || (options.orientation === "auto" && width > height);
      [pageW, pageH] = landscape ? [long, short] : [short, long];
    }
    const page = out.addPage([pageW, pageH]);
    const fit = Math.min((pageW - 2 * m) / width, (pageH - 2 * m) / height);
    const drawW = width * fit;
    const drawH = height * fit;
    page.drawImage(image, { x: (pageW - drawW) / 2, y: (pageH - drawH) / 2, width: drawW, height: drawH });
    onProgress?.(i + 1, images.length);
  }
  return out.save();
}

export const pdfBlob = (bytes: Uint8Array) => new Blob([bytes], { type: "application/pdf" });

/** "Notes Chapter 3.pdf" -> "Notes Chapter 3" */
export const baseName = (name: string) => name.replace(/\.[^.]+$/, "") || "document";

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
