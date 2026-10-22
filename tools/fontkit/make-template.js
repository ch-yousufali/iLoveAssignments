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

// Small raised / lowered characters are hard to read in a label: say what they are.
const RAISED = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁱⁿˣʸᵗ";
const RAISED_AS = "0123456789+-=()inxyt";
const LOWERED = "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓₙᵢⱼₖₘₜ";
const LOWERED_AS = "0123456789+-=()aeoxnijkmt";

function cellLabel(char, variant) {
  if (variant > 1) return `${char}  (version ${variant})`;
  const r = [...RAISED].indexOf(char);
  if (r >= 0) return `${char}  raised ${[...RAISED_AS][r]}`;
  const l = [...LOWERED].indexOf(char);
  if (l >= 0) return `${char}  low ${[...LOWERED_AS][l]}`;
  return char;
}

/** `fill` (testing only): CSS font-family used to pre-write every cell. */
export function sheetSvg(sheet, fill = null) {
  const out = [];
  const half = S.MARK_SIZE / 2;
  for (const [cx, cy] of S.MARK_CENTERS) {
    out.push(`<rect x="${cx - half}" y="${cy - half}" width="${S.MARK_SIZE}" height="${S.MARK_SIZE}" fill="#000"/>`);
  }

  out.push(`<text x="${S.GRID_LEFT}" y="230" font-size="64" fill="#000">Sheet ${sheet.id}: ${esc(sheet.title)}</text>`);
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
    const label = cellLabel(char, variant);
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

/* ------------------------------------------------------------------ *
 * Cover and paragraph pages
 * The paragraph pages show how a writer joins letters, spaces words and
 * writes symbols inside real sentences. They are not read box by box:
 * their photos go through extract.js / build-free.js like free writing.
 * ------------------------------------------------------------------ */

const PARAGRAPH_PAGES = [
  {
    title: "Writing page A: words, numbers, physics and maths",
    blocks: [
      { text: "The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs! How vexingly quick daft zebras jump? Sphinx of black quartz, judge my vow.", lines: 4 },
      { text: "My roll number is 0123456789 and the test is on 27/10/2026 at 8:45 am. Total = Rs 1,250.50 (50% off), \"Well done!\" said the teacher; marks: 18/20.", lines: 4 },
      { text: "Newton's second law: F = ma. If m = 2.5 kg and a = 4 m/s², then F = 10 N. KE = ½mv², v = u + at, s = ut + ½at², λ = h/p, E = mc².", lines: 4 },
      { text: "∫₀¹ x² dx = ⅓,  Σ k = n(n + 1)/2,  x = (−b ± √(b² − 4ac))/2a,  sin²θ + cos²θ = 1,  x ≥ 0,  y ≠ 3,  e ≈ 2.718,  lim (x→0) sin x/x = 1.", lines: 4 },
    ],
  },
  {
    title: "Writing page B: electricity, chemistry and your own words",
    blocks: [
      { text: "Maxwell: ∇ · E = ρ/ε₀,  ∇ · B = 0,  ∇ × E = −∂B/∂t,  ∇ × B = μ₀J + μ₀ε₀ ∂E/∂t.  Ohm's law: V = IR,  P = VI = I²R,  R = 4.7 kΩ.", lines: 4 },
      { text: "2H₂ + O₂ → 2H₂O,  CaCO₃ ⇌ CaO + CO₂↑,  pH = −log[H⁺],  Na⁺ + Cl⁻ → NaCl,  ΔG = ΔH − TΔS,  α, β, γ, δ, ω, φ, ψ, Ω, Φ.", lines: 4 },
      { text: "Now write 6 or 7 lines about anything you like (your day, your favourite subject), in your everyday handwriting:", lines: 8 },
    ],
  },
];

const LINE_GAP = 112; // px at 300 dpi: about 9.5 mm, a school notebook's ruling

function marks() {
  const half = S.MARK_SIZE / 2;
  return S.MARK_CENTERS.map(([cx, cy]) => `<rect x="${cx - half}" y="${cy - half}" width="${S.MARK_SIZE}" height="${S.MARK_SIZE}" fill="#000"/>`).join("");
}

/** Wraps text into lines of at most `max` characters, at spaces. */
function wrap(text, max) {
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && (line + " " + word).length > max) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

export function paragraphSvg(page) {
  const out = [marks()];
  out.push(`<text x="${S.GRID_LEFT}" y="230" font-size="64" fill="#000">${esc(page.title)}</text>`);
  out.push(`<text x="${S.GRID_LEFT}" y="300" font-size="32" fill="${LABEL}">${esc(`Copy each grey line onto the lines under it, in your normal handwriting. Same pen, same size as in your notebook.`)}</text>`);
  let y = 400;
  const right = S.PAGE_W - S.GRID_LEFT;
  for (const block of page.blocks) {
    for (const line of wrap(block.text, 112)) {
      y += 46;
      out.push(`<text x="${S.GRID_LEFT}" y="${y}" font-size="38" fill="${LABEL}">${esc(line)}</text>`);
    }
    y += 30;
    for (let k = 0; k < block.lines; k += 1) {
      y += LINE_GAP;
      out.push(`<line x1="${S.GRID_LEFT}" y1="${y}" x2="${right}" y2="${y}" stroke="${GUIDE}" stroke-width="3"/>`);
    }
    y += 70;
  }
  if (y > S.PAGE_H - 160) throw new Error(`"${page.title}" does not fit on one page`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S.PAGE_W} ${S.PAGE_H}" width="210mm" height="297mm" font-family="DejaVu Sans, Arial, sans-serif">${out.join("")}</svg>`;
}

/** First page: what to do, in plain words, for the people writing. */
export function coverSvg(total) {
  const steps = [
    "Thank you for lending us your handwriting! Your writing will become a handwriting style on iLoveAssignments.",
    "",
    "What you need: these pages printed on plain white A4 paper, and one dark pen (black or dark blue ballpoint).",
    "",
    `1. Sheets 1 to ${S.SHEETS.length} have boxes. Write the character shown in the grey label of each box, once, inside the box.`,
    "    Sit letters on the solid blue line. Capitals and tall letters (b, d, h, k, l) reach the top dashed line,",
    "    small letters (a, c, e, m, o) reach the middle dashed line. Tails (g, j, p, q, y) go below the solid line.",
    "    Small raised signs like ² go high and small; small lowered ones like ₂ go low and small.",
    "    \"version 2\" and \"version 3\" boxes: write the same letter again, the way you write it in other words.",
    "2. Writing pages A and B have sentences. Copy each grey sentence onto the lines under it,",
    "    in your everyday handwriting, joined up if that is how you write.",
    "3. Do not trace or decorate. Write naturally: we want YOUR handwriting, small mistakes included.",
    "4. If a box goes wrong, write the character again just beside the box and circle it.",
    "",
    "Sending the pages:",
    "    Photograph each page flat, from straight above, in daylight, with all four black corner squares in the photo.",
    "    On WhatsApp, send the photos as a Document (not as a normal photo), so they keep their sharpness.",
    "    Name each file with your name and the sheet name printed at the top of that page,",
    "    for example: ali-sheet1.jpg, ali-sheet2.jpg ... ali-writingA.jpg, ali-writingB.jpg",
  ];
  const out = [];
  out.push(`<text x="${S.GRID_LEFT}" y="300" font-size="80" fill="#000">Handwriting sheets</text>`);
  out.push(`<text x="${S.GRID_LEFT}" y="380" font-size="40" fill="${LABEL}">iLoveAssignments · ${total} pages including this one</text>`);
  steps.forEach((line, i) => out.push(`<text x="${S.GRID_LEFT}" y="${520 + i * 62}" font-size="38" fill="#222" xml:space="preserve">${esc(line)}</text>`));
  out.push(`<text x="${S.GRID_LEFT}" y="${560 + steps.length * 62 + 60}" font-size="40" fill="#000">Name: _______________________________     Date: _______________</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S.PAGE_W} ${S.PAGE_H}" width="210mm" height="297mm" font-family="DejaVu Sans, Arial, sans-serif">${out.join("")}</svg>`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = resolve(process.argv[2] ?? "out");
  mkdirSync(outDir, { recursive: true });

  const html = `<!doctype html><meta charset="utf-8"><title>Glyph sheets</title>
  <style>@page{size:A4;margin:0}body{margin:0}svg{display:block;page-break-after:always}</style>
  ${[
    coverSvg(1 + S.SHEETS.length + PARAGRAPH_PAGES.length),
    ...S.SHEETS.map((sheet) => sheetSvg(sheet)),
    ...PARAGRAPH_PAGES.map((page) => paragraphSvg(page)),
  ].join("\n")}`;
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
