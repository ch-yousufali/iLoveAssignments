// Builds a font from labelled free handwriting (photos of ordinary notebook
// pages) instead of a template sheet.
//
// Usage: node build-free.js labels/font001.json [--out out]
//
// labels/<font>.json maps each photo to { blobId: char } (or { ink, labels }),
// where blob ids are the numbers on the contact sheets extract.js writes.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import opentype from "opentype.js";
import { PUA_BASE, parsePath, saveFont, trace } from "./build-font.js";
import { extractBlobs } from "./extract.js";

const XH_UNITS = 430; // the writer's x-height becomes this many font units
const SIDE_BEARING = 30;
const SPACE_WIDTH = 280;
const UPSCALE = 8; // trace at 8x so low-res photo strokes come out smooth
// Tracing keeps pixels a little lighter than extraction did (full stroke
// width), relative to each page's own ink threshold so light pens trace whole.
const TRACE_SLACK = 0.07;
const MAX_VARIANTS = 3;

// Letters whose bottom sits on the baseline: these define each line's baseline.
const DESCENDERS = new Set([..."gjpqy,;"]);
const XHEIGHT = new Set([..."acemnorsuvwxz"]);
const SITS_ON_BASELINE = (c) => /[A-Za-z0-9]/.test(c) && !DESCENDERS.has(c);

/* ------------------------------------------------------- line geometry */

/**
 * Baseline (px, at the blob's centre x) and local x-height for one blob,
 * fitted from labelled neighbours on the same text line. A least-squares
 * line through their bottoms follows sloped or curved writing; outliers
 * (a letter that dipped) are dropped and the line refitted.
 */
function lineGeometry(blob, labelled, lineGap, pageXh, allBlobs) {
  const cx = (blob.minX + blob.maxX) / 2;
  // A neighbour's bottom must fall in the lower part of this blob's box: the
  // baseline crosses a letter at or below ~1/3 of its height (bottom for "l",
  // mid-height for "g"). Accepting anything below the top would let a tall
  // letter pick up the line above, whose bottoms sit near its ascender.
  const floor = blob.minY + (blob.maxY - blob.minY) * 0.35;
  const sameLine = (n) =>
    Math.abs((n.minX + n.maxX) / 2 - cx) < 220 && n.maxY >= floor && n.maxY <= blob.maxY + lineGap * 0.3;
  let pts = labelled
    .filter((n) => SITS_ON_BASELINE(n.char) && sameLine(n))
    .map((n) => ({ x: (n.minX + n.maxX) / 2, y: n.maxY, n }));
  if (pts.length === 0) {
    // No labelled letters nearby (e.g. a line of symbols): fall back to every
    // letter-sized shape on the line. Most sit on the baseline, so the median
    // of their bottoms is a good estimate even with a descender or two mixed in.
    const ys = allBlobs
      .filter((n) => n.id !== blob.id && n.maxY - n.minY >= lineGap * 0.3 && sameLine(n))
      .map((n) => n.maxY);
    if (ys.length === 0) return null;
    return { baseline: median(ys), xh: pageXh };
  }

  const fit = (p) => {
    if (p.length < 4 || Math.max(...p.map((q) => q.x)) - Math.min(...p.map((q) => q.x)) < 80) {
      const ys = p.map((q) => q.y).sort((a, b) => a - b);
      const m = ys[Math.floor(ys.length / 2)];
      return () => m;
    }
    const mx = p.reduce((s, q) => s + q.x, 0) / p.length;
    const my = p.reduce((s, q) => s + q.y, 0) / p.length;
    const slope = p.reduce((s, q) => s + (q.x - mx) * (q.y - my), 0) / p.reduce((s, q) => s + (q.x - mx) ** 2, 0);
    return (x) => my + slope * (x - mx);
  };
  let f = fit(pts);
  const kept = pts.filter((q) => Math.abs(q.y - f(q.x)) < lineGap * 0.15);
  if (kept.length >= 2) { pts = kept; f = fit(pts); }

  const xhs = pts.filter((q) => XHEIGHT.has(q.n.char)).map((q) => q.n.maxY - q.n.minY + 1).sort((a, b) => a - b);
  const xh = xhs.length ? xhs[Math.floor(xhs.length / 2)] : pageXh;
  return { baseline: f(cx), xh };
}

/* -------------------------------------------------------------- tracing */

/**
 * Traces one blob into font-unit contours. Only the blob's own pixels (grown
 * by 2 px) are kept, so a neighbouring letter never leaks in; the darkness
 * there is upsampled bilinearly and thresholded, which gives smooth edges.
 */
function traceBlob(src, blob, geo) {
  const { gray, paper, labels, width, height, inkRatio } = src;
  const traceDarkness = 1 - inkRatio - TRACE_SLACK;
  const pad = 3;
  const x0 = Math.max(0, blob.minX - pad), y0 = Math.max(0, blob.minY - pad);
  const x1 = Math.min(width - 1, blob.maxX + pad), y1 = Math.min(height - 1, blob.maxY + pad);
  const w = x1 - x0 + 1, h = y1 - y0 + 1;

  const own = new Set(blob.ids);
  const near = new Uint8Array(w * h); // own pixels dilated by 2 px
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!own.has(labels[(y0 + y) * width + x0 + x])) continue;
      if (blob.clipX && (x0 + x < blob.clipX[0] || x0 + x > blob.clipX[1])) continue;
      for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
        const yy = y + dy, xx = x + dx;
        if (yy >= 0 && yy < h && xx >= 0 && xx < w) near[yy * w + xx] = 1;
      }
    }
  }
  const dark = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y0 + y) * width + x0 + x;
      if (near[y * w + x]) dark[y * w + x] = Math.max(0, 1 - gray.g[i] / Math.max(paper[i], 1));
    }
  }

  const W = w * UPSCALE, H = h * UPSCALE;
  const bits = new Uint8Array(W * H);
  let left = W, right = -1;
  for (let Y = 0; Y < H; Y += 1) {
    const fy = Math.min(h - 1, Math.max(0, (Y + 0.5) / UPSCALE - 0.5));
    const ya = Math.floor(fy), yb = Math.min(h - 1, ya + 1), ty = fy - ya;
    for (let X = 0; X < W; X += 1) {
      const fx = Math.min(w - 1, Math.max(0, (X + 0.5) / UPSCALE - 0.5));
      const xa = Math.floor(fx), xb = Math.min(w - 1, xa + 1), tx = fx - xa;
      const v = (dark[ya * w + xa] * (1 - tx) + dark[ya * w + xb] * tx) * (1 - ty) +
        (dark[yb * w + xa] * (1 - tx) + dark[yb * w + xb] * tx) * ty;
      if (v > traceDarkness) { bits[Y * W + X] = 1; if (X < left) left = X; if (X > right) right = X; }
    }
  }
  if (right < 0) return null;

  // potrace coords: 10x the upscaled grid, y up from the bitmap bottom.
  //   photo x = x0 + X/10/UPSCALE        photo y = y0 + (H - Y/10)/UPSCALE
  // Font units: scale so the local x-height becomes XH_UNITS, baseline at 0.
  const s = XH_UNITS / geo.xh;
  const leftPx = x0 + left / UPSCALE;
  const fx = (X) => (x0 + X / 10 / UPSCALE - leftPx) * s + SIDE_BEARING;
  const fy = (Y) => (geo.baseline - (y0 + (H - Y / 10) / UPSCALE)) * s;

  const cmds = [];
  for (const d of trace(bits, W, H)) {
    for (const c of parsePath(d)) {
      if (c[0] === "M" || c[0] === "L") cmds.push([c[0], fx(c[1]), fy(c[2])]);
      else if (c[0] === "C") cmds.push(["C", fx(c[1]), fy(c[2]), fx(c[3]), fy(c[4]), fx(c[5]), fy(c[6])]);
      else cmds.push(["Z"]);
    }
  }
  const inkWidth = ((right - left + 1) / UPSCALE) * s;
  const bottom = Math.min(...cmds.filter((c) => c.length > 1).map((c) => Math.min(...c.filter((_, i) => i > 0 && i % 2 === 0))));
  return { cmds, advance: Math.round(inkWidth + 2 * SIDE_BEARING), height: (blob.maxY - blob.minY + 1) * s, width: inkWidth, bottom };
}

/* ------------------------------------------------------ derived glyphs */

// Characters the samples may lack, made from a similar glyph. Shapes like
// c/C or o/O differ mainly in size, so a scaled copy matches the writer's
// hand far better than a glyph from another font. [source, scaleX, scaleY]
const DERIVED = {
  C: ["c", 1.35, 1.6], O: ["o", 1.3, 1.6], S: ["s", 1.3, 1.6], U: ["u", 1.3, 1.6], V: ["v", 1.3, 1.6],
  W: ["w", 1.3, 1.6], X: ["x", 1.3, 1.6], Z: ["z", 1.3, 1.6], K: ["k", 1.1, 1.0], I: ["l", 1, 1],
  "0": ["o", 1.05, 1.6], "1": ["l", 1, 0.95], l: ["I", 1, 1], o: ["O", 0.77, 0.62], "-": null,
};

function scaled(g, sx, sy) {
  const map = (c) => c.map((v, i) => (i === 0 ? v : i % 2 === 1 ? (v - SIDE_BEARING) * sx + SIDE_BEARING : v * sy));
  return { ...g, cmds: g.cmds.map(map), advance: Math.round((g.advance - 2 * SIDE_BEARING) * sx + 2 * SIDE_BEARING) };
}

/* ----------------------------------------------------- composed glyphs */

// Punctuation that rarely appears in free writing, built from the writer's
// own marks (a dot, a comma, a backslash) or, for plain bars, from a pen
// stroke matching the font's stroke weight.
const STROKE = 46; // font units, roughly the traced pen width

const shift = (g, dx, dy) => ({
  ...g,
  cmds: g.cmds.map((c) => c.map((v, i) => (i === 0 ? v : i % 2 === 1 ? v + dx : v + dy))),
});

/** Places glyphs side by side (each keeps its own side bearings). */
function join(...parts) {
  let x = 0;
  const cmds = [];
  for (const g of parts) {
    cmds.push(...shift(g, x, 0).cmds);
    x += g.advance;
  }
  return { cmds, advance: Math.round(x), height: Math.max(...parts.map((g) => g.height)), width: x };
}

/** Overlays glyphs at given vertical offsets, centred on the widest. */
function stack(...parts) {
  const adv = Math.max(...parts.map(([g]) => g.advance));
  const cmds = parts.flatMap(([g, dy]) => shift(g, (adv - g.advance) / 2, dy).cmds);
  return { cmds, advance: adv, height: 0, width: adv };
}

function mirror(g) {
  return { ...g, cmds: g.cmds.map((c) => c.map((v, i) => (i % 2 === 1 ? g.advance - v : v))) };
}

/** A pen bar from x0 to x1 at height y, rising slightly like a quick stroke. */
function bar(length, y) {
  const x0 = SIDE_BEARING, x1 = SIDE_BEARING + length, rise = length * 0.04, h = STROKE / 2;
  const cmds = [
    ["M", x0, y - h], ["L", x1, y + rise - h],
    ["C", x1 + h, y + rise - h, x1 + h, y + rise + h, x1, y + rise + h],
    ["L", x0, y + h],
    ["C", x0 - h, y + h, x0 - h, y - h, x0, y - h], ["Z"],
  ];
  return { cmds, advance: Math.round(length + 2 * SIDE_BEARING), height: STROKE, width: length };
}

// The writer's period is a small circle; at full size two of them stacked
// read as an 8, so marks built from it use a smaller dot.
const dot = (c) => scaled(c["."], 0.7, 0.7);

const COMPOSED = {
  x: (c) => c["\\"] && stack([scaled(c["\\"], 0.75, XH_UNITS / c["\\"].height), 0], [scaled(mirror(c["\\"]), 0.75, XH_UNITS / c["\\"].height), 0]),
  X: (c) => c["\\"] && stack([scaled(c["\\"], 0.95, 1), 0], [scaled(mirror(c["\\"]), 0.95, 1), 0]),
  q: (c) => c["p"] && mirror(c["p"]),
  "/": (c) => c["\\"] && mirror(c["\\"]),
  ":": (c) => c["."] && stack([dot(c), 0], [dot(c), XH_UNITS * 0.6]),
  ";": (c) => c["."] && c[","] && stack([c[","], 0], [dot(c), XH_UNITS * 0.6]),
  "'": (c) => c[","] && shift(c[","], 0, XH_UNITS * 1.45),
  '"': (c) => c[","] && join(shift(c[","], 0, XH_UNITS * 1.45), shift(c[","], -SIDE_BEARING, XH_UNITS * 1.45)),
  "!": (c) => c["l"] && c["."] && stack([scaled(c["l"], 1, 0.7), XH_UNITS * 0.45], [dot(c), 0]),
  "-": () => bar(XH_UNITS * 0.55, XH_UNITS * 0.5),
  "=": () => stack([bar(XH_UNITS * 0.7, XH_UNITS * 0.3), 0], [bar(XH_UNITS * 0.7, XH_UNITS * 0.3), XH_UNITS * 0.35]),
  _: () => bar(XH_UNITS * 1.1, -XH_UNITS * 0.15),
};

/* ----------------------------------------------------------------- main */

function toPath(cmds) {
  const p = new opentype.Path();
  for (const c of cmds) {
    if (c[0] === "M") p.moveTo(c[1], c[2]);
    else if (c[0] === "L") p.lineTo(c[1], c[2]);
    else if (c[0] === "C") p.curveTo(c[1], c[2], c[3], c[4], c[5], c[6]);
    else p.close();
  }
  return p;
}

const photoKey = (photo) => photo.split("/").pop().replace(/^WhatsApp Image \d{4}-\d\d-\d\d at /, "").replace(/\.jpe?g$/, "");

/** HTML page showing every traced sample per character (chosen ones boxed). */
function reviewSheet(samples, chosen) {
  const cell = (g, picked) => {
    const d = g.cmds.map((c) => c[0] === "Z" ? "Z" : `${c[0]}${c.slice(1).map((v, i) => (i % 2 ? -v : v).toFixed(0)).join(" ")}`).join("");
    return `<figure${picked ? ' class="pick"' : ""}><svg viewBox="0 -800 ${Math.max(g.advance, 200)} 1150"><line x1="0" x2="2000" y1="0" y2="0"/><path d="${d}"/></svg><figcaption>${g.ref}</figcaption></figure>`;
  };
  const rows = Object.keys(samples).sort().map((c) =>
    `<section><h2>${c.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</h2>${samples[c].map((g) => cell(g, chosen[c]?.includes(g))).join("")}</section>`);
  return `<!doctype html><meta charset="utf-8"><style>body{font:12px sans-serif;margin:8px;width:1500px}
section{display:flex;flex-wrap:wrap;align-items:flex-end;border-top:1px solid #ccc}h2{width:30px;margin:4px}
figure{margin:2px;text-align:center}svg{height:70px;display:block}path{fill:#1e3a8a}line{stroke:#e88;stroke-width:6}
.pick svg{outline:2px solid #2a2}</style>${rows.join("")}`;
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: "string", default: "out" }, ink: { type: "string" } } });
  const labelsPath = resolve(positionals[0] ?? "");
  const spec = JSON.parse(readFileSync(labelsPath, "utf8"));
  const outDir = resolve(values.out);
  mkdirSync(outDir, { recursive: true });

  // Pass 1: extract every photo and measure its x-height where lowercase
  // letters are labelled.
  const pages = [];
  for (const [photo, entry] of Object.entries(spec.sources)) {
    // An entry is either { blobId: char } or { ink, labels } for a photo that
    // needed its own ink threshold in extract.js (light pen, thin strokes).
    const labels = entry.labels ?? entry;
    const ink = entry.ink ?? (values.ink ? Number(values.ink) : undefined);
    const src = await extractBlobs(resolve(dirname(labelsPath), "..", photo), ink);
    const byId = new Map(src.blobs.map((b) => [b.id, b]));
    const labelled = Object.entries(labels).map(([id, value]) => {
      // "T@0:0.4" = only the left 40% of the blob: cuts one letter out of a
      // joined pair like "Th". Columns outside the range are ignored.
      const [char, range] = value.split(/@(?=[\d.]+:[\d.]+$)/);
      const blob = byId.get(Number(id));
      if (!range) return { ...blob, char };
      const [a, b] = range.split(":").map(Number);
      const w = blob.maxX - blob.minX + 1;
      return { ...blob, char, clipX: [blob.minX + Math.floor(a * w), blob.minX + Math.ceil(b * w) - 1] };
    });
    const pageXh = median(labelled.filter((n) => XHEIGHT.has(n.char)).map((n) => n.maxY - n.minY + 1));
    pages.push({ photo, src, labelled, pageXh });
  }

  // Pass 2: trace every labelled glyph. Pages with lowercase letters go first:
  // their x-height fixes the scale directly.
  const samples = {}; // char -> traced glyphs
  const traceAll = ({ photo, src, labelled }, xh, note = "") => {
    let skipped = 0;
    for (const blob of labelled) {
      const geo = lineGeometry(blob, labelled, src.lineGap, xh, src.blobs);
      const g = geo && traceBlob(src, blob, { ...geo, xh: geo.xh ?? xh });
      if (!g) { skipped += 1; continue; }
      (samples[blob.char] ??= []).push({ ...g, ref: `${photoKey(photo)}#${blob.id}` });
    }
    console.log(`${photo.split("/").pop()}: ${labelled.length - skipped} glyph samples${skipped ? `, ${skipped} skipped (no baseline)` : ""}${note}`);
  };
  for (const page of pages.filter((p) => p.pageXh)) traceAll(page, page.pageXh);

  // A page with no lowercase (maths, symbols) is scaled so its tall characters
  // (digits, capitals) match the median tall-character height already traced,
  // so digits from a small-writing page come out the same size as the rest.
  const TALL = /^[A-Z0-9bdfhklt]$/;
  const tallUnits = median(Object.entries(samples).filter(([c]) => TALL.test(c)).flatMap(([, list]) => list.map((g) => g.height)));
  for (const page of pages.filter((p) => !p.pageXh)) {
    const tallPx = median(page.labelled.filter((n) => TALL.test(n.char)).map((n) => n.maxY - n.minY + 1));
    const xh = tallPx && tallUnits ? (tallPx * XH_UNITS) / tallUnits : 0.43 * page.src.lineGap;
    traceAll(page, xh, ` (scaled from tall characters, x-height ${xh.toFixed(1)}px)`);
  }

  // A letter that sits on the baseline but whose traced bottom lands well off
  // it had its baseline misjudged (curled page, sparse neighbours). Drop it
  // rather than ship a floating or sinking glyph; keep it if it is the only one.
  const BASELINE_TOLERANCE = XH_UNITS * 0.25;
  const offBaseline = [];
  for (const [char, list] of Object.entries(samples)) {
    if (!SITS_ON_BASELINE(char)) continue;
    const good = list.filter((g) => Math.abs(g.bottom) <= BASELINE_TOLERANCE);
    if (good.length && good.length < list.length) {
      offBaseline.push(...list.filter((g) => !good.includes(g)).map((g) => g.ref));
      samples[char] = good;
    }
  }
  if (offBaseline.length) console.log(`dropped ${offBaseline.length} off-baseline samples: ${offBaseline.join(", ")}`);

  // Per character keep the most typical samples (closest to the median size)
  // so an odd, oversized or squashed one never becomes the main glyph.
  const chosen = {};
  for (const [char, list] of Object.entries(samples)) {
    const mh = median(list.map((g) => g.height)), mw = median(list.map((g) => g.width));
    chosen[char] = [...list].sort((a, b) => Math.abs(a.height - mh) / mh + Math.abs(a.width - mw) / mw - (Math.abs(b.height - mh) / mh + Math.abs(b.width - mw) / mw)).slice(0, MAX_VARIANTS);
  }
  const derived = [];
  for (const [char, rule] of Object.entries(DERIVED)) {
    if (chosen[char] || !rule || !chosen[rule[0]]) continue;
    chosen[char] = [scaled(chosen[rule[0]][0], rule[1], rule[2])];
    derived.push(char);
  }

  const composed = [];
  for (const [char, make] of Object.entries(COMPOSED)) {
    if (chosen[char]) continue;
    const firsts = Object.fromEntries(Object.entries(chosen).map(([k, v]) => [k, v[0]]));
    const g = make(firsts);
    if (g) { chosen[char] = [g]; composed.push(char); }
  }

  const glyphs = [
    new opentype.Glyph({ name: ".notdef", advanceWidth: 500, path: new opentype.Path() }),
    new opentype.Glyph({ name: "space", unicodes: [0x20, 0xa0], advanceWidth: SPACE_WIDTH, path: new opentype.Path() }),
  ];
  const variants = {};
  const hex = (n) => n.toString(16).toUpperCase().padStart(4, "0");
  for (const [char, list] of Object.entries(chosen).sort()) {
    const code = char.codePointAt(0);
    list.forEach((g, k) => {
      const unicode = k === 0 ? code : PUA_BASE + (k - 1) * 0x100 + code; // same PUA scheme as build-font.js
      glyphs.push(new opentype.Glyph({ name: k === 0 ? `uni${hex(code)}` : `uni${hex(code)}.alt${k + 1}`, unicode, advanceWidth: g.advance, path: toPath(g.cmds) }));
      if (k > 0) (variants[char] ??= []).push(String.fromCodePoint(unicode));
    });
  }

  writeFileSync(resolve(outDir, "review.html"), reviewSheet(samples, chosen));
  const slug = await saveFont({ family: spec.family, glyphs, variants, ascent: 900, descent: 300, outDir });
  const want = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,;:!?'\"-()/&+=";
  console.log(`wrote ${slug}.otf/.woff2/.json: ${Object.keys(chosen).length} characters, ${Object.values(variants).flat().length} alternates`);
  if (derived.length) console.log(`derived from similar glyphs: ${derived.join(" ")}`);
  if (composed.length) console.log(`composed from the writer's marks: ${composed.join(" ")}`);
  console.log(`still missing: ${[...want].filter((c) => !chosen[c]).join(" ") || "none"}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
