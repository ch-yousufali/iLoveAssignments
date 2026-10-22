// Renders the printable glyph sheets as one HTML file (one A4 page per sheet)
// and, if Chrome is available, prints it to PDF.
//
// Usage: node make-template.js [out_dir]

import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as S from "./sheets.js";

const GUIDE = "#96c8eb"; // light blue: bright enough to vanish when thresholded
const BORDER = "#aaaaaa";
const LABEL = "#787878";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** `fill` (testing only): CSS font-family used to pre-write every cell. */
export function sheetSvg(sheet, fill = null) {
  const out = [];
  const half = S.MARK_SIZE / 2;
  for (const [cx, cy] of S.MARK_CENTERS) {
    out.push(`<rect x="${cx - half}" y="${cy - half}" width="${S.MARK_SIZE}" height="${S.MARK_SIZE}" fill="#000"/>`);
  }

  out.push(`<text x="${S.GRID_LEFT}" y="230" font-size="64" fill="#000">Glyph sheet ${sheet.id} of ${S.SHEETS.length}: ${esc(sheet.title)}</text>`);
  const help = [
    "Dark pen (black or dark blue), one character per box, natural size and style.",
    "Sit letters on the solid baseline; capitals touch the top dashed line, lowercase the middle one.",
    "Scan, or photograph flat in daylight with all four black corner squares visible. Send as a file, not a compressed chat photo.",
  ];
  help.forEach((line, i) => out.push(`<text x="${S.GRID_LEFT}" y="${300 + i * 42}" font-size="32" fill="${LABEL}">${esc(line)}</text>`));

  sheet.cells.forEach(({ char, variant }, i) => {
    const { x, y, w, h } = S.cellRect(i);
    const top = y - S.LABEL_H;
    out.push(`<rect x="${x}" y="${top}" width="${w}" height="${h + S.LABEL_H}" fill="none" stroke="${BORDER}" stroke-width="2"/>`);
    out.push(`<line x1="${x}" y1="${y}" x2="${x + w}" y2="${y}" stroke="${BORDER}" stroke-width="1"/>`);
    const label = variant > 1 ? `${char}  (version ${variant})` : char;
    out.push(`<text x="${x + 10}" y="${top + 36}" font-size="30" fill="${LABEL}">${esc(label)}</text>`);

    const guide = (frac, dashed) =>
      `<line x1="${x + 6}" y1="${y + h * frac}" x2="${x + w - 6}" y2="${y + h * frac}" stroke="${GUIDE}" stroke-width="${dashed ? 2 : 3}"${dashed ? ' stroke-dasharray="14 14"' : ""}/>`;
    out.push(guide(S.GUIDE_ASC, true), guide(S.GUIDE_XH, true), guide(S.GUIDE_BASE, false));
    if (fill) {
      const size = (S.GUIDE_BASE - S.GUIDE_ASC) * h * 1.35;
      out.push(`<text x="${x + 40 + variant * 12}" y="${y + h * S.GUIDE_BASE}" font-size="${size}" font-family="${fill}" fill="#1e3a8a" transform="rotate(${variant * 3 - 6} ${x + w / 2} ${y + h / 2})">${esc(char)}</text>`);
    }
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S.PAGE_W} ${S.PAGE_H}" width="210mm" height="297mm" font-family="DejaVu Sans, Arial, sans-serif">${out.join("")}</svg>`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = resolve(process.argv[2] ?? "out");
  mkdirSync(outDir, { recursive: true });

  const html = `<!doctype html><meta charset="utf-8"><title>Glyph sheets</title>
  <style>@page{size:A4;margin:0}body{margin:0}svg{display:block;page-break-after:always}</style>
  ${S.SHEETS.map((sheet) => sheetSvg(sheet)).join("\n")}`;
  const htmlPath = resolve(outDir, "glyph-sheets.html");
  writeFileSync(htmlPath, html);

  const pdfPath = resolve(outDir, "glyph-sheets.pdf");
  try {
    execFileSync("google-chrome", ["--headless", "--disable-gpu", "--no-pdf-header-footer", `--print-to-pdf=${pdfPath}`, `file://${htmlPath}`], { stdio: "ignore" });
    console.log(`wrote ${pdfPath}`);
  } catch {
    console.log(`wrote ${htmlPath} (Chrome not found; open it and print to PDF)`);
  }
}
