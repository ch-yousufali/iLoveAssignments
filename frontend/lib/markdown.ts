/**
 * Turns text pasted from AI chats (ChatGPT, Claude, DeepSeek...) into what
 * the handwriting layout understands: plain lines, **bold**, and pipe tables
 * ("| a | b |" with an optional "| --- |" header separator).
 *
 * normalizeContent runs on every render, so it must be idempotent and safe
 * on ordinary text: it only rewrites unmistakable markdown constructs.
 */

/* ------------------------------------------------------------------ *
 * Tables in other shapes -> pipe tables
 * ------------------------------------------------------------------ */

// GFM separator with or without outer pipes: "|:---|---:|" or "--- | ---".
const SEPARATOR = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$|^\s*\|\s*:?-{3,}:?\s*\|\s*$/;
// Box-drawing borders (┌─┬─┐ ├─┼─┤ └─┴─┘, double-line too) and ASCII grids (+---+---+).
const BOX_BORDER = /^\s*[┌├└╔╠╚╒╞╘╓╟╙][─━═┬┼┴╤╪╧╦╬╩┯┿┷\s]*[┐┤┘╗╣╝╕╡╛╖╢╜]\s*$/;
const ASCII_BORDER = /^\s*\+[-=:+\s]*\+\s*$/;

const hasPipe = (line: string) => line.includes("|");
const isBorder = (line: string) => BOX_BORDER.test(line) || ASCII_BORDER.test(line);
const withOuterPipes = (line: string) => {
  let t = line.trim();
  if (!t.startsWith("|")) t = `| ${t}`;
  if (!t.endsWith("|") || t.endsWith("\\|")) t = `${t} |`;
  return t;
};
const separatorFor = (row: string) => {
  const cols = withOuterPipes(row).slice(1, -1).split("|").length;
  return `|${" --- |".repeat(cols)}`;
};

function normalizeTables(lines: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].replace(/[│║┃]/g, "|");

    // Box / ASCII grid tables: borders around pipe rows.
    if (isBorder(line) && i + 1 < lines.length && hasPipe(lines[i + 1].replace(/[│║┃]/g, "|"))) {
      const rows: string[] = [];
      let sawHeaderRule = false;
      let j = i;
      for (; j < lines.length; j += 1) {
        const l = lines[j].replace(/[│║┃]/g, "|");
        if (isBorder(l)) {
          // The first rule after the first row marks it as the header.
          if (rows.length === 1 && !sawHeaderRule) {
            rows.push(separatorFor(rows[0]));
            sawHeaderRule = true;
          }
          continue;
        }
        if (!hasPipe(l) || !l.trim()) break;
        rows.push(withOuterPipes(l));
      }
      out.push(...rows);
      i = j - 1;
      continue;
    }
    if (isBorder(line)) continue; // stray border line

    // GFM table written without outer pipes: header line, then separator.
    if (hasPipe(line) && i + 1 < lines.length && SEPARATOR.test(lines[i + 1])) {
      out.push(withOuterPipes(line), separatorFor(line));
      let j = i + 2;
      for (; j < lines.length && hasPipe(lines[j]) && lines[j].trim(); j += 1) out.push(withOuterPipes(lines[j]));
      i = j - 1;
      continue;
    }

    out.push(line);
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Markdown markers -> handwriting-friendly text
 * ------------------------------------------------------------------ */

function cleanInline(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1") // images -> alt text
    .replace(/\[([^\]]+)\]\((?:[^()\s]|\([^)]*\))+\)/g, "$1") // links -> text
    .replace(/`([^`\n]+)`/g, "$1") // inline code
    // *italic* / _italic_ (not **bold**, not "2 * 3 * 4"): no space just
    // inside the markers.
    .replace(/(^|[^*\w])\*(?!\*)(\S(?:[^*\n]*?\S)?)\*(?!\*)/g, "$1$2")
    .replace(/(^|[^_\w])_(?!_)(\S(?:[^_\n]*?\S)?)_(?!_)(?=$|[^_\w])/g, "$1$2");
}

export function normalizeContent(content: string): string {
  const lines = normalizeTables(content.replace(/\r\n/g, "\n").split("\n"));
  const out: string[] = [];
  for (const raw of lines) {
    let line = raw;
    if (/^\s*(```|~~~)/.test(line)) continue; // code fences
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push(""); // horizontal rule
      continue;
    }
    const heading = line.match(/^\s*#{1,6}\s+(.*?)\s*#*\s*$/);
    if (heading) {
      const text = heading[1].replace(/\*\*/g, "");
      line = text ? `**${text}**` : "";
    }
    line = line.replace(/^(\s*)>\s?/, "$1"); // blockquote
    line = line.replace(/^(\s*)[*+]\s+/, "$1- "); // "*" / "+" bullets -> "-"
    out.push(cleanInline(line));
  }
  return out.join("\n");
}

/* ------------------------------------------------------------------ *
 * Rich paste (a rendered table selected in a chat and copied)
 * ------------------------------------------------------------------ */

const BLOCKS = new Set(["P", "DIV", "SECTION", "ARTICLE", "UL", "OL", "PRE", "BLOCKQUOTE", "H1", "H2", "H3", "H4", "H5", "H6"]);

function cellText(el: Element): string {
  return (el.textContent ?? "").replace(/\s+/g, " ").replace(/\|/g, "/").trim();
}

function tableToPipes(table: HTMLTableElement): string {
  const rows = Array.from(table.rows).map((r) => Array.from(r.cells).map(cellText));
  if (rows.length === 0) return "";
  const cols = Math.max(...rows.map((r) => r.length));
  const line = (r: string[]) => `| ${Array.from({ length: cols }, (_, c) => r[c] ?? "").join(" | ")} |`;
  const hasTh = table.rows[0] && Array.from(table.rows[0].cells).some((c) => c.tagName === "TH");
  const body = rows.map(line);
  // Header: real <th> cells, or treat the first row as one (chats always do).
  if (hasTh || rows.length > 1) body.splice(1, 0, `|${" --- |".repeat(cols)}`);
  return body.join("\n");
}

/**
 * Converts copied HTML into editor text. Only worth it when the HTML holds a
 * table (plain text already covers everything else); returns null otherwise.
 */
export function htmlToContent(html: string): string | null {
  if (!/<table[\s>]/i.test(html)) return null;
  const doc = new DOMParser().parseFromString(html, "text/html");
  const parts: string[] = [];
  let line = "";
  const flush = () => {
    if (line.trim()) parts.push(line.trim());
    line = "";
  };
  const gap = () => {
    flush();
    if (parts.length && parts[parts.length - 1] !== "") parts.push("");
  };

  const walk = (node: Node, list: { ordered: boolean; n: number } | null) => {
    if (node.nodeType === Node.TEXT_NODE) {
      line += (node.textContent ?? "").replace(/\s+/g, " ");
      return;
    }
    if (!(node instanceof Element)) return;
    const tag = node.tagName;
    if (tag === "TABLE") {
      gap();
      parts.push(tableToPipes(node as HTMLTableElement), "");
      return;
    }
    if (tag === "BR") return flush();
    if (/^H[1-6]$/.test(tag)) {
      gap();
      parts.push(`**${cellText(node)}**`);
      return;
    }
    if (tag === "LI") {
      flush();
      line = list?.ordered ? `${(list.n += 1)}. ` : "- ";
      node.childNodes.forEach((c) => walk(c, list));
      return flush();
    }
    if (tag === "STRONG" || tag === "B") {
      const t = (node.textContent ?? "").trim();
      if (t) line += `**${t}**`;
      return;
    }
    const nextList = tag === "UL" || tag === "OL" ? { ordered: tag === "OL", n: 0 } : list;
    if (BLOCKS.has(tag)) gap();
    node.childNodes.forEach((c) => walk(c, nextList));
    if (BLOCKS.has(tag)) gap();
  };

  doc.body.childNodes.forEach((c) => walk(c, null));
  flush();
  return parts.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
