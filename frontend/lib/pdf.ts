/**
 * Client-side PDF export. Each preview `.page` element is rendered to an
 * image from the very same DOM the user sees, then placed full-bleed on a
 * PDF page of the exact paper size. Same DOM -> the PDF matches the preview
 * (no print-dialog margins, scaling, or headers to get wrong).
 * Libraries are imported on demand so they never weigh down the editor.
 */

export interface PdfFormat {
  widthMm: number;
  heightMm: number;
}

/** Render scale: 2x the 96-dpi layout ~= 192 dpi, sharp in print, modest size. */
const PIXEL_RATIO = 2;
const JPEG_QUALITY = 0.92;

/**
 * Hand the main thread back to the browser so timers, the countdown and
 * paints can run between the heavy per-page steps.
 */
function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Async JPEG encode (off the main thread), unlike the blocking toDataURL. */
async function canvasToJpegBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
  if (!blob) throw new Error("Could not encode page image");
  return new Uint8Array(await blob.arrayBuffer());
}

export async function exportPagesToPdf(
  pages: HTMLElement[],
  format: PdfFormat,
  onProgress: (done: number, total: number) => void,
  isCancelled: () => boolean,
): Promise<Blob | null> {
  const [{ toCanvas, getFontEmbedCSS }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);

  // Fonts are embedded once and reused for every page.
  const fontEmbedCSS = await getFontEmbedCSS(pages[0]);

  const landscape = format.widthMm > format.heightMm;
  const doc = new jsPDF({
    unit: "mm",
    format: [format.widthMm, format.heightMm],
    orientation: landscape ? "landscape" : "portrait",
    compress: true,
  });

  for (let i = 0; i < pages.length; i += 1) {
    await yieldToBrowser();
    if (isCancelled()) return null;
    const page = pages[i];
    const canvas = await toCanvas(page, {
      pixelRatio: PIXEL_RATIO,
      backgroundColor: "#ffffff",
      fontEmbedCSS,
      width: page.offsetWidth,
      height: page.offsetHeight,
      // The preview may show pages scaled or shadowed; the export must not.
      style: { transform: "none", margin: "0", boxShadow: "none" },
    });
    await yieldToBrowser();
    const image = await canvasToJpegBytes(canvas);
    // Free the large bitmap now instead of waiting for GC.
    canvas.width = 0;
    canvas.height = 0;
    if (isCancelled()) return null;
    if (i > 0) doc.addPage([format.widthMm, format.heightMm], landscape ? "landscape" : "portrait");
    doc.addImage(image, "JPEG", 0, 0, format.widthMm, format.heightMm, undefined, "FAST");
    onProgress(i + 1, pages.length);
  }

  await yieldToBrowser();
  return doc.output("blob");
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a moment to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
