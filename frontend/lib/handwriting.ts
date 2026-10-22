export interface Page {
  index: number;
  lines: Row[]; // "" = blank row (user pressed Enter on an empty line)
}

/**
 * One visual line of a table. A table row whose cells wrap onto several
 * lines becomes several TableRows; each sits on one ruled line like text.
 */
export interface TableRow {
  kind: "table";
  tableId: number;
  cells: string[]; // this line of each cell
  colX: number[]; // px from the content left edge, per column
  colW: number[]; // px, per column
  top: boolean; // first line of a table row: border above
  bottom: boolean; // last line of a table row: border below
  header: boolean; // part of the header row
}

/**
 * One ruled line of the space a figure (graph or picture) takes up. The
 * figure is drawn once, over all its rows, from the row with part 0.
 */
export interface FigureRow {
  kind: "figure";
  key: string; // registry key (lib/figures)
  width: number; // px, the drawn width
  part: number; // 0 = first row of the figure
  rows: number; // rows the figure takes up
}

export type Row = string | TableRow | FigureRow;

export const isTableRow = (row: Row): row is TableRow => typeof row !== "string" && row.kind === "table";
export const isFigureRow = (row: Row): row is FigureRow => typeof row !== "string" && row.kind === "figure";

/** Starts a figure line in the layout text: mark, key, width fraction, aspect. */
export const FIGURE_MARK = "\u0018";

/** Horizontal space between a cell border and its text, in px. */
export const TABLE_CELL_PAD = 6;

/* ------------------------------------------------------------------ *
 * Inline styles
 * The textarea marks styles as **bold**, [u]...[/u], [marker=red]...[/marker] and
 * [size=large]...[/size]. Before wrapping, each tag becomes an invisible
 * control character, so styles survive wrapping and pagination as part of
 * the row strings and cost zero width.
 * ------------------------------------------------------------------ */

export const BOLD_ON = "\u0001";
export const BOLD_OFF = "\u0002";
// \u0003 is taken: parseCells uses it for escaped pipes.
export const MARKER_OFF = "\u0004";
export const SIZE_OFF = "\u0005";
/** A blank row reserved above a tall (huge) row, which writes up into it. */
export const TALL_SPACER = "\u0006";
/** Line alignment, at the start of a line; no code = left. */
export const ALIGN_CENTER = "\u0007";
export const ALIGN_RIGHT = "\u0008";
// \u0009-\u000d are whitespace (tab, newline...), so underline skips past them.
export const UNDERLINE_ON = "\u000e";
export const UNDERLINE_OFF = "\u000f";
const MARKER_ON_BASE = 0x11; // + index into MARKER_COLORS (\u0011-\u0014)
const SIZE_ON_BASE = 0x15; // + index into TEXT_SIZES (\u0015-\u0017)
// \u0018 is FIGURE_MARK (a whole line, never inside text).
/** Raised (x²) and lowered (H₂O) text: small, in the same handwriting. */
export const SUP_ON = "\u001a";
export const SUP_OFF = "\u001b";
export const SUB_ON = "\u001c";
export const SUB_OFF = "\u001d";

const CONTROL_CLASS = "\u0001\u0002\u0004-\u0008\u000e\u000f\u0011-\u0017\u001a-\u001d";
const NON_CONTROL = new RegExp(`[^${CONTROL_CLASS}]`, "g");
const EDGE_CONTROLS = `[${CONTROL_CLASS}]*`;

export const markerOn = (color: number): string => String.fromCharCode(MARKER_ON_BASE + color);
export const sizeOn = (size: number): string => String.fromCharCode(SIZE_ON_BASE + size);

/** Felt-tip markers like the Dollar 604/605, in the colors students carry. */
export const MARKER_COLORS = [
  { id: "black", label: "Black", value: "#161616" },
  { id: "blue", label: "Blue", value: "#1739b8" },
  { id: "red", label: "Red", value: "#c8161d" },
  { id: "green", label: "Green", value: "#147a38" },
] as const;

/** Sizes for selected text; no tag means normal. */
export const TEXT_SIZES = [
  { id: "small", label: "Small", scale: 0.8 },
  { id: "large", label: "Large", scale: 1.3 },
  { id: "huge", label: "Huge", scale: 1.7 },
] as const;

/** Text this much bigger than normal takes two ruled lines. */
const TALL_SCALE = 1.6;

/** Marker stroke (px) at a given font size: a broad felt tip. */
export function markerStrokePx(fontSize: number): number {
  return Math.max(0.8, fontSize * 0.08);
}

export interface InkStyle {
  bold: boolean;
  underline: boolean;
  marker: number; // index into MARKER_COLORS, -1 = pen
  size: number; // index into TEXT_SIZES, -1 = normal
  script: number; // 1 = raised (superscript), -1 = lowered (subscript), 0 = on the line
}

export const PLAIN_STYLE: InkStyle = { bold: false, underline: false, marker: -1, size: -1, script: 0 };

/** Raised and lowered text is written this much smaller. */
export const SCRIPT_SCALE = 0.62;

export const sizeScale = (style: InkStyle): number =>
  (style.size < 0 ? 1 : TEXT_SIZES[style.size].scale) * (style.script ? SCRIPT_SCALE : 1);

/** The style after a control character, or null for an ordinary character. */
function applyControl(style: InkStyle, ch: string): InkStyle | null {
  const code = ch.charCodeAt(0);
  if (code > 0x1d) return null; // fast path: every ordinary character
  if (ch === BOLD_ON) return { ...style, bold: true };
  if (ch === BOLD_OFF) return { ...style, bold: false };
  if (ch === UNDERLINE_ON) return { ...style, underline: true };
  if (ch === UNDERLINE_OFF) return { ...style, underline: false };
  if (ch === MARKER_OFF) return { ...style, marker: -1 };
  if (ch === SIZE_OFF) return { ...style, size: -1 };
  if (ch === SUP_ON) return { ...style, script: 1 };
  if (ch === SUB_ON) return { ...style, script: -1 };
  if (ch === SUP_OFF || ch === SUB_OFF) return { ...style, script: 0 };
  if (ch === TALL_SPACER || ch === ALIGN_CENTER || ch === ALIGN_RIGHT) return style;
  if (code >= MARKER_ON_BASE && code < MARKER_ON_BASE + MARKER_COLORS.length) return { ...style, marker: code - MARKER_ON_BASE };
  if (code >= SIZE_ON_BASE && code < SIZE_ON_BASE + TEXT_SIZES.length) return { ...style, size: code - SIZE_ON_BASE };
  return null;
}

/** Turns the textarea's style tags into control characters. Unknown tags stay as text. */
export function encodeStyles(content: string): string {
  return content
    .replace(/\*\*([\s\S]+?)\*\*/g, `${BOLD_ON}$1${BOLD_OFF}`)
    .replace(/\[u\]([\s\S]+?)\[\/u\]/gi, `${UNDERLINE_ON}$1${UNDERLINE_OFF}`)
    .replace(/\[marker(?:=(\w+))?\]/gi, (tag, color?: string) => {
      const i = color ? MARKER_COLORS.findIndex((c) => c.id === color.toLowerCase()) : 0;
      return i < 0 ? tag : String.fromCharCode(MARKER_ON_BASE + i);
    })
    .replace(/\[\/marker\]/gi, MARKER_OFF)
    .replace(/\[size=(\w+)\]/gi, (tag, id: string) => {
      const i = TEXT_SIZES.findIndex((s) => s.id === id.toLowerCase());
      return i < 0 ? tag : String.fromCharCode(SIZE_ON_BASE + i);
    })
    .replace(/\[\/size\]/gi, SIZE_OFF)
    // HTML-style tags some chats write in plain text: x<sup>2</sup>, H<sub>2</sub>O.
    .replace(/<sup>([\s\S]*?)<\/sup>/gi, `${SUP_ON}$1${SUP_OFF}`)
    .replace(/<sub>([\s\S]*?)<\/sub>/gi, `${SUB_ON}$1${SUB_OFF}`);
}

function advanceStyle(style: InkStyle, text: string): InkStyle {
  for (const ch of text) style = applyControl(style, ch) ?? style;
  return style;
}

/** Control characters that re-open `style` from plain. */
function openStyle(style: InkStyle): string {
  return (
    (style.bold ? BOLD_ON : "") +
    (style.underline ? UNDERLINE_ON : "") +
    (style.marker >= 0 ? String.fromCharCode(MARKER_ON_BASE + style.marker) : "") +
    (style.size >= 0 ? String.fromCharCode(SIZE_ON_BASE + style.size) : "") +
    (style.script > 0 ? SUP_ON : style.script < 0 ? SUB_ON : "")
  );
}

/**
 * A styled run can wrap onto the next row (or page), which then no longer
 * contains its opening tags; re-open them at the start of such rows.
 */
function carryStyles(rows: string[]): string[] {
  let style = PLAIN_STYLE;
  return rows.map((row) => {
    const out = row !== "" ? openStyle(style) + row : row;
    style = advanceStyle(style, row);
    return out;
  });
}

/**
 * Strips the control characters; `styles[i]` is the style of the i-th code
 * point. Characters in one run share the same style object.
 */
export function splitStyles(text: string): { plain: string; styles: InkStyle[] } {
  let style = PLAIN_STYLE;
  let plain = "";
  const styles: InkStyle[] = [];
  for (const ch of text) {
    const next = applyControl(style, ch);
    if (next) style = next;
    else {
      plain += ch;
      styles.push(style);
    }
  }
  return { plain, styles };
}

export function rowAlign(row: string): "left" | "center" | "right" {
  return row.includes(ALIGN_CENTER) ? "center" : row.includes(ALIGN_RIGHT) ? "right" : "left";
}

/** Whether a row holds text big enough to need the line above it too. */
function isTallRow(row: string): boolean {
  return splitStyles(row).styles.some((s) => sizeScale(s) >= TALL_SCALE);
}

/**
 * Cycles repeated characters through the font's alternate glyphs: the 1st
 * "a" keeps the base glyph, the 2nd takes alternate 1, the 3rd alternate 2,
 * and so on. Done before wrapping, so measurement uses the real widths, and
 * deterministic, so the same text always renders the same way.
 */
export function applyAlternates(text: string, alternates?: Record<string, string[]>): string {
  if (!alternates) return text;
  const seen: Record<string, number> = {};
  let out = "";
  for (const ch of text) {
    const alts = alternates[ch];
    if (!alts || alts.length === 0) {
      out += ch;
      continue;
    }
    const k = (seen[ch] = (seen[ch] ?? -1) + 1) % (alts.length + 1);
    out += k === 0 ? ch : alts[k - 1];
  }
  return out;
}

let measureCanvas: HTMLCanvasElement | null = null;

function getMeasureContext(): CanvasRenderingContext2D {
  if (typeof document === "undefined") {
    throw new Error("Canvas measurement requires a browser environment.");
  }
  if (!measureCanvas) {
    measureCanvas = document.createElement("canvas");
  }
  const ctx = measureCanvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable.");
  }
  return ctx;
}

export interface WrapOptions {
  fontFamily: string; // CSS font stack (canvas resolves fallbacks like the DOM)
  fontSize: number; // px
  letterSpacing: number; // px
  wordSpacing: number; // px
  maxWidth: number; // px
}

/**
 * Splits raw text into visual rows. Every logical line is wrapped to fit
 * maxWidth, breaking first at word boundaries and then mid-word for words
 * longer than a full line. An empty input line produces exactly one blank
 * row. \r\n is normalized to \n and trailing spaces are trimmed.
 */
function makeMeasurer(options: WrapOptions) {
  const ctx = getMeasureContext();
  ctx.font = `${options.fontSize}px ${options.fontFamily}`;

  // Per-call cache: measuring each glyph only once per (font, size).
  const charCache = new Map<string, number>();
  const baseWidth = (ch: string): number => {
    const cached = charCache.get(ch);
    if (cached !== undefined) return cached;
    const w = ctx.measureText(ch).width;
    charCache.set(ch, w);
    return w;
  };
  // Must match how PageCanvas draws the character: glyphs scale with the
  // size, letter/word spacing do not, and a marker adds its stroke width.
  const charWidth = (ch: string, style: InkStyle): number => {
    const size = options.fontSize * sizeScale(style);
    return (
      baseWidth(ch) * sizeScale(style) +
      options.letterSpacing +
      (style.marker >= 0 ? markerStrokePx(size) : 0) +
      (ch === " " ? options.wordSpacing : 0)
    );
  };
  const textWidth = (s: string): number => {
    const { plain, styles } = splitStyles(s);
    let total = 0;
    let i = 0;
    for (const ch of plain) total += charWidth(ch, styles[i++]);
    return total;
  };
  return { charWidth, textWidth };
}

export function wrapText(content: string, options: WrapOptions): string[] {
  const { charWidth } = makeMeasurer(options);

  const rows: string[] = [];
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  let style = PLAIN_STYLE;

  for (const line of lines) {
    const trimmed = line.trimEnd();
    if (splitStyles(trimmed).plain.trim().length === 0) {
      // Blank row; keep any style tags on it so a run that opens or
      // closes on an otherwise empty line still carries over.
      rows.push(trimmed.replace(NON_CONTROL, ""));
    } else {
      // Every row of a centered or right-aligned paragraph keeps its code.
      const align = trimmed.includes(ALIGN_CENTER) ? ALIGN_CENTER : trimmed.includes(ALIGN_RIGHT) ? ALIGN_RIGHT : "";
      for (const row of wrapParagraph(trimmed, options.maxWidth, style, charWidth)) {
        rows.push(align && !row.includes(align) ? align + row : row);
      }
    }
    style = advanceStyle(style, trimmed);
  }

  return carryStyles(rows);
}

function wrapParagraph(
  text: string,
  maxWidth: number,
  startStyle: InkStyle,
  charWidth: (ch: string, style: InkStyle) => number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const normalized = words.join(" ");

  // Width of every character in the style it is drawn in (tags: 0).
  const widths: number[] = [];
  let style = startStyle;
  for (let i = 0; i < normalized.length; i += 1) {
    const next = applyControl(style, normalized[i]);
    if (next) style = next;
    widths.push(next ? 0 : charWidth(normalized[i], style));
  }
  const widthOf = (from: number, to: number) => {
    let total = 0;
    for (let k = from; k < to; k += 1) total += widths[k];
    return total;
  };

  const rows: string[] = [];
  let current = "";
  let rowStart = 0; // index in `normalized` where `current` begins
  let currentWidth = 0;
  let lastSpaceIndex = -1; // index of the last space in `current`

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    const w = widths[i];

    if (currentWidth + w <= maxWidth) {
      current += ch;
      currentWidth += w;
      if (ch === " ") lastSpaceIndex = current.length - 1;
    } else if (lastSpaceIndex >= 0) {
      // Prefer breaking at the last word boundary.
      rows.push(current.slice(0, lastSpaceIndex).trimEnd());
      current = current.slice(lastSpaceIndex + 1);
      rowStart += lastSpaceIndex + 1;
      currentWidth = widthOf(rowStart, i);
      lastSpaceIndex = -1;
      i -= 1; // reprocess this character against the remainder
    } else {
      // No space in sight: break mid-word (overflow-wrap: anywhere).
      if (current !== "") rows.push(current);
      current = ch;
      rowStart = i;
      currentWidth = w;
    }
  }

  if (current !== "") rows.push(current.trimEnd());
  return rows;
}

/* ------------------------------------------------------------------ *
 * Tables
 * Written in the textarea as pipe rows ("| a | b |"); an optional
 * "|---|---|" line under the first row marks it as a bold header.
 * Column widths follow each column's content and fill the text width.
 * ------------------------------------------------------------------ */

export const TABLE_SEPARATOR = /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/;

export function isTableLine(line: string): boolean {
  const t = splitStyles(line).plain.trim();
  return t.length > 1 && t.startsWith("|") && t.endsWith("|");
}

export function parseCells(line: string): string[] {
  // Style tags may sit outside the outer pipes; drop them with the pipes.
  const t = line.trim().replace(new RegExp(`^${EDGE_CONTROLS}\\|`), "").replace(new RegExp(`\\|${EDGE_CONTROLS}$`), "");
  // "\|" is a literal pipe inside a cell (markdown escape), not a border.
  return t
    .replace(/\\\|/g, "\u0003")
    .split("|")
    .map((c) => c.replace(/\u0003/g, "|").trim());
}

function layoutTable(
  block: string[],
  options: WrapOptions,
  alternates: Record<string, string[]> | undefined,
  tableId: number,
): TableRow[] {
  const hasHeader = block.length > 1 && TABLE_SEPARATOR.test(splitStyles(block[1]).plain.trim());
  const rows = block
    .filter((line) => !TABLE_SEPARATOR.test(splitStyles(line).plain.trim()))
    .map(parseCells);
  const cols = Math.max(1, ...rows.map((r) => r.length));
  const cells = rows.map((r, i) =>
    Array.from({ length: cols }, (_, c) => {
      const text = applyAlternates(r[c] ?? "", alternates);
      return hasHeader && i === 0 && text ? BOLD_ON + text + BOLD_OFF : text;
    }),
  );

  // Natural width of each column (its widest cell), scaled to fill the
  // text width; narrow columns keep at least 40% of an even share.
  const { textWidth } = makeMeasurer(options);
  const pad = 2 * TABLE_CELL_PAD;
  const natural = Array.from({ length: cols }, (_, c) =>
    Math.max(...cells.map((r) => textWidth(r[c])), options.fontSize) + pad,
  );
  const min = (options.maxWidth / cols) * 0.4;
  const raw = natural.map((w) => Math.max(w, min));
  const scale = options.maxWidth / raw.reduce((a, b) => a + b, 0);
  const colW = raw.map((w) => Math.floor(w * scale));
  colW[cols - 1] += options.maxWidth - colW.reduce((a, b) => a + b, 0); // whole px, exact total
  const colX = colW.map((_, c) => colW.slice(0, c).reduce((a, b) => a + b, 0));

  const out: TableRow[] = [];
  for (let rowIndex = 0; rowIndex < cells.length; rowIndex += 1) {
    const row = cells[rowIndex];
    const wrapped = row.map((text, c) => wrapText(text, { ...options, maxWidth: Math.max(1, colW[c] - pad) }));
    const height = Math.max(1, ...wrapped.map((w) => w.length));
    for (let k = 0; k < height; k += 1) {
      out.push({
        kind: "table",
        tableId,
        cells: wrapped.map((w) => w[k] ?? ""),
        colX,
        colW,
        top: k === 0,
        bottom: k === height - 1,
        header: hasHeader && rowIndex === 0,
      });
    }
  }
  return out;
}

/**
 * Lays out the whole text: plain paragraphs are wrapped, pipe-table blocks
 * become TableRows. `content` is bold-encoded; alternates are applied here
 * so tables see the same glyphs (and widths) as the rest of the page.
 */
export function layoutContent(
  content: string,
  options: WrapOptions,
  alternates?: Record<string, string[]>,
  /** Ruling gap and rows per page, to size figures on the lines. */
  page: { lineHeight: number; linesPerPage: number } = { lineHeight: 30, linesPerPage: 30 },
): Row[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const rows: Row[] = [];
  let text: string[] = [];
  let tableId = 0;
  const flush = () => {
    if (text.length) {
      for (const row of wrapText(applyAlternates(text.join("\n"), alternates), options)) {
        if (isTallRow(row)) rows.push(TALL_SPACER);
        rows.push(row);
      }
    }
    text = [];
  };

  for (let i = 0; i < lines.length; ) {
    if (lines[i].startsWith(FIGURE_MARK)) {
      flush();
      rows.push(...layoutFigure(lines[i++], options.maxWidth, page.lineHeight, page.linesPerPage));
    } else if (isTableLine(lines[i])) {
      const block: string[] = [];
      while (i < lines.length && isTableLine(lines[i])) block.push(lines[i++]);
      flush();
      rows.push(...layoutTable(block, options, alternates, tableId++));
    } else {
      text.push(lines[i++]);
    }
  }
  flush();
  return rows;
}

/**
 * A figure takes whole ruled lines: as many as its height needs (plus a
 * little air), never more than fit on a page; a figure too tall for that
 * is drawn narrower so it still fits.
 */
function layoutFigure(line: string, maxWidth: number, lineHeight: number, linesPerPage: number): FigureRow[] {
  const [key, frac, ratio] = line.slice(1).split("|");
  const aspect = parseFloat(ratio) || 1.35;
  const maxRows = Math.max(3, linesPerPage - 1);
  let width = maxWidth * Math.min(1, parseFloat(frac) || 0.75);
  let rows = Math.ceil((width / aspect) / lineHeight + 0.6);
  if (rows > maxRows) {
    rows = maxRows;
    width = Math.min(width, (rows - 0.6) * lineHeight * aspect);
  }
  rows = Math.max(3, rows);
  return Array.from({ length: rows }, (_, part) => ({ kind: "figure", key, width, part, rows }));
}

/**
 * Turns pasted spreadsheet rows (tab-separated, as Excel, Sheets and Word
 * tables copy) into pipe-table rows. Returns null if it is not tabular.
 */
export function tabsToTable(pasted: string): string | null {
  const lines = pasted.replace(/\r\n/g, "\n").replace(/\n+$/, "").split("\n");
  if (lines.length < 2 || !lines.every((l) => l.includes("\t"))) return null;
  const rows = lines.map((l) => `| ${l.split("\t").map((c) => c.trim()).join(" | ")} |`);
  const cols = lines[0].split("\t").length;
  rows.splice(1, 0, `|${" --- |".repeat(cols)}`);
  return rows.join("\n");
}

/**
 * Splits rows into pages of at most linesPerPage rows. Text flows line by
 * line; a table row's wrapped lines stay together, and the header row
 * travels with the first body row, so a page never ends on a lone header or
 * half a cell. A tall row stays with the spacer above it, and a figure's
 * rows stay together. (A block taller
 * than a whole page still splits.)
 */
export function paginate(lines: Row[], linesPerPage: number): Page[] {
  // Unbreakable blocks: one text line (with its spacer), or one table row
  // (all its lines).
  const blocks: Row[][] = [];
  for (const row of lines) {
    const last = blocks[blocks.length - 1];
    if ((isTableRow(row) && !row.top) || (isFigureRow(row) && row.part > 0) || (last && last[last.length - 1] === TALL_SPACER)) last.push(row);
    else blocks.push([row]);
  }
  for (let b = blocks.length - 2; b >= 0; b -= 1) {
    const first = blocks[b][0];
    const next = blocks[b + 1][0];
    if (isTableRow(first) && first.header && isTableRow(next) && next.tableId === first.tableId && !next.header) {
      blocks.splice(b, 2, [...blocks[b], ...blocks[b + 1]]);
    }
  }

  const pages: Page[] = [];
  let current: Row[] = [];
  const push = () => {
    pages.push({ index: pages.length, lines: current });
    current = [];
  };
  for (const block of blocks) {
    if (current.length + block.length > linesPerPage && current.length > 0 && block.length <= linesPerPage) push();
    for (const row of block) {
      if (current.length === linesPerPage) push();
      current.push(row);
    }
  }
  if (current.length) push();
  return pages;
}

/* ------------------------------------------------------------------ *
 * Sitting text on the rule
 * A row is a box of height L (the ruling gap) whose bottom edge is a rule.
 * Where the browser puts the baseline inside that box depends on the
 * font's *declared* ascent/descent (font tables), which for handwriting
 * fonts often has little to do with the visible ink. So both are measured
 * instead of assumed:
 *   1. baselineTop: where the browser really draws the baseline in an
 *      L-high line box (DOM probe; exact for every font and browser).
 *   2. inkDrop: how far the font's ordinary letters (x, n, m, o...) reach
 *      below that baseline (negative = they float above it).
 * Shifting the row by  L + sink - baselineTop - inkDrop  puts the bottom
 * of those letters exactly on the rule, then a hair into it, like ink.
 * ------------------------------------------------------------------ */

/** How far letters press into the rule, as a fraction of the ruling gap. */
export const RULE_SINK = 0.05;

const BASELINE_LETTERS = "xnmuvwaeocrsz";

const baselineCache = new Map<string, number>();
const inkDropCache = new Map<string, number>();

/** Drops cached metrics; call when a font finishes loading (they change). */
export function resetMeasurements(): void {
  baselineCache.clear();
  inkDropCache.clear();
}

/** px from the top of an L-high line box down to the baseline, as rendered. */
function measureBaselineTop(fontStack: string, fontSizePx: number, lineHeightPx: number): number {
  const key = `${fontStack}@${fontSizePx}/${lineHeightPx}`;
  const cached = baselineCache.get(key);
  if (cached !== undefined) return cached;

  const box = document.createElement("div");
  box.style.cssText = `position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;font-family:${fontStack};font-size:${fontSizePx}px;line-height:${lineHeightPx}px`;
  const text = document.createElement("span");
  text.textContent = "Hxg";
  // A zero-size inline-block aligns its bottom to the baseline, so its top
  // is the baseline's y position.
  const marker = document.createElement("span");
  marker.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
  box.append(text, marker);
  document.body.appendChild(box);
  const top = marker.getBoundingClientRect().top - box.getBoundingClientRect().top;
  box.remove();

  baselineCache.set(key, top);
  return top;
}

/** Median depth (px) of the font's baseline letters below the baseline. */
function measureInkDrop(fontStack: string, fontSizePx: number): number {
  const key = `${fontStack}@${fontSizePx}`;
  const cached = inkDropCache.get(key);
  if (cached !== undefined) return cached;

  const ctx = getMeasureContext();
  ctx.font = `${fontSizePx}px ${fontStack}`;
  const drops = BASELINE_LETTERS.split("")
    .map((ch) => ctx.measureText(ch).actualBoundingBoxDescent)
    .filter((d) => Number.isFinite(d))
    .sort((a, b) => a - b);
  // Median, so one letter with a tail (or a stray flourish) does not decide.
  const drop = drops.length ? drops[Math.floor(drops.length / 2)] : 0;

  inkDropCache.set(key, drop);
  return drop;
}

/**
 * translateY (px) for a row so the font's letters rest on the rule at the
 * row's bottom edge with a slight sink. Requires the font to be loaded.
 */
export function ruleAlignmentShift(fontStack: string, fontSizePx: number, lineHeightPx: number): number {
  const sink = lineHeightPx * RULE_SINK;
  return lineHeightPx + sink - measureBaselineTop(fontStack, fontSizePx, lineHeightPx) - measureInkDrop(fontStack, fontSizePx);
}

export function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Glyph {
  char: string;
  rotate: number;
  y: number;
  alpha: number;
}

/**
 * Generates a subtle, deterministic per-character transform for a natural
 * handwritten look. The same text always produces the same output.
 */
export function generateGlyphs(text: string, seed: number, intensity: number): Glyph[] {
  const random = mulberry32(seed);
  const glyphs: Glyph[] = [];

  for (const char of text) {
    if (char === " ") {
      glyphs.push({ char: "\u00a0", rotate: 0, y: 0, alpha: 1 });
      continue;
    }
    const rotate = (random() - 0.5) * 2 * 1.6 * intensity;
    const y = (random() - 0.5) * 2 * 0.9 * intensity;
    const alpha = 1 - random() * 0.08 * intensity;
    glyphs.push({ char, rotate, y, alpha });
  }

  return glyphs;
}
