/**
 * Word to PDF, all in the browser: mammoth turns the .docx into plain HTML
 * (headings, lists, tables, images), the browser lays it out on pages of
 * the chosen size, and each page is drawn into the PDF as an image.
 * Breaks fall between lines, list items or table rows, never through one.
 */

import { ToolError } from "./pdf-tools";

export const WORD_ACCEPT = ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const isDocx = (file: File) => /\.docx$/i.test(file.name);

export type WordPageSize = "a4" | "letter";

/** Page size in CSS px (96 per inch) and in PDF points (72 per inch). */
const PAGES: Record<WordPageSize, { px: [number, number]; pt: [number, number] }> = {
  a4: { px: [794, 1123], pt: [595.28, 841.89] },
  letter: { px: [816, 1056], pt: [612, 792] },
};
/** One inch, as Word's default margins. */
const MARGIN = 96;
const PIXEL_RATIO = 2;

const STYLE = `
.w2p { font-family: Calibri, Carlito, Arial, Helvetica, sans-serif; font-size: 14.67px; line-height: 1.4; color: #111; overflow-wrap: break-word; }
.w2p > :first-child { margin-top: 0; }
.w2p p { margin: 0 0 10px; }
.w2p h1 { font-size: 26px; margin: 18px 0 10px; font-weight: 700; }
.w2p h2 { font-size: 21px; margin: 16px 0 8px; font-weight: 700; }
.w2p h3 { font-size: 18px; margin: 14px 0 6px; font-weight: 700; }
.w2p h4, .w2p h5, .w2p h6 { font-size: 15px; margin: 12px 0 6px; font-weight: 700; }
.w2p ul, .w2p ol { margin: 0 0 10px; padding-left: 28px; }
.w2p ul { list-style: disc; }
.w2p ol { list-style: decimal; }
.w2p li { margin: 0 0 4px; }
.w2p li > p { margin: 0; }
.w2p table { border-collapse: collapse; width: 100%; margin: 0 0 12px; }
.w2p td, .w2p th { border: 1px solid #999; padding: 4px 6px; vertical-align: top; text-align: left; }
.w2p td > p, .w2p th > p { margin: 0; }
.w2p img { max-width: 100%; height: auto; }
.w2p a { color: #1d4ed8; text-decoration: underline; }
.w2p strong { font-weight: 700; }
.w2p em { font-style: italic; }
.w2p u { text-decoration: underline; }
.w2p s { text-decoration: line-through; }
.w2p sup { vertical-align: super; font-size: 0.75em; }
.w2p sub { vertical-align: sub; font-size: 0.75em; }
`;

const yieldToBrowser = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Heights (from the top of `flow`) where a page may end without cutting through content. */
function breakPoints(flow: HTMLElement): number[] {
  const top = flow.getBoundingClientRect().top;
  const points = new Set<number>();
  const add = (y: number) => points.add(Math.round(y - top));
  const visit = (el: Element) => {
    const rect = el.getBoundingClientRect();
    add(rect.top);
    add(rect.bottom);
    if (el.tagName === "TABLE" || el.tagName === "TBODY" || el.tagName === "THEAD" || el.tagName === "UL" || el.tagName === "OL") {
      Array.from(el.children).forEach(visit);
    } else if (el.tagName === "TR" || el.tagName === "LI" || /^(P|H[1-6])$/.test(el.tagName)) {
      // Between any two lines of text.
      const range = document.createRange();
      range.selectNodeContents(el);
      for (const line of Array.from(range.getClientRects())) add(line.bottom);
      el.querySelectorAll("img").forEach((img) => {
        const r = img.getBoundingClientRect();
        add(r.top);
        add(r.bottom);
      });
    } else {
      Array.from(el.children).forEach(visit);
    }
  };
  Array.from(flow.children).forEach(visit);
  return Array.from(points).sort((a, b) => a - b);
}

/** Splits the content height into page slices [start, end). */
function paginate(points: number[], total: number, pageHeight: number): [number, number][] {
  const slices: [number, number][] = [];
  let start = 0;
  while (start < total - 1) {
    const limit = start + pageHeight;
    if (limit >= total) {
      slices.push([start, total]);
      break;
    }
    // The last break that fits; a block taller than a page is cut at the page edge.
    let end = limit;
    for (let i = points.length - 1; i >= 0; i--) {
      if (points[i] <= limit && points[i] > start + pageHeight * 0.3) {
        end = points[i];
        break;
      }
    }
    slices.push([start, end]);
    start = end;
  }
  return slices.length ? slices : [[0, 1]];
}

async function waitForImages(root: HTMLElement) {
  await Promise.all(
    Array.from(root.querySelectorAll("img")).map((img) => (img.complete ? null : img.decode().catch(() => {}))),
  );
}

/** Reads a .docx into HTML. Checked when the file is chosen, so a bad file is reported right away. */
export async function readDocx(file: File): Promise<string> {
  const mammoth = await import("mammoth");
  try {
    const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
    return value;
  } catch {
    throw new ToolError(`"${file.name}" could not be read. Open it in Word, save it as .docx and try again.`);
  }
}

export async function wordToPdf(
  html: string,
  size: WordPageSize,
  onProgress?: (done: number, total: number) => void,
  isCancelled?: () => boolean,
): Promise<Uint8Array | null> {
  const [{ toCanvas }, { PDFDocument }] = await Promise.all([import("html-to-image"), import("pdf-lib")]);

  const { px, pt } = PAGES[size];
  const [pageW, pageH] = px;
  const contentH = pageH - 2 * MARGIN;

  // An off-screen page: margins, then a window onto the content that is
  // moved down one page at a time.
  const page = document.createElement("div");
  page.style.cssText = `position:fixed;left:-${pageW + 100}px;top:0;width:${pageW}px;height:${pageH}px;padding:${MARGIN}px;box-sizing:border-box;background:#fff;`;
  const style = document.createElement("style");
  style.textContent = STYLE;
  const clip = document.createElement("div");
  clip.style.cssText = `overflow:hidden;width:${pageW - 2 * MARGIN}px;`;
  const flow = document.createElement("div");
  flow.className = "w2p";
  flow.innerHTML = html;
  // Only the document's own pictures, never anything from the web.
  flow.querySelectorAll("img").forEach((img) => {
    if (!img.src.startsWith("data:")) img.remove();
  });
  flow.querySelectorAll("a").forEach((a) => a.removeAttribute("href"));
  clip.append(flow);
  page.append(style, clip);
  document.body.append(page);

  try {
    await waitForImages(flow);
    await document.fonts.ready;
    const total = Math.ceil(flow.scrollHeight);
    const slices = paginate(breakPoints(flow), total, contentH);
    const out = await PDFDocument.create();
    onProgress?.(0, slices.length);

    for (let i = 0; i < slices.length; i++) {
      await yieldToBrowser();
      if (isCancelled?.()) return null;
      const [start, end] = slices[i];
      clip.style.height = `${end - start}px`;
      flow.style.marginTop = `${-start}px`;
      const canvas = await toCanvas(page, {
        pixelRatio: PIXEL_RATIO,
        backgroundColor: "#ffffff",
        width: pageW,
        height: pageH,
        style: { position: "static", left: "0", top: "0" },
      });
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
      canvas.width = 0;
      canvas.height = 0;
      if (!blob) throw new ToolError("Your browser could not draw the pages.");
      const image = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      out.addPage(pt).drawImage(image, { x: 0, y: 0, width: pt[0], height: pt[1] });
      onProgress?.(i + 1, slices.length);
    }
    return out.save();
  } finally {
    page.remove();
  }
}
