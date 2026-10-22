// Builds an OTF + WOFF2 font from filled, scanned (or photographed) glyph sheets.
//
// Usage:
//   node build-font.js --name "Team Hand" --out out sheet1.jpg sheet2.jpg [--debug]
//
// The sheet number is read from each file name ("...1..." / "...2..."), or the
// files are taken in sheet order. Pipeline: find the 4 corner marks -> undo
// perspective -> flatten lighting -> threshold ink -> cut each cell -> trace
// with potrace -> place the outline on the font baseline -> write the font.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import Jimp from "jimp";
import opentype from "opentype.js";
import wawoff2 from "wawoff2";
import { components, maxFilter, otsu, toGray } from "./imaging.js";
import * as S from "./sheets.js";

export const UPM = 1000;
const CAP_HEIGHT = 700; // font units the sheet's baseline -> cap-line gap maps to
const SIDE_BEARING = 45; // font units of air on each side of a glyph
const SPACE_WIDTH = 300;
const MIN_SPECK = 20; // ink blobs smaller than this many px are dust
const INK_RATIO = 0.6; // pixel darker than 60% of local paper brightness = ink

// Alternate versions of a letter live in the Private Use Area so the app can
// pick one per character: variant v of char c -> PUA_BASE + (v-2)*0x100 + code.
export const PUA_BASE = 0xe000;
const altCodepoint = (char, variant) => PUA_BASE + (variant - 2) * 0x100 + char.codePointAt(0);

// Sheet px -> font units. The printed gap between baseline and cap line is
// (GUIDE_BASE - GUIDE_ASC) * WRITE_H px and becomes CAP_HEIGHT units.
const SCALE = CAP_HEIGHT / ((S.GUIDE_BASE - S.GUIDE_ASC) * S.WRITE_H);
const BASELINE_PX = Math.round(S.GUIDE_BASE * S.WRITE_H); // from writing-area top
const ASCENT = Math.round(BASELINE_PX * SCALE);
const DESCENT = Math.round((S.WRITE_H - BASELINE_PX) * SCALE);

/* --------------------------------------------------------------- page setup */

/** Centres of the four corner squares in the photo, ordered TL, TR, BR, BL. */
function findMarks({ g, width, height }) {
  const t = otsu(g);
  const mask = new Uint8Array(g.length);
  for (let i = 0; i < g.length; i += 1) mask[i] = g[i] < t ? 1 : 0;
  const { comps } = components(mask, width, height);

  // A mark is ~MARK_SIZE/PAGE_W of the page width; the range is generous
  // because a photo can be taken from any distance.
  const expected = (S.MARK_SIZE / S.PAGE_W * width) ** 2;
  const marks = comps.slice(1).filter((c) => {
    if (c.area < expected * 0.15 || c.area > expected * 4) return false;
    const bw = c.maxX - c.minX + 1, bh = c.maxY - c.minY + 1;
    return bw / bh > 0.7 && bw / bh < 1.4 && c.area / (bw * bh) > 0.8; // solid square
  }).map((c) => [c.sx / c.area, c.sy / c.area]);

  if (marks.length < 4) {
    throw new Error(`found ${marks.length} corner marks, need 4 - keep all four black squares in frame`);
  }
  const corners = [[0, 0], [width, 0], [width, height], [0, height]];
  return corners.map(([cx, cy]) =>
    marks.reduce((best, m) => (Math.hypot(m[0] - cx, m[1] - cy) < Math.hypot(best[0] - cx, best[1] - cy) ? m : best)),
  );
}

/** Homography mapping canonical sheet points -> photo points (solves 8x8). */
function homography(from, to) {
  const A = [], b = [];
  for (let i = 0; i < 4; i += 1) {
    const [u, v] = from[i], [x, y] = to[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y);
  }
  // Gaussian elimination with partial pivoting.
  for (let c = 0; c < 8; c += 1) {
    let p = c;
    for (let r = c + 1; r < 8; r += 1) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = c + 1; r < 8; r += 1) {
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 8; k += 1) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  const h = new Array(8);
  for (let r = 7; r >= 0; r -= 1) {
    let s = b[r];
    for (let k = r + 1; k < 8; k += 1) s -= A[r][k] * h[k];
    h[r] = s / A[r][r];
  }
  return h;
}

/** Resamples the photo onto the canonical PAGE_W x PAGE_H sheet (bilinear). */
function warp(img, h) {
  const { g, width, height } = img;
  const out = new Float32Array(S.PAGE_W * S.PAGE_H).fill(255);
  for (let v = 0; v < S.PAGE_H; v += 1) {
    for (let u = 0; u < S.PAGE_W; u += 1) {
      const w = h[6] * u + h[7] * v + 1;
      const x = (h[0] * u + h[1] * v + h[2]) / w;
      const y = (h[3] * u + h[4] * v + h[5]) / w;
      const x0 = Math.floor(x), y0 = Math.floor(y);
      if (x0 < 0 || y0 < 0 || x0 >= width - 1 || y0 >= height - 1) continue;
      const fx = x - x0, fy = y - y0, i = y0 * width + x0;
      out[v * S.PAGE_W + u] =
        g[i] * (1 - fx) * (1 - fy) + g[i + 1] * fx * (1 - fy) +
        g[i + width] * (1 - fx) * fy + g[i + width + 1] * fx * fy;
    }
  }
  return out;
}

/** Ink mask (0/1) of the sheet in canonical coordinates. */
async function readSheet(path) {
  const img = toGray((await Jimp.read(path)).bitmap);
  const h = homography(S.MARK_CENTERS, findMarks(img));
  const page = warp(img, h);

  // Dividing by local paper brightness flattens shadows, so a shaded corner
  // of a phone photo thresholds the same as the bright centre.
  const paper = maxFilter(page, S.PAGE_W, S.PAGE_H, 15);
  const ink = new Uint8Array(page.length);
  for (let i = 0; i < page.length; i += 1) ink[i] = page[i] < INK_RATIO * Math.max(paper[i], 1) ? 1 : 0;
  return ink;
}

function cropCell(ink, index) {
  const { x, y, w, h } = S.cellRect(index);
  const p = S.CELL_PAD;
  const cw = w - 2 * p, ch = h - 2 * p;
  const cell = new Uint8Array(cw * ch);
  for (let r = 0; r < ch; r += 1) {
    for (let c = 0; c < cw; c += 1) cell[r * cw + c] = ink[(y + p + r) * S.PAGE_W + (x + p + c)];
  }
  const { labels, comps } = components(cell, cw, ch);
  for (let i = 0; i < cell.length; i += 1) if (labels[i] && comps[labels[i]].area < MIN_SPECK) cell[i] = 0;
  return { cell, width: cw, height: ch, topOffset: p }; // topOffset: cell row 0 is p px below the writing-area top
}

/* ------------------------------------------------------------------ tracing */

/** Traces a 0/1 bitmap with potrace; returns its SVG path data strings. */
export function trace(bits, width, height) {
  const dir = mkdtempSync(join(tmpdir(), "fontkit-"));
  try {
    const rowBytes = Math.ceil(width / 8);
    const pbm = Buffer.alloc(rowBytes * height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) if (bits[y * width + x]) pbm[y * rowBytes + (x >> 3)] |= 0x80 >> (x & 7);
    }
    writeFileSync(join(dir, "g.pbm"), Buffer.concat([Buffer.from(`P4\n${width} ${height}\n`), pbm]));
    execFileSync("potrace", ["-s", "--flat", "-t", "4", "-a", "1.0", "-O", "0.3", "-o", join(dir, "g.svg"), join(dir, "g.pbm")]);
    const svg = readFileSync(join(dir, "g.svg"), "utf8");
    return [...svg.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Parses potrace's path data (M/m, L/l, C/c, Z/z) into absolute commands. */
export function* parsePath(d) {
  const tokens = d.match(/[MmLlCcZz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g);
  let i = 0, cmd = "", cx = 0, cy = 0, sx = 0, sy = 0;
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? cx : 0, oy = rel ? cy : 0;
    switch (cmd.toUpperCase()) {
      case "M":
        cx = ox + num(); cy = oy + num(); sx = cx; sy = cy;
        yield ["M", cx, cy];
        cmd = rel ? "l" : "L"; // further pairs after a moveto are linetos
        break;
      case "L":
        cx = ox + num(); cy = oy + num();
        yield ["L", cx, cy];
        break;
      case "C": {
        const x1 = ox + num(), y1 = oy + num(), x2 = ox + num(), y2 = oy + num();
        cx = ox + num(); cy = oy + num();
        yield ["C", x1, y1, x2, y2, cx, cy];
        break;
      }
      case "Z":
        cx = sx; cy = sy;
        yield ["Z"];
        break;
      default:
        throw new Error(`unexpected path command ${cmd}`);
    }
  }
}

/** Glyph outline + advance for one cell, or null if the cell is empty. */
function glyphPath({ cell, width, height, topOffset }) {
  let left = width, right = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (cell[y * width + x]) { if (x < left) left = x; if (x > right) right = x; }
    }
  }
  if (right < 0) return null;

  const w = right - left + 1;
  const bits = new Uint8Array(w * height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < w; x += 1) bits[y * w + x] = cell[y * width + left + x];

  // potrace coords are 10x the pixel grid, y up from the bitmap bottom. Font:
  //   xFont = xPx * SCALE + SIDE_BEARING
  //   yFont = (yUpPx - (height - baselineInCell)) * SCALE   -> baseline at y = 0
  const baselineInCell = BASELINE_PX - topOffset;
  const fx = (x) => (x / 10) * SCALE + SIDE_BEARING;
  const fy = (y) => (y / 10 - (height - baselineInCell)) * SCALE;

  const path = new opentype.Path();
  for (const d of trace(bits, w, height)) {
    for (const c of parsePath(d)) {
      if (c[0] === "M") path.moveTo(fx(c[1]), fy(c[2]));
      else if (c[0] === "L") path.lineTo(fx(c[1]), fy(c[2]));
      else if (c[0] === "C") path.curveTo(fx(c[1]), fy(c[2]), fx(c[3]), fy(c[4]), fx(c[5]), fy(c[6]));
      else path.close();
    }
  }
  return { path, advance: Math.round(w * SCALE + 2 * SIDE_BEARING) };
}

/* --------------------------------------------------------------------- font */

function sheetIdFor(file, position) {
  const m = basename(file).match(/(\d+)(?!.*\d)/);
  const id = m ? Number(m[1]) : NaN;
  return S.SHEETS.some((s) => s.id === id) ? id : S.SHEETS[position]?.id;
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { name: { type: "string" }, out: { type: "string", default: "out" }, debug: { type: "boolean", default: false } },
  });
  if (!values.name || positionals.length === 0) {
    console.error('usage: node build-font.js --name "Team Hand" [--out dir] [--debug] sheet1.jpg [sheet2.jpg]');
    process.exit(1);
  }
  const outDir = resolve(values.out);
  mkdirSync(outDir, { recursive: true });

  const glyphs = [
    new opentype.Glyph({ name: ".notdef", advanceWidth: 500, path: new opentype.Path() }),
    new opentype.Glyph({ name: "space", unicodes: [0x20, 0xa0], advanceWidth: SPACE_WIDTH, path: new opentype.Path() }),
  ];
  const variants = {}; // char -> [PUA chars], consumed by the web app
  const missing = [];

  for (const [position, file] of positionals.entries()) {
    const sheet = S.SHEETS.find((s) => s.id === sheetIdFor(file, position));
    if (!sheet) throw new Error(`cannot tell which sheet ${file} is`);
    console.log(`reading ${basename(file)} as sheet ${sheet.id}`);
    const ink = await readSheet(file);

    if (values.debug) {
      const dbg = new Jimp(S.PAGE_W, S.PAGE_H, 0xffffffff);
      for (let i = 0; i < ink.length; i += 1) if (ink[i]) dbg.bitmap.data.writeUInt32BE(0x000000ff, i * 4);
      await dbg.writeAsync(join(outDir, `debug-sheet${sheet.id}.png`));
    }

    sheet.cells.forEach(({ char, variant }, i) => {
      const built = glyphPath(cropCell(ink, i));
      const label = variant > 1 ? `${char}#${variant}` : char;
      if (!built) { missing.push(label); return; }
      const code = variant > 1 ? altCodepoint(char, variant) : char.codePointAt(0);
      glyphs.push(new opentype.Glyph({
        name: variant > 1 ? `uni${char.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}.alt${variant}` : `uni${code.toString(16).toUpperCase().padStart(4, "0")}`,
        unicode: code,
        advanceWidth: built.advance,
        path: built.path,
      }));
      if (variant > 1) (variants[char] ??= []).push(String.fromCodePoint(code));
    });
  }

  const slug = await saveFont({ family: values.name, glyphs, variants, ascent: ASCENT, descent: DESCENT, outDir });
  console.log(`wrote ${slug}.otf, ${slug}.woff2, ${slug}.json to ${outDir} (${glyphs.length - 2} glyphs)`);
  if (missing.length) console.log(`empty cells: ${missing.join(" ")}`);
}

/** Writes <slug>.otf, <slug>.woff2 and <slug>.json (alternates map); returns the slug. */
export async function saveFont({ family, glyphs, variants, ascent, descent, outDir }) {
  const font = new opentype.Font({ familyName: family, styleName: "Regular", unitsPerEm: UPM, ascender: ascent, descender: -descent, glyphs });
  const slug = family.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const otf = Buffer.from(font.toArrayBuffer());
  writeFileSync(join(outDir, `${slug}.otf`), otf);
  writeFileSync(join(outDir, `${slug}.woff2`), Buffer.from(await wawoff2.compress(otf)));
  writeFileSync(join(outDir, `${slug}.json`), JSON.stringify({ family, file: `${slug}.woff2`, variants }, null, 2));
  return slug;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
