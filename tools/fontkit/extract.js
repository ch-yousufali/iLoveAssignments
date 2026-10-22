// Cuts free handwriting (a photo of a notebook page) into numbered glyph
// candidates, so they can be labelled and turned into a font without a
// template sheet.
//
// Usage: node extract.js [--ink 0.35] <photo.jpg> <out_dir>
// Writes: <out_dir>/<stem>.blobs.json and <stem>.sheet-N.png (numbered crops)

import { mkdirSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import Jimp from "jimp";
import { components, maxFilter, toGray } from "./imaging.js";

const PAPER_RADIUS = 12; // px; must exceed stroke width so ink never counts as paper
// Pen ink is far darker than printed rules, so a strict ratio keeps letters
// and drops the rules without erasing anything. Override with --ink.
const INK_RATIO = 0.35;
const RULE_RATIO = 0.62; // looser mask, used only to locate the rules (baselines)
const RULE_MIN_RUN = 45; // a thin chain at least this long (px) is a ruled line
const RULE_MAX_THICK = 6;
const MIN_HEIGHT = 3; // 1-2 px tall slivers are leftover rule specks, not ink

/** Strict ink mask, plus a mask of the ruled lines (for baseline detection). */
export function inkMask({ g, width, height }, inkRatio = INK_RATIO) {
  const paper = maxFilter(g, width, height, PAPER_RADIUS);
  const ink = new Uint8Array(g.length);
  const loose = new Uint8Array(g.length);
  for (let i = 0; i < g.length; i += 1) {
    const p = Math.max(paper[i], 1);
    ink[i] = g[i] < inkRatio * p ? 1 : 0;
    loose[i] = g[i] < RULE_RATIO * p ? 1 : 0;
  }

  // Rules: vertically thin pixels chained with 8-connectivity follow a sloped
  // or curled rule; a letter's vertical stroke is thick and cuts the chain.
  const thin = new Uint8Array(g.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (loose[y * width + x] && verticalThickness(loose, width, height, x, y) <= RULE_MAX_THICK) thin[y * width + x] = 1;
    }
  }
  const chains = components(thin, width, height);
  const isRule = chains.comps.map((c) => c && c.maxX - c.minX + 1 >= RULE_MIN_RUN && (c.maxY - c.minY + 1) < (c.maxX - c.minX + 1) * 0.25);
  const rule = new Uint8Array(g.length);
  for (let i = 0; i < g.length; i += 1) if (isRule[chains.labels[i]]) rule[i] = 1;
  return { ink, rule, paper };
}

function verticalThickness(ink, width, height, x, y) {
  let t = 1;
  for (let k = y - 1; k >= 0 && ink[k * width + x] && t <= RULE_MAX_THICK; k -= 1) t += 1;
  for (let k = y + 1; k < height && ink[k * width + x] && t <= RULE_MAX_THICK; k += 1) t += 1;
  return t;
}

/**
 * Groups connected components into glyph candidates. Only a small part (the
 * dot of an i or j, a bar of = or :) is attached to the part directly above
 * or below it; two full-size letters are never merged, so letters on
 * neighbouring text lines stay separate.
 */
function groupBlobs(comps, lineGap) {
  const boxes = comps.slice(1).map((c, i) => ({ ids: [i + 1], ...c })).filter((c) => c.maxY - c.minY + 1 >= MIN_HEIGHT);
  const small = lineGap * 0.22;
  let merged = true;
  while (merged) {
    merged = false;
    for (let a = 0; a < boxes.length && !merged; a += 1) {
      for (let b = a + 1; b < boxes.length && !merged; b += 1) {
        const A = boxes[a], B = boxes[b];
        const overlap = Math.min(A.maxX, B.maxX) - Math.max(A.minX, B.minX) + 1;
        const narrow = Math.min(A.maxX - A.minX, B.maxX - B.minX) + 1;
        const vGap = Math.max(A.minY, B.minY) - Math.min(A.maxY, B.maxY);
        const minH = Math.min(A.maxY - A.minY, B.maxY - B.minY) + 1;
        if (overlap >= 0.5 * narrow && vGap < lineGap * 0.25 && minH <= small) {
          boxes[a] = {
            ids: [...A.ids, ...B.ids], area: A.area + B.area,
            minX: Math.min(A.minX, B.minX), maxX: Math.max(A.maxX, B.maxX),
            minY: Math.min(A.minY, B.minY), maxY: Math.max(A.maxY, B.maxY),
          };
          boxes.splice(b, 1);
          merged = true;
        }
      }
    }
  }
  return boxes;
}

/** Typical gap between ruled lines (px), from the rule mask's row histogram. */
function ruleSpacing(rule, width, height) {
  const rows = [];
  for (let y = 0; y < height; y += 1) {
    let n = 0;
    for (let x = 0; x < width; x += 1) n += rule[y * width + x];
    if (n > width * 0.15) rows.push(y);
  }
  const centers = [];
  for (const y of rows) if (!centers.length || y - centers.at(-1) > 6) centers.push(y);
  const all = centers.slice(1).map((y, i) => y - centers[i]).filter((d) => d > 15).sort((a, b) => a - b);
  const gap = all.length ? all[Math.floor(all.length / 2)] : 40;
  if (gap < 100) return gap;
  // Few rules detected: the median spans several lines (or the page). Retry
  // with plausible gaps only. Pages that already worked never reach this, so
  // their blob ids (which depend on the gap) and existing labels stay valid.
  const sane = all.filter((d) => d < 100);
  return sane.length ? sane[Math.floor(sane.length / 2)] : 40;
}

/**
 * Deterministic: the same photo and ink ratio always yield the same blob ids,
 * so labels written against the contact sheets stay valid for build-free.js.
 */
export async function extractBlobs(path, inkRatio = INK_RATIO) {
  const photo = await Jimp.read(path);
  const gray = toGray(photo.bitmap);
  const { width, height } = gray;
  const { ink, rule, paper } = inkMask(gray, inkRatio);
  const { labels, comps } = components(ink, width, height);
  const lineGap = ruleSpacing(rule, width, height);

  // Reading order: top-to-bottom by text line, then left-to-right.
  const blobs = groupBlobs(comps, lineGap)
    .filter((b) => b.maxY - b.minY < lineGap * 2.2 && b.maxX - b.minX < width * 0.3) // drop page edges, long rules
    .sort((a, b) => Math.round(a.minY / lineGap) - Math.round(b.minY / lineGap) || a.minX - b.minX)
    .map((b, i) => ({ id: i + 1, ids: b.ids, minX: b.minX, minY: b.minY, maxX: b.maxX, maxY: b.maxY }));

  return { gray, paper, width, height, labels, lineGap, blobs, inkRatio };
}

/** 0/1 mask of just this blob's own pixels, cropped to its bounding box. */
export function blobMask(labels, width, blob) {
  const w = blob.maxX - blob.minX + 1, h = blob.maxY - blob.minY + 1;
  const own = new Set(blob.ids);
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) mask[y * w + x] = own.has(labels[(blob.minY + y) * width + blob.minX + x]) ? 1 : 0;
  }
  return { mask, w, h };
}

async function contactSheets({ labels, width, blobs }, outDir, stem) {
  const COLS = 12, CELL = 110, SCALE = 3, PER = 120;
  const font = await Jimp.loadFont(Jimp.FONT_SANS_16_BLACK);
  const files = [];
  for (let s = 0; s * PER < blobs.length; s += 1) {
    const chunk = blobs.slice(s * PER, (s + 1) * PER);
    const sheet = new Jimp(COLS * CELL, Math.ceil(chunk.length / COLS) * CELL, 0xffffffff);
    for (const [k, b] of chunk.entries()) {
      const { mask, w, h } = blobMask(labels, width, b);
      const crop = new Jimp(w, h, 0xffffffff);
      for (let i = 0; i < mask.length; i += 1) if (mask[i]) crop.bitmap.data.writeUInt32BE(0x000000ff, i * 4);
      crop.scale(Math.min(SCALE, (CELL - 24) / w, (CELL - 24) / h), Jimp.RESIZE_NEAREST_NEIGHBOR);
      const cx = (k % COLS) * CELL, cy = Math.floor(k / COLS) * CELL;
      sheet.composite(crop, cx + 4, cy + 20);
      sheet.print(font, cx + 4, cy + 2, String(b.id));
      sheet.scan(cx, cy, CELL, 1, function (x, y, i) { this.bitmap.data.writeUInt32BE(0xccccccff, i); });
      sheet.scan(cx, cy, 1, CELL, function (x, y, i) { this.bitmap.data.writeUInt32BE(0xccccccff, i); });
    }
    const file = join(outDir, `${stem}.sheet-${s + 1}.png`);
    await sheet.writeAsync(file);
    files.push(file);
  }
  return files;
}

/** File-name-safe stem shared by the contact sheets and the labels file. */
export const stemOf = (path) => basename(path, extname(path)).replace(/[^A-Za-z0-9]+/g, "_");

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { ink: { type: "string" } } });
  const [input, out] = positionals;
  if (!input || !out) {
    console.error("usage: node extract.js [--ink 0.35] <photo.jpg> <out_dir>");
    process.exit(1);
  }
  const outDir = resolve(out);
  mkdirSync(outDir, { recursive: true });
  const stem = stemOf(input);

  const result = await extractBlobs(input, values.ink ? Number(values.ink) : INK_RATIO);
  const sheets = await contactSheets(result, outDir, stem);
  writeFileSync(join(outDir, `${stem}.blobs.json`), JSON.stringify({ source: resolve(input), lineGap: result.lineGap, blobs: result.blobs }));
  console.log(`${stem}: ${result.blobs.length} blobs, rule gap ${result.lineGap}px, ${sheets.length} contact sheet(s)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
