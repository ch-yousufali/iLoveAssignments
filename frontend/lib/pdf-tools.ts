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
      throw new ToolError(`"${file.name}" is locked with a password. Remove it with Unlock PDF first, then try again.`);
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

/** Text and image types Edit PDF can place on a page. */
export const EDIT_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif";

/** Edit PDF text: line height and baseline as a share of the font size (Helvetica / Arial). */
export const TEXT_LINE_HEIGHT = 1.2;
const TEXT_BASELINE = 0.95;

/**
 * Something added on top of a page in Edit PDF. Positions and sizes are
 * shares (0-1) of the page as it is shown, from its top left, so they do
 * not depend on zoom. Text size is in points.
 */
export type Overlay =
  | { kind: "text"; page: number; x: number; y: number; text: string; size: number; color: string }
  | { kind: "highlight"; page: number; x: number; y: number; w: number; h: number; color: string }
  | { kind: "image"; page: number; x: number; y: number; w: number; h: number; bytes: Uint8Array; format: "png" | "jpg" };

/** Width and height, in points, of each page as shown (its rotation applied). */
export async function readPageSizes(bytes: Uint8Array): Promise<{ width: number; height: number }[]> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.load(bytes, LOAD_OPTIONS);
  return doc.getPages().map((page) => {
    const box = page.getCropBox();
    const sideways = page.getRotation().angle % 180 !== 0;
    return sideways ? { width: box.height, height: box.width } : { width: box.width, height: box.height };
  });
}

const hexColor = async (hex: string) => {
  const { rgb } = await import("pdf-lib");
  const n = parseInt(hex.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/** Text Helvetica cannot write (non-Latin scripts, emoji) is drawn as a picture instead. */
async function textToPng(text: string, size: number, color: string): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const scale = 4; // pixels per point: sharp when printed
  const lines = text.split("\n");
  const font = `${size * scale}px Helvetica, Arial, sans-serif`;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ToolError("Your browser could not prepare the text.");
  ctx.font = font;
  const width = Math.max(1, ...lines.map((l) => ctx.measureText(l).width)) / scale;
  const height = lines.length * size * TEXT_LINE_HEIGHT;
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  ctx.font = font;
  ctx.fillStyle = color;
  lines.forEach((line, i) => ctx.fillText(line, 0, (i * TEXT_LINE_HEIGHT + TEXT_BASELINE) * size * scale));
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new ToolError("Your browser could not prepare the text.");
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width, height };
}

/** Draws the Edit PDF overlays onto a copy of the PDF. */
export async function applyEdits(bytes: Uint8Array, overlays: Overlay[], onProgress?: Progress, isCancelled?: () => boolean): Promise<Uint8Array | null> {
  const { PDFDocument, StandardFonts, BlendMode, degrees } = await import("pdf-lib");
  const doc = await PDFDocument.load(bytes, LOAD_OPTIONS);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  // A signature placed on several pages is embedded once.
  const images = new Map<Uint8Array, import("pdf-lib").PDFImage>();
  const embed = async (data: Uint8Array, format: "png" | "jpg") => {
    let image = images.get(data);
    if (!image) {
      image = format === "png" ? await doc.embedPng(data) : await doc.embedJpg(data);
      images.set(data, image);
    }
    return image;
  };

  onProgress?.(0, overlays.length);
  for (let i = 0; i < overlays.length; i++) {
    if (isCancelled?.()) return null;
    const o = overlays[i];
    const page = pages[o.page];
    const box = page.getCropBox();
    const turn = ((page.getRotation().angle % 360) + 360) % 360;
    const shownW = turn % 180 ? box.height : box.width;
    const shownH = turn % 180 ? box.width : box.height;
    // A point on the page as shown -> PDF coordinates. Drawing with the
    // page's own turn keeps the item upright on a rotated page.
    const at = (u: number, v: number) => {
      const [p, q] = turn === 90 ? [v, u] : turn === 180 ? [1 - u, v] : turn === 270 ? [1 - v, 1 - u] : [u, 1 - v];
      return { x: box.x + p * box.width, y: box.y + q * box.height };
    };
    const rotate = degrees(turn);

    if (o.kind === "highlight") {
      page.drawRectangle({
        ...at(o.x, o.y + o.h),
        width: o.w * shownW,
        height: o.h * shownH,
        color: await hexColor(o.color),
        blendMode: BlendMode.Multiply,
        rotate,
      });
    } else if (o.kind === "image") {
      page.drawImage(await embed(o.bytes, o.format), { ...at(o.x, o.y + o.h), width: o.w * shownW, height: o.h * shownH, rotate });
    } else if (o.text.trim()) {
      let encodable = true;
      try {
        font.encodeText(o.text.replace(/\n/g, ""));
      } catch {
        encodable = false;
      }
      if (encodable) {
        const color = await hexColor(o.color);
        o.text.split("\n").forEach((line, j) => {
          const v = o.y + ((j * TEXT_LINE_HEIGHT + TEXT_BASELINE) * o.size) / shownH;
          page.drawText(line, { ...at(o.x, v), size: o.size, font, color, rotate });
        });
      } else {
        const png = await textToPng(o.text, o.size, o.color);
        const image = await doc.embedPng(png.bytes);
        page.drawImage(image, { ...at(o.x, o.y + png.height / shownH), width: png.width, height: png.height, rotate });
      }
    }
    onProgress?.(i + 1, overlays.length);
  }
  return doc.save();
}

/**
 * Reads an image for Edit PDF: photos are scaled down and kept as JPEG,
 * anything that may be transparent (PNG, GIF, WebP) becomes a PNG.
 */
export async function prepareOverlayImage(file: File): Promise<{ bytes: Uint8Array; format: "png" | "jpg"; aspect: number; url: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new ToolError(`"${file.name}" could not be read as an image.`);
    });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new ToolError("Your browser could not prepare the image.");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const format = /jpe?g$/i.test(file.type) || /\.jpe?g$/i.test(file.name) ? "jpg" : "png";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format === "jpg" ? "image/jpeg" : "image/png", 0.9));
    if (!blob) throw new ToolError("Your browser could not prepare the image.");
    return { bytes: new Uint8Array(await blob.arrayBuffer()), format, aspect: canvas.height / canvas.width, url: URL.createObjectURL(blob) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const pdfBlob = (bytes: Uint8Array) => new Blob([bytes], { type: "application/pdf" });

/** "Notes Chapter 3.pdf" -> "Notes Chapter 3" */
export const baseName = (name: string) => name.replace(/\.[^.]+$/, "") || "document";

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export type CompressLevel = "low" | "recommended" | "extreme";

/** JPEG quality and the longest side images are shrunk to, per level. */
const COMPRESS_IMAGES: Record<Exclude<CompressLevel, "extreme">, { quality: number; maxSide: number }> = {
  low: { quality: 0.8, maxSide: 2400 },
  recommended: { quality: 0.6, maxSide: 1600 },
};
/** Extreme: every page drawn as one picture at this resolution. */
const EXTREME_DPI = 110;
const EXTREME_QUALITY = 0.5;

async function canvasJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array | null> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  return blob && new Uint8Array(await blob.arrayBuffer());
}

/**
 * Makes a PDF smaller in the browser. "low" and "recommended" re-encode the
 * JPEG photos inside it (scans and phone pictures, where the weight usually
 * is) and keep the text as text. "extreme" redraws every page as a picture,
 * which shrinks most but the text can no longer be selected.
 * Never returns a file bigger than the one given.
 */
export async function compressPdf(bytes: Uint8Array, level: CompressLevel, onProgress?: Progress, isCancelled?: () => boolean): Promise<Uint8Array | null> {
  const out = level === "extreme" ? await rasterizePdf(bytes, onProgress, isCancelled) : await recompressImages(bytes, COMPRESS_IMAGES[level], onProgress, isCancelled);
  if (!out) return null;
  return out.length < bytes.length ? out : bytes;
}

async function recompressImages(
  bytes: Uint8Array,
  { quality, maxSide }: { quality: number; maxSide: number },
  onProgress?: Progress,
  isCancelled?: () => boolean,
): Promise<Uint8Array | null> {
  const { PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFArray } = await import("pdf-lib");
  const doc = await PDFDocument.load(bytes, LOAD_OPTIONS);
  const name = (n: string) => PDFName.of(n);

  // Plain JPEG images only: CMYK ones and those with a Decode array would
  // come back with the wrong colours after a trip through the canvas.
  const images = doc.context.enumerateIndirectObjects().filter(([, obj]) => {
    if (!(obj instanceof PDFRawStream)) return false;
    const dict = obj.dict;
    if (dict.get(name("Subtype")) !== name("Image")) return false;
    const filter = dict.get(name("Filter"));
    const jpeg = filter === name("DCTDecode") || (filter instanceof PDFArray && filter.size() === 1 && filter.get(0) === name("DCTDecode"));
    return jpeg && dict.get(name("ColorSpace")) !== name("DeviceCMYK") && !dict.has(name("Decode"));
  });

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ToolError("Your browser could not compress this PDF.");
  onProgress?.(0, images.length);
  for (let i = 0; i < images.length; i++) {
    if (isCancelled?.()) return null;
    const [ref, stream] = images[i] as [import("pdf-lib").PDFRef, import("pdf-lib").PDFRawStream];
    try {
      const bitmap = await createImageBitmap(new Blob([stream.contents], { type: "image/jpeg" }));
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const jpeg = await canvasJpeg(canvas, quality);
      if (jpeg && jpeg.length < stream.contents.length) {
        const dict = stream.dict.clone(doc.context);
        dict.set(name("Width"), PDFNumber.of(canvas.width));
        dict.set(name("Height"), PDFNumber.of(canvas.height));
        dict.set(name("ColorSpace"), name("DeviceRGB"));
        dict.set(name("BitsPerComponent"), PDFNumber.of(8));
        dict.set(name("Filter"), name("DCTDecode"));
        dict.delete(name("DecodeParms"));
        doc.context.assign(ref, PDFRawStream.of(dict, jpeg));
      }
    } catch {
      // An image the browser cannot read stays as it was.
    }
    onProgress?.(i + 1, images.length);
  }
  return doc.save({ useObjectStreams: true });
}

async function rasterizePdf(bytes: Uint8Array, onProgress?: Progress, isCancelled?: () => boolean): Promise<Uint8Array | null> {
  const [pdfjs, { PDFDocument }] = await Promise.all([loadPdfJs(), import("pdf-lib")]);
  const src = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  try {
    const out = await PDFDocument.create();
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new ToolError("Your browser could not compress this PDF.");
    onProgress?.(0, src.numPages);
    for (let i = 1; i <= src.numPages; i++) {
      if (isCancelled?.()) return null;
      const page = await src.getPage(i);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: EXTREME_DPI / 72 });
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      page.cleanup();
      const jpeg = await canvasJpeg(canvas, EXTREME_QUALITY);
      if (!jpeg) throw new ToolError("Your browser could not compress this PDF.");
      const image = await out.embedJpg(jpeg);
      out.addPage([size.width, size.height]).drawImage(image, { x: 0, y: 0, width: size.width, height: size.height });
      onProgress?.(i, src.numPages);
    }
    return out.save();
  } finally {
    src.destroy();
  }
}

/* ---------- Protect and unlock (the pdf-lib fork that can encrypt) ---------- */

/** Locks a PDF with a password. Anyone opening it must type the password. */
export async function protectPdf(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const doc = await PDFDocument.load(bytes, LOAD_OPTIONS);
  // Same password for opening and for full rights: whoever knows it can
  // print, copy and edit, as with iLovePDF.
  doc.encrypt({
    userPassword: password,
    ownerPassword: password,
    permissions: {
      printing: "highResolution",
      modifying: true,
      copying: true,
      annotating: true,
      fillingForms: true,
      contentAccessibility: true,
      documentAssembly: true,
    },
  });
  return doc.save();
}

/**
 * Reads whether a PDF is locked: "open" needs a password to open it,
 * "restricted" opens but blocks printing or copying, "none" is not locked.
 */
export async function lockKind(bytes: Uint8Array): Promise<"open" | "restricted" | "none"> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const probe = await PDFDocument.load(bytes, { ...LOAD_OPTIONS, ignoreEncryption: true });
  if (!probe.isEncrypted) return "none";
  try {
    await PDFDocument.load(bytes, { ...LOAD_OPTIONS, password: "" });
    return "restricted";
  } catch {
    return "open";
  }
}

/** Removes the password and restrictions. Throws a ToolError for a wrong password. */
export async function unlockPdf(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  let doc;
  try {
    doc = await PDFDocument.load(bytes, { ...LOAD_OPTIONS, password });
  } catch {
    throw new ToolError("That password is not right. Check it and try again.");
  }
  return doc.save();
}

/** Reads a file for the protect and unlock tools, which accept locked PDFs. */
export async function readPdfFile(file: File): Promise<{ bytes: Uint8Array; pageCount: number; lock: "open" | "restricted" | "none" }> {
  const { PDFDocument } = await import("@cantoo/pdf-lib");
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    const doc = await PDFDocument.load(bytes, { ...LOAD_OPTIONS, ignoreEncryption: true });
    return { bytes, pageCount: doc.getPageCount(), lock: doc.isEncrypted ? await lockKind(bytes) : "none" };
  } catch {
    throw new ToolError(`"${file.name}" could not be opened. It may be damaged or not a real PDF.`);
  }
}

/* ---------- Rotate, page numbers, watermark ---------- */

/** Turns pages clockwise; `rotations[i]` is the extra turn for page i. */
export async function rotatePdf(bytes: Uint8Array, rotations: number[], onProgress?: Progress, isCancelled?: () => boolean): Promise<Uint8Array | null> {
  const { PDFDocument, degrees } = await import("pdf-lib");
  const doc = await PDFDocument.load(bytes, LOAD_OPTIONS);
  const pages = doc.getPages();
  onProgress?.(0, pages.length);
  for (let i = 0; i < pages.length; i++) {
    if (isCancelled?.()) return null;
    const by = rotations[i] ?? 0;
    if (by) pages[i].setRotation(degrees((pages[i].getRotation().angle + by) % 360));
    onProgress?.(i + 1, pages.length);
  }
  return doc.save();
}

export type NumberPosition = "bottom-center" | "bottom-right" | "bottom-left" | "top-center" | "top-right" | "top-left";
export type NumberFormat = "n" | "page-n" | "n-of-total";

export interface PageNumberOptions {
  position: NumberPosition;
  format: NumberFormat;
  /** Number shown on the first page. */
  start: number;
  size: number;
}

/** Where a box of `w` x `h` goes on a page, in the page's unrotated space, for what the reader sees. */
function placeOnPage(page: import("pdf-lib").PDFPage, position: NumberPosition, w: number, h: number, margin: number) {
  const { width, height } = page.getSize();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;
  // The size the reader sees.
  const sideways = angle === 90 || angle === 270;
  const vw = sideways ? height : width;
  const vh = sideways ? width : height;
  const [v, hpos] = position.split("-") as ["top" | "bottom", "left" | "center" | "right"];
  const vx = hpos === "left" ? margin : hpos === "right" ? vw - margin - w : (vw - w) / 2;
  const vy = v === "top" ? vh - margin - h : margin;
  // Map the seen point back to page space, and turn the text with the page.
  if (angle === 90) return { x: vy + h, y: vx, rotate: 90 };
  if (angle === 180) return { x: vw - vx, y: vh - vy, rotate: 180 };
  if (angle === 270) return { x: width - vy - h, y: height - vx, rotate: 270 };
  return { x: vx, y: vy, rotate: 0 };
}

export async function addPageNumbers(bytes: Uint8Array, options: PageNumberOptions, onProgress?: Progress, isCancelled?: () => boolean): Promise<Uint8Array | null> {
  const { PDFDocument, StandardFonts, rgb, degrees } = await import("pdf-lib");
  const doc = await PDFDocument.load(bytes, LOAD_OPTIONS);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const last = options.start + pages.length - 1;
  onProgress?.(0, pages.length);
  for (let i = 0; i < pages.length; i++) {
    if (isCancelled?.()) return null;
    const n = options.start + i;
    const text = options.format === "n" ? String(n) : options.format === "page-n" ? `Page ${n}` : `Page ${n} of ${last}`;
    const w = font.widthOfTextAtSize(text, options.size);
    const at = placeOnPage(pages[i], options.position, w, options.size, 28);
    pages[i].drawText(text, { x: at.x, y: at.y, size: options.size, font, color: rgb(0.2, 0.2, 0.2), rotate: degrees(at.rotate) });
    onProgress?.(i + 1, pages.length);
  }
  return doc.save();
}

export interface WatermarkOptions {
  text: string;
  size: number;
  /** 0 to 1. */
  opacity: number;
  color: string;
  /** Across the page corner to corner, or straight. */
  diagonal: boolean;
}

const hexToRgb = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] as const;
};

export async function addWatermark(bytes: Uint8Array, options: WatermarkOptions, onProgress?: Progress, isCancelled?: () => boolean): Promise<Uint8Array | null> {
  const { PDFDocument, StandardFonts, rgb, degrees } = await import("pdf-lib");
  const doc = await PDFDocument.load(bytes, LOAD_OPTIONS);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const [r, g, b] = hexToRgb(options.color);
  const pages = doc.getPages();
  onProgress?.(0, pages.length);
  for (let i = 0; i < pages.length; i++) {
    if (isCancelled?.()) return null;
    const page = pages[i];
    const { width, height } = page.getSize();
    const turn = page.getRotation().angle;
    // Angle as the reader sees it, plus the page's own turn.
    const seen = options.diagonal ? (Math.atan2(height, width) * 180) / Math.PI : 0;
    const angle = seen + turn;
    const w = font.widthOfTextAtSize(options.text, options.size);
    const h = font.heightAtSize(options.size);
    // Centre the text on the page whatever the angle.
    const rad = (angle * Math.PI) / 180;
    const x = width / 2 - (Math.cos(rad) * w) / 2 + (Math.sin(rad) * h) / 2;
    const y = height / 2 - (Math.sin(rad) * w) / 2 - (Math.cos(rad) * h) / 2;
    page.drawText(options.text, { x, y, size: options.size, font, color: rgb(r, g, b), opacity: options.opacity, rotate: degrees(angle) });
    onProgress?.(i + 1, pages.length);
  }
  return doc.save();
}

/* ---------- PDF to JPG ---------- */

/** Every page (or the chosen ones) as a JPG; one image downloads as is, more come in a .zip. */
export async function pdfToImages(
  bytes: Uint8Array,
  name: string,
  { dpi, pages }: { dpi: number; pages?: number[] },
  onProgress?: Progress,
  isCancelled?: () => boolean,
): Promise<Blob | null> {
  const [pdfjs, { zipSync }] = await Promise.all([loadPdfJs(), import("fflate")]);
  const src = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  try {
    const list = pages ?? Array.from({ length: src.numPages }, (_, i) => i);
    const width = String(src.numPages).length;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new ToolError("Your browser could not draw the pages.");
    const files: Record<string, Uint8Array> = {};
    let single: Uint8Array | null = null;
    onProgress?.(0, list.length);
    for (let k = 0; k < list.length; k++) {
      if (isCancelled?.()) return null;
      const page = await src.getPage(list[k] + 1);
      const viewport = page.getViewport({ scale: dpi / 72 });
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      page.cleanup();
      const jpeg = await canvasJpeg(canvas, 0.9);
      if (!jpeg) throw new ToolError("Your browser could not draw the pages.");
      single = jpeg;
      files[`${name}-page-${String(list[k] + 1).padStart(width, "0")}.jpg`] = jpeg;
      onProgress?.(k + 1, list.length);
    }
    if (list.length === 1 && single) return new Blob([single], { type: "image/jpeg" });
    return new Blob([zipSync(files, { level: 0 })], { type: "application/zip" });
  } finally {
    src.destroy();
  }
}
