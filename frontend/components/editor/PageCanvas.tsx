"use client";

import { memo, useMemo } from "react";
import type { Page } from "@/lib/handwriting";
import {
  generateGlyphs,
  isFigureRow,
  isTableRow,
  MARKER_COLORS,
  markerStrokePx,
  mulberry32,
  PLAIN_STYLE,
  rowAlign,
  ruleAlignmentShift,
  sizeScale,
  splitStyles,
  TABLE_CELL_PAD,
  type InkStyle,
  type Row,
  type TableRow,
} from "@/lib/handwriting";
import { getFigure } from "@/lib/figures";
import { getHandwritingFont } from "@/lib/fonts";
import { FigureView } from "./FigureView";
import {
  baseFontSizePx,
  computeRuleYPositions,
  getInkColor,
  getPaperTemplate,
  type EditorSettings,
  type PageGeometry,
} from "@/lib/paper";

interface PageCanvasProps {
  page: Page;
  geometry: PageGeometry;
  settings: EditorSettings;
  contentSeed: number;
}

const RULE_COLOR = "rgba(120, 150, 190, 0.6)";
const GRID_COLOR = "rgba(150, 160, 180, 0.5)";
const DOT_COLOR = "rgba(130, 145, 170, 0.6)";
const MARGIN_COLOR = "#d1646a";
const DIVIDER_COLOR = "rgba(90, 114, 150, 0.85)";

/* ------------------------------------------------------------------ *
 * Background layer: full-page SVG ruling (separate from the text layer).
 * Every rule is an explicit horizontal segment at a whole-px y, so a line
 * never falls on a fraction and never vanishes at any zoom.
 * ------------------------------------------------------------------ */

function RuledSvg({ geometry, showMarginLine }: { geometry: PageGeometry; showMarginLine: boolean }) {
  const { width, height, ruleInset, marginLineX, contentTop, headerHeightPx } = geometry;
  const left = ruleInset;
  const right = width - ruleInset;

  const d = computeRuleYPositions(geometry)
    .map((y) => `M ${left} ${y} H ${right}`)
    .join(" ");

  // The red margin line starts below the header divider (never through the header).
  const marginTop = headerHeightPx > 0 ? contentTop : 0;

  return (
    <svg
      aria-hidden
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ position: "absolute", inset: 0 }}
    >
      <path
        d={d}
        fill="none"
        stroke={RULE_COLOR}
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
        shapeRendering="crispEdges"
      />
      {headerHeightPx > 0 && (
        <line
          x1={left}
          y1={contentTop}
          x2={right}
          y2={contentTop}
          stroke={DIVIDER_COLOR}
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
          shapeRendering="crispEdges"
        />
      )}
      {showMarginLine && (
        <line
          x1={marginLineX}
          y1={marginTop}
          x2={marginLineX}
          y2={height}
          stroke={MARGIN_COLOR}
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
          shapeRendering="crispEdges"
        />
      )}
    </svg>
  );
}

function GridSvg({ geometry }: { geometry: PageGeometry }) {
  const { width, height, gridSize, contentTop, headerHeightPx } = geometry;
  const top = headerHeightPx > 0 ? contentTop : 0;
  const segs: string[] = [];
  for (let x = 0; x <= width; x += gridSize) segs.push(`M ${x} ${top} V ${height}`);
  for (let y = top; y <= height; y += gridSize) segs.push(`M 0 ${y} H ${width}`);
  return (
    <svg aria-hidden width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0 }}>
      <path d={segs.join(" ")} fill="none" stroke={GRID_COLOR} strokeWidth={1} vectorEffect="non-scaling-stroke" shapeRendering="crispEdges" />
      {headerHeightPx > 0 && (
        <line x1={0} y1={contentTop} x2={width} y2={contentTop} stroke={DIVIDER_COLOR} strokeWidth={1.5} vectorEffect="non-scaling-stroke" shapeRendering="crispEdges" />
      )}
    </svg>
  );
}

function DotsSvg({ geometry }: { geometry: PageGeometry }) {
  const { width, height, gridSize, contentTop, headerHeightPx } = geometry;
  const top = headerHeightPx > 0 ? contentTop : 0;
  const dots: string[] = [];
  for (let x = 0; x <= width; x += gridSize) {
    for (let y = top; y <= height; y += gridSize) {
      dots.push(`M ${x} ${y} h 0.01`);
    }
  }
  return (
    <svg aria-hidden width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0 }}>
      <path d={dots.join(" ")} fill="none" stroke={DOT_COLOR} strokeWidth={1.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {headerHeightPx > 0 && (
        <line x1={0} y1={contentTop} x2={width} y2={contentTop} stroke={DIVIDER_COLOR} strokeWidth={1.5} vectorEffect="non-scaling-stroke" shapeRendering="crispEdges" />
      )}
    </svg>
  );
}

/* Original geometric-floral corner motif (no third-party artwork). */
function CornerFlourish({ cx, cy, color }: { cx: number; cy: number; color: string }) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <rect x={-7} y={-7} width={14} height={14} transform="rotate(45)" fill={color} />
      <circle cx={0} cy={-11} r={3.5} fill="none" stroke={color} strokeWidth={1.2} />
      <circle cx={11} cy={0} r={3.5} fill="none" stroke={color} strokeWidth={1.2} />
      <circle cx={0} cy={11} r={3.5} fill="none" stroke={color} strokeWidth={1.2} />
      <circle cx={-11} cy={0} r={3.5} fill="none" stroke={color} strokeWidth={1.2} />
    </g>
  );
}

function NotebookBorder({ width, height }: { width: number; height: number }) {
  const color = "#9a7b4f";
  return (
    <svg aria-hidden width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0 }}>
      <rect x={26} y={26} width={width - 52} height={height - 52} fill="none" stroke={color} strokeWidth={1.2} />
      <rect x={38} y={38} width={width - 76} height={height - 76} fill="none" stroke={color} strokeWidth={0.5} opacity={0.7} />
      <CornerFlourish cx={26} cy={26} color={color} />
      <CornerFlourish cx={width - 26} cy={26} color={color} />
      <CornerFlourish cx={26} cy={height - 26} color={color} />
      <CornerFlourish cx={width - 26} cy={height - 26} color={color} />
    </svg>
  );
}

/* ------------------------------------------------------------------ *
 * Text layer: each wrapped line is one row, baseline on the rule below it.
 * ------------------------------------------------------------------ */

function HandwrittenLine({
  text,
  left,
  top,
  width,
  lineHeight,
  fontSize,
  baselineShift,
  letterSpacing,
  wordSpacing,
  color,
  fontStack,
  naturalVariation,
  seed,
}: {
  text: string;
  left: number;
  top: number;
  width: number;
  lineHeight: number;
  fontSize: number;
  baselineShift: number;
  letterSpacing: number;
  wordSpacing: number;
  color: string;
  fontStack: string;
  naturalVariation: boolean;
  seed: number;
}) {
  const { plain, styles } = useMemo(() => splitStyles(text), [text]);
  const glyphs = useMemo(
    () => (naturalVariation ? generateGlyphs(plain, seed, 1) : null),
    [plain, seed, naturalVariation],
  );

  // CSS for one style run. Widths must match makeMeasurer in lib/handwriting.
  const styleCss = (style: InkStyle): React.CSSProperties | undefined => {
    if (style === PLAIN_STYLE) return undefined;
    const size = fontSize * sizeScale(style);
    const css: React.CSSProperties = {};
    // line-height 0: bigger or smaller text keeps the row's baseline, so it
    // still sits on the rule (tall text writes up into the row above).
    if (style.size >= 0 || style.script) Object.assign(css, { fontSize: `${size}px`, lineHeight: 0 });
    // Raised / lowered: smaller, moved off the line (relative, so the
    // per-letter transforms of natural variation still apply).
    if (style.script) Object.assign(css, { position: "relative", top: `${style.script > 0 ? -fontSize * 0.42 : fontSize * 0.16}px` });
    if (style.marker >= 0) {
      // Felt-tip marker: solid, even ink and a broad stroke. The stroke is
      // added to the letter spacing so thick letters do not run together.
      const ink = MARKER_COLORS[style.marker].value;
      const stroke = markerStrokePx(size) * (style.bold ? 1.3 : 1);
      Object.assign(css, {
        color: ink,
        opacity: 1,
        WebkitTextStroke: `${stroke}px ${ink}`,
        letterSpacing: `${letterSpacing + markerStrokePx(size)}px`,
        textShadow: `0 0 ${stroke * 0.4}px ${ink}`,
      });
    } else if (style.bold) {
      // Bold = heavier pen pressure: a thin stroke in the ink color thickens
      // every glyph without changing its advance width, so wrapping stays exact.
      css.WebkitTextStroke = `${Math.max(0.5, size * 0.035)}px ${color}`;
    }
    if (style.underline) {
      // A pen line just under the letters, in their ink (currentColor).
      Object.assign(css, {
        textDecoration: "underline",
        textDecorationThickness: `${Math.max(1, size * (style.marker >= 0 ? 0.08 : 0.05))}px`,
        textUnderlineOffset: `${size * 0.12}px`,
        textDecorationSkipInk: "none",
      });
    }
    return css;
  };

  // Without per-glyph variation, render consecutive runs of the same style.
  const runs: { text: string; style: InkStyle }[] = [];
  if (!glyphs) {
    Array.from(plain).forEach((ch, i) => {
      const last = runs[runs.length - 1];
      if (last && last.style === styles[i]) last.text += ch;
      else runs.push({ text: ch, style: styles[i] });
    });
  }

  return (
    <div
      style={{
        position: "absolute",
        left: `${left}px`,
        top: `${top}px`,
        width: `${width}px`,
        height: `${lineHeight}px`,
        lineHeight: `${lineHeight}px`,
        fontSize: `${fontSize}px`,
        letterSpacing: `${letterSpacing}px`,
        wordSpacing: `${wordSpacing}px`,
        color,
        fontFamily: fontStack,
        whiteSpace: "pre",
        textAlign: rowAlign(text),
        overflowWrap: "anywhere",
        transform: `translateY(${baselineShift}px)`,
        transformOrigin: "top left",
      }}
    >
      {glyphs
        ? glyphs.map((g, i) => (
            <span
              key={i}
              style={{
                display: "inline-block",
                transform: `rotate(${g.rotate}deg) translateY(${g.y}px)`,
                opacity: g.alpha,
                ...styleCss(styles[i]),
              }}
            >
              {g.char}
            </span>
          ))
        : runs.map((run, i) => (
            <span key={i} style={styleCss(run.style)}>
              {run.text}
            </span>
          ))}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Tables: hand-drawn borders around the cells.
 * Borders sit on the ruled lines (row edges), so cell text rests on them
 * like on any rule. Each stroke bows slightly, seeded by its position, so
 * it looks drawn by hand yet never changes between renders.
 * ------------------------------------------------------------------ */

function sketchSegment(x1: number, y1: number, x2: number, y2: number): string {
  const rand = mulberry32(Math.round(x1 * 7 + y1 * 13 + x2 * 17 + y2 * 19));
  const j = () => (rand() - 0.5) * 1.2; // endpoint wobble, px
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const bow = (rand() - 0.5) * Math.min(3, len * 0.01); // gentle curve, px
  const mx = (x1 + x2) / 2 - ((y2 - y1) / len) * bow;
  const my = (y1 + y2) / 2 + ((x2 - x1) / len) * bow;
  return `M ${x1 + j()} ${y1 + j()} Q ${mx} ${my} ${x2 + j()} ${y2 + j()}`;
}

function TableBorders({
  lines,
  geometry,
  color,
}: {
  lines: Row[];
  geometry: PageGeometry;
  color: string;
}) {
  const { contentLeft: left, contentTop, lineHeight: L, width, height } = geometry;
  const paths: string[] = [];

  // Group consecutive lines of the same table on this page.
  let i = 0;
  while (i < lines.length) {
    const first = lines[i];
    if (!isTableRow(first)) {
      i += 1;
      continue;
    }
    let j = i;
    while (j + 1 < lines.length && isTableRow(lines[j + 1]) && (lines[j + 1] as TableRow).tableId === first.tableId) j += 1;

    const top = contentTop + i * L;
    const bottom = contentTop + (j + 1) * L;
    const right = left + first.colX[first.colX.length - 1] + first.colW[first.colW.length - 1];

    // Horizontal borders: above each table row, below the last; a table cut
    // by a page break is closed at the page edge as well.
    for (let k = i; k <= j; k += 1) {
      const row = lines[k] as TableRow;
      const y = contentTop + k * L;
      if (row.top || k === i) paths.push(sketchSegment(left, y, right, y));
    }
    paths.push(sketchSegment(left, bottom, right, bottom));

    // Vertical borders: column edges, the full height of the group.
    for (const x of [...first.colX, right - left]) paths.push(sketchSegment(left + x, top, left + x, bottom));

    i = j + 1;
  }

  if (paths.length === 0) return null;
  return (
    <svg aria-hidden width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0 }}>
      <path d={paths.join(" ")} fill="none" stroke={color} strokeWidth={1.4} strokeLinecap="round" opacity={0.85} />
    </svg>
  );
}

function PageCanvasImpl({ page, geometry, settings, contentSeed }: PageCanvasProps) {
  const font = getHandwritingFont(settings.fontId);
  const ink = getInkColor(settings.inkColorId, settings.customInk);
  const template = getPaperTemplate(settings.paperStyle);

  const fontSize = baseFontSizePx(geometry.lineHeight, font.sizeRatio, settings.textSize);

  // Rest the letters on the rule (row bottom) with a slight sink, from
  // measured metrics rather than the font's declared ones (see lib/handwriting).
  // Not memoized: the lookup is cached in lib/handwriting, and that cache is
  // reset when a font finishes loading, so this must re-read it each render.
  const baselineShift = ruleAlignmentShift(font.stack, fontSize, geometry.lineHeight) + font.baselineOffset;

  const isRuled =
    template.id === "ruled" || template.id === "ruled-margin" || template.border;

  return (
    <div
      className="page"
      style={{
        position: "relative",
        width: `${geometry.width}px`,
        height: `${geometry.height}px`,
        background: "#ffffff",
        printColorAdjust: "exact",
        WebkitPrintColorAdjust: "exact",
      }}
    >
      {isRuled && <RuledSvg geometry={geometry} showMarginLine={template.showMarginLine} />}
      {template.id === "squared" && <GridSvg geometry={geometry} />}
      {template.id === "dotted" && <DotsSvg geometry={geometry} />}
      {template.border && <NotebookBorder width={geometry.width} height={geometry.height} />}

      <TableBorders lines={page.lines} geometry={geometry} color={ink.value} />

      {page.lines.map((row, rowIndex) => {
        const top = geometry.contentTop + rowIndex * geometry.lineHeight;
        const seed = (contentSeed ^ ((page.index + 1) * 2654435761)) + rowIndex * 40503;
        const shared = {
          top,
          lineHeight: geometry.lineHeight,
          fontSize,
          baselineShift,
          letterSpacing: settings.letterSpacing,
          wordSpacing: settings.wordSpacing,
          color: ink.value,
          fontStack: font.stack,
          naturalVariation: settings.naturalVariation,
        };

        if (isFigureRow(row)) {
          const figure = getFigure(row.key);
          // Drawn once, from its first row, over all the lines it takes up.
          if (!figure || (row.part > 0 && rowIndex > 0)) return null;
          const pad = geometry.lineHeight * 0.3;
          const height = (row.rows - row.part) * geometry.lineHeight - 2 * pad;
          return (
            <div
              key={rowIndex}
              style={{
                position: "absolute",
                top: top + pad,
                left: geometry.contentLeft + (geometry.contentWidth - row.width) / 2,
                width: row.width,
                height,
              }}
            >
              <FigureView figure={figure} width={row.width} height={height} ink={ink.value} fontStack={font.stack} fontSize={fontSize} seed={seed} />
            </div>
          );
        }

        if (isTableRow(row)) {
          return row.cells.map((cell, c) =>
            splitStyles(cell).plain === "" ? null : (
              <HandwrittenLine
                key={`${rowIndex}-${c}`}
                {...shared}
                text={cell}
                left={geometry.contentLeft + row.colX[c] + TABLE_CELL_PAD}
                width={row.colW[c] - 2 * TABLE_CELL_PAD}
                seed={seed + c * 7919}
              />
            ),
          );
        }

        return splitStyles(row).plain === "" ? null : (
          <HandwrittenLine
            key={rowIndex}
            {...shared}
            text={row}
            left={geometry.contentLeft}
            width={geometry.contentWidth}
            seed={seed}
          />
        );
      })}
    </div>
  );
}

const PageCanvas = memo(PageCanvasImpl);
PageCanvas.displayName = "PageCanvas";

export { PageCanvas };
