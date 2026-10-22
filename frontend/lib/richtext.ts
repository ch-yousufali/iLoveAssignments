/**
 * The rich-text editor (TipTap) and the handwriting layout speak different
 * languages: the editor holds a document tree, the layout takes text lines
 * with invisible style control characters and pipe-table rows. This module
 * converts between them, so users only ever see formatted text and real
 * tables, never tags.
 */

import { Extension, InputRule, Mark, mergeAttributes, type JSONContent } from "@tiptap/core";
import {
  ALIGN_CENTER,
  ALIGN_RIGHT,
  BOLD_OFF,
  BOLD_ON,
  encodeStyles,
  isTableLine,
  MARKER_COLORS,
  MARKER_OFF,
  markerOn,
  parseCells,
  SIZE_OFF,
  sizeOn,
  splitStyles,
  SUB_OFF,
  SUB_ON,
  SUP_OFF,
  SUP_ON,
  TABLE_SEPARATOR,
  TEXT_SIZES,
  UNDERLINE_OFF,
  UNDERLINE_ON,
  type InkStyle,
} from "./handwriting";
import { figureLine, PLOT_ASPECT, type FigureAttrs } from "./figures";
import { convertLatex, latexToText, scriptRuns } from "./latex";
import { normalizeContent } from "./markdown";
import { findPlotCode, type PlotSpec } from "./plot";

/* ------------------------------------------------------------------ *
 * Editor marks
 * ------------------------------------------------------------------ */

/** Felt-tip marker (Dollar 604/605 style) on the selected text. */
export const Marker = Mark.create({
  name: "marker",
  addAttributes() {
    return {
      color: {
        default: MARKER_COLORS[0].id,
        parseHTML: (el) => el.getAttribute("data-marker"),
        renderHTML: (attrs) => ({ "data-marker": attrs.color }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-marker]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes({ class: "ink-marker" }, HTMLAttributes), 0];
  },
});

/** Underlined text; Ctrl+U like Docs. */
export const Underline = Mark.create({
  name: "underline",
  parseHTML() {
    return [{ tag: "u" }, { style: "text-decoration", getAttrs: (value) => (String(value).includes("underline") ? null : false) }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["u", HTMLAttributes, 0];
  },
  addKeyboardShortcuts() {
    return {
      "Mod-u": () => this.editor.commands.toggleMark(this.name),
      "Mod-U": () => this.editor.commands.toggleMark(this.name),
    };
  },
});

/** Small / Large / Huge for the selected text; no mark = normal. */
export const TextSize = Mark.create({
  name: "textSize",
  addAttributes() {
    return {
      size: {
        default: "large",
        parseHTML: (el) => el.getAttribute("data-size"),
        renderHTML: (attrs) => {
          const scale = TEXT_SIZES.find((s) => s.id === attrs.size)?.scale ?? 1;
          return { "data-size": attrs.size, style: `font-size: ${scale}em` };
        },
      },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-size]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", HTMLAttributes, 0];
  },
});

/** Raised text (x², 10⁻³); Ctrl+. like Docs. */
export const Superscript = Mark.create({
  name: "superscript",
  excludes: "subscript",
  parseHTML() {
    return [{ tag: "sup" }, { style: "vertical-align", getAttrs: (value) => (value === "super" ? null : false) }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["sup", HTMLAttributes, 0];
  },
  addKeyboardShortcuts() {
    return { "Mod-.": () => this.editor.commands.toggleMark(this.name) };
  },
});

/** Lowered text (H₂O, xᵢ); Ctrl+, like Docs. */
export const Subscript = Mark.create({
  name: "subscript",
  excludes: "superscript",
  parseHTML() {
    return [{ tag: "sub" }, { style: "vertical-align", getAttrs: (value) => (value === "sub" ? null : false) }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["sub", HTMLAttributes, 0];
  },
  addKeyboardShortcuts() {
    return { "Mod-,": () => this.editor.commands.toggleMark(this.name) };
  },
});

/**
 * LaTeX math turns into written math as soon as it is closed: typing
 * "$x^2$" leaves "x²" (a raised 2), "\(\frac{1}{2}\)" leaves "½".
 */
export const LatexMath = Extension.create({
  name: "latexMath",
  addInputRules() {
    const rule = (find: RegExp) =>
      new InputRule({
        find,
        handler: ({ state, range, match }) => {
          const { schema } = state;
          const here = state.doc.resolve(range.from).marks();
          const nodes = scriptRuns(latexToText(match[1]).replace(/\n+/g, " ")).map(({ text, script }) =>
            schema.text(text, script ? [...here, schema.marks[script > 0 ? "superscript" : "subscript"].create()] : here),
          );
          state.tr.replaceWith(range.from, range.to, nodes);
        },
      });
    // Same rule as convertLatex: "$5 and $" (a price) is not math.
    return [rule(/(?:^|(?<=[^\\$\w]))\$(?!\s)([^$\n]*?[^\s\\$])\$$/), rule(/\\\((.+?)\\\)$/)];
  },
});

/* ------------------------------------------------------------------ *
 * Editor document -> layout text
 * ------------------------------------------------------------------ */

// Control characters in typed or pasted text would read as style codes.
const STRAY_CONTROLS = /[\u0000-\u0008\u000b-\u001f]/g;

function inlineText(nodes: JSONContent[] | undefined, inCell: boolean): string {
  let out = "";
  for (const node of nodes ?? []) {
    if (node.type === "hardBreak") {
      out += inCell ? " " : "\n";
      continue;
    }
    if (node.type !== "text" || !node.text) continue;
    let text = node.text.replace(STRAY_CONTROLS, "");
    // In a cell "|" is a border; "\|" is a literal pipe.
    if (inCell) text = text.replace(/\|/g, "\\|");
    let open = "";
    let close = "";
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold") {
        open += BOLD_ON;
        close = BOLD_OFF + close;
      } else if (mark.type === "underline") {
        open += UNDERLINE_ON;
        close = UNDERLINE_OFF + close;
      } else if (mark.type === "marker") {
        const i = MARKER_COLORS.findIndex((c) => c.id === mark.attrs?.color);
        open += markerOn(Math.max(0, i));
        close = MARKER_OFF + close;
      } else if (mark.type === "superscript" || mark.type === "subscript") {
        open += mark.type === "superscript" ? SUP_ON : SUB_ON;
        close = (mark.type === "superscript" ? SUP_OFF : SUB_OFF) + close;
      } else if (mark.type === "textSize") {
        const i = TEXT_SIZES.findIndex((s) => s.id === mark.attrs?.size);
        if (i >= 0) {
          open += sizeOn(i);
          close = SIZE_OFF + close;
        }
      }
    }
    out += open + text + close;
  }
  return out;
}

/** Alignment code for a paragraph or heading (left needs none). */
function alignCode(node: JSONContent): string {
  const align = node.attrs?.textAlign;
  return align === "center" ? ALIGN_CENTER : align === "right" ? ALIGN_RIGHT : "";
}

/** All paragraphs of a node (cell, list item...) on one line. */
function blockText(node: JSONContent, inCell: boolean): string {
  return (node.content ?? [])
    .map((child) => (child.type === "text" || child.type === "hardBreak" ? inlineText([child], inCell) : alignCode(child) + blockText(child, inCell)))
    .filter(Boolean)
    .join(" ");
}

function tableLines(table: JSONContent): string[] {
  const rows = table.content ?? [];
  const lines: string[] = [];
  rows.forEach((row, r) => {
    const cells = row.content ?? [];
    lines.push(`| ${cells.map((cell) => blockText(cell, true).trim()).join(" | ")} |`);
    if (r === 0 && cells.some((cell) => cell.type === "tableHeader")) {
      lines.push(`|${" --- |".repeat(cells.length)}`);
    }
  });
  return lines;
}

function blockLines(node: JSONContent): string[] {
  switch (node.type) {
    case "paragraph":
      return [alignCode(node) + inlineText(node.content, false)];
    case "heading": {
      const text = inlineText(node.content, false);
      return [text ? alignCode(node) + BOLD_ON + text + BOLD_OFF : ""];
    }
    case "bulletList":
    case "orderedList":
      return (node.content ?? []).flatMap((item, i) => {
        const marker = node.type === "bulletList" ? "- " : `${(node.attrs?.start ?? 1) + i}. `;
        const [first, ...rest] = item.content ?? [];
        return [marker + (first ? blockLines(first).join(" ") : ""), ...rest.flatMap(blockLines)];
      });
    case "table":
      return tableLines(node);
    case "figure": {
      // A picture still being copied in has nothing to draw yet.
      const attrs = node.attrs as FigureAttrs;
      const ready = attrs.kind === "plot" ? !!attrs.plot : attrs.src.startsWith("data:");
      return ready ? [figureLine(attrs)] : [];
    }
    default:
      return node.content ? node.content.flatMap(blockLines) : [];
  }
}

/**
 * The editor's document as layout text (style codes, pipe tables). LaTeX
 * still in the editor (unfinished, or from a rich paste) is written as math.
 */
export function docToLayoutText(doc: JSONContent): string {
  return convertLatex((doc.content ?? []).flatMap(blockLines).join("\n"));
}

/* ------------------------------------------------------------------ *
 * Plain / markdown text -> editor document
 * Used for the sample and for plain-text pastes (AI chat markdown, pipe
 * tables, **bold**), so they arrive formatted instead of as symbols.
 * ------------------------------------------------------------------ */

function marksFor(style: InkStyle): JSONContent["marks"] {
  const marks: NonNullable<JSONContent["marks"]> = [];
  if (style.bold) marks.push({ type: "bold" });
  if (style.underline) marks.push({ type: "underline" });
  if (style.marker >= 0) marks.push({ type: "marker", attrs: { color: MARKER_COLORS[style.marker].id } });
  if (style.size >= 0) marks.push({ type: "textSize", attrs: { size: TEXT_SIZES[style.size].id } });
  if (style.script) marks.push({ type: style.script > 0 ? "superscript" : "subscript" });
  return marks.length ? marks : undefined;
}

/** Inline nodes for one line written with **bold** / [u] / [marker] / [size] tags. */
function inlineNodes(line: string): JSONContent[] {
  const { plain, styles } = splitStyles(encodeStyles(line));
  const nodes: JSONContent[] = [];
  let i = 0;
  for (const ch of plain) {
    const style = styles[i++];
    const last = nodes[nodes.length - 1];
    if (last && last.attrs?.style === style) last.text += ch;
    else nodes.push({ type: "text", text: ch, attrs: { style } });
  }
  return nodes.map(({ text, attrs }) => ({ type: "text", text, marks: marksFor(attrs!.style as InkStyle) }));
}

const paragraph = (line: string): JSONContent => {
  const content = inlineNodes(line);
  return content.length ? { type: "paragraph", content } : { type: "paragraph" };
};

function tableNode(block: string[]): JSONContent {
  const header = block.length > 1 && TABLE_SEPARATOR.test(block[1].trim());
  const rows = block.filter((line) => !TABLE_SEPARATOR.test(line.trim())).map(parseCells);
  const cols = Math.max(1, ...rows.map((r) => r.length));
  return {
    type: "table",
    content: rows.map((cells, r) => ({
      type: "tableRow",
      content: Array.from({ length: cols }, (_, c) => ({
        type: header && r === 0 ? "tableHeader" : "tableCell",
        content: [paragraph(cells[c] ?? "")],
      })),
    })),
  };
}

/** A graph drawn from a description (see lib/plot). */
export function plotNode(spec: PlotSpec): JSONContent {
  return { type: "figure", attrs: { kind: "plot", plot: JSON.stringify(spec), src: "", aspect: PLOT_ASPECT, size: "medium", look: "ink" } };
}

/**
 * Plain or markdown text as editor blocks. Plotting code in a pasted chat
 * answer (matplotlib) becomes the graph it would draw, not lines of code.
 */
export function textToDoc(text: string): JSONContent {
  const raw = text.replace(/\r\n/g, "\n").split("\n");
  const code = findPlotCode(raw);
  if (code.length === 0) return textBlocks(text);
  const blocks: JSONContent[] = [];
  let at = 0;
  for (const { start, end, spec } of code) {
    if (start > at) blocks.push(...(textBlocks(raw.slice(at, start).join("\n")).content ?? []));
    blocks.push(plotNode(spec));
    at = end;
  }
  if (at < raw.length) blocks.push(...(textBlocks(raw.slice(at).join("\n")).content ?? []));
  return { type: "doc", content: blocks };
}

function textBlocks(text: string): JSONContent {
  const lines = normalizeContent(convertLatex(text)).replace(/\r\n/g, "\n").split("\n");
  const blocks: JSONContent[] = [];
  for (let i = 0; i < lines.length; ) {
    if (isTableLine(lines[i])) {
      const block: string[] = [];
      while (i < lines.length && isTableLine(lines[i])) block.push(lines[i++]);
      blocks.push(tableNode(block));
    } else {
      blocks.push(paragraph(lines[i++]));
    }
  }
  return { type: "doc", content: blocks.length ? blocks : [{ type: "paragraph" }] };
}
