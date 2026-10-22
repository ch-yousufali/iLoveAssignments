export const MM_TO_PX = 96 / 25.4;

/* ------------------------------------------------------------------ *
 * Page formats
 * Screen layout uses whole CSS px at 96 dpi. mm is kept only for the
 * @page print size so the printed sheet matches the physical paper.
 * ------------------------------------------------------------------ */

export interface PageFormat {
  id: string;
  label: string;
  short: string;
  widthPx: number;
  heightPx: number;
  widthMm: number;
  heightMm: number;
}

export const PAGE_FORMATS: PageFormat[] = [
  { id: "a4-portrait", label: "A4 Portrait", short: "A4", widthPx: 794, heightPx: 1123, widthMm: 210, heightMm: 297 },
  { id: "a4-landscape", label: "A4 Landscape", short: "A4", widthPx: 1123, heightPx: 794, widthMm: 297, heightMm: 210 },
  { id: "letter-portrait", label: "Letter Portrait", short: "Letter", widthPx: 816, heightPx: 1056, widthMm: 216, heightMm: 279 },
  { id: "letter-landscape", label: "Letter Landscape", short: "Letter", widthPx: 1056, heightPx: 816, widthMm: 279, heightMm: 216 },
  { id: "a5-portrait", label: "A5 Portrait", short: "A5", widthPx: 559, heightPx: 794, widthMm: 148, heightMm: 210 },
  { id: "legal-portrait", label: "Legal Portrait", short: "Legal", widthPx: 816, heightPx: 1344, widthMm: 216, heightMm: 356 },
  { id: "foolscap-portrait", label: "Foolscap Portrait", short: "Foolscap", widthPx: 768, heightPx: 1248, widthMm: 203, heightMm: 330 },
];

/* ------------------------------------------------------------------ *
 * Paper templates
 * Config values that describe physical placement (margins, the ruled
 * margin line, the gap after it) are in mm; they are converted to whole
 * px in computeGeometry so rows never land on fractions.
 * ------------------------------------------------------------------ */

export interface Margin {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export type PaperTemplateId = "ruled" | "ruled-margin" | "squared" | "dotted" | "plain" | "bordered";

export interface PaperTemplate {
  id: PaperTemplateId;
  label: string;
  description: string;
  defaultLineHeight: number; // mm: ruling gap AND text row height
  margin: Margin; // mm: text area (for ruled-margin, left is ignored)
  gridSize: number; // mm: squared/dotted cell size
  showMarginLine: boolean; // red vertical margin line
  border: boolean; // decorative notebook border
  headerSpace: boolean; // blank header zone (exam-sheet top) with divider
  marginLineX?: number; // mm: x of the red margin line (ruled-margin)
  marginLineGap?: number; // mm: gap between margin line and text (ruled-margin)
  ruleInset?: number; // mm: inner border inset for ruled lines (bordered)
}

export const PAPER_TEMPLATES: PaperTemplate[] = [
  {
    id: "ruled",
    label: "Ruled",
    description: "College ruled lines",
    defaultLineHeight: 8,
    margin: { top: 18, right: 16, bottom: 18, left: 20 },
    gridSize: 5,
    showMarginLine: false,
    border: false,
    headerSpace: true,
  },
  {
    id: "ruled-margin",
    label: "Ruled + margin",
    description: "Ruled with a red margin line",
    defaultLineHeight: 8,
    margin: { top: 18, right: 16, bottom: 18, left: 20 },
    gridSize: 5,
    showMarginLine: true,
    border: false,
    headerSpace: true,
    marginLineX: 27,
    marginLineGap: 5,
  },
  {
    id: "squared",
    label: "Squared",
    description: "5 mm graph paper",
    defaultLineHeight: 10,
    margin: { top: 18, right: 16, bottom: 18, left: 20 },
    gridSize: 5,
    showMarginLine: false,
    border: false,
    headerSpace: true,
  },
  {
    id: "dotted",
    label: "Dotted",
    description: "5 mm dot grid",
    defaultLineHeight: 10,
    margin: { top: 18, right: 16, bottom: 18, left: 20 },
    gridSize: 5,
    showMarginLine: false,
    border: false,
    headerSpace: false,
  },
  {
    id: "plain",
    label: "Plain",
    description: "Blank paper",
    defaultLineHeight: 8,
    margin: { top: 18, right: 16, bottom: 18, left: 20 },
    gridSize: 5,
    showMarginLine: false,
    border: false,
    headerSpace: false,
  },
  {
    id: "bordered",
    label: "Bordered notebook",
    description: "Decorative border with ruled lines",
    defaultLineHeight: 8,
    margin: { top: 15, right: 15, bottom: 15, left: 15 },
    gridSize: 5,
    showMarginLine: false,
    border: true,
    headerSpace: false,
    ruleInset: 10,
  },
];

export interface InkColor {
  id: string;
  label: string;
  value: string;
}

export const INK_COLORS: InkColor[] = [
  { id: "classic-blue", label: "Classic Blue", value: "#1e3a8a" },
  { id: "blue", label: "Royal Blue", value: "#1d4ed8" },
  { id: "blue-black", label: "Blue Black", value: "#24304a" },
  { id: "black", label: "Black", value: "#1f2430" },
  { id: "gray", label: "Graphite", value: "#4b5563" },
  { id: "red", label: "Red", value: "#b91c1c" },
  { id: "green", label: "Green", value: "#15803d" },
  { id: "purple", label: "Purple", value: "#6d28d9" },
  // Common fountain / gel pen inks.
  { id: "navy", label: "Navy Gel", value: "#1b2a5c" },
  { id: "turquoise", label: "Turquoise", value: "#0e7490" },
  { id: "teal", label: "Teal", value: "#0f766e" },
  { id: "dark-green", label: "Forest Green", value: "#166534" },
  { id: "sepia", label: "Sepia", value: "#704214" },
  { id: "brown", label: "Brown", value: "#5b3a29" },
  { id: "burgundy", label: "Burgundy", value: "#7f1d1d" },
  { id: "violet", label: "Violet", value: "#5b21b6" },
  { id: "magenta", label: "Magenta", value: "#a21caf" },
  { id: "pink", label: "Pink", value: "#be185d" },
  { id: "orange", label: "Orange", value: "#c2410c" },
];

/** Id used when the user picks their own color (stored in customInk). */
export const CUSTOM_INK_ID = "custom";

/* ------------------------------------------------------------------ *
 * Settings
 * ------------------------------------------------------------------ */

export interface EditorSettings {
  fontId: string;
  lineHeight: number; // mm: ruling gap AND text row height (snapped to whole px)
  textSize: number; // %: handwriting size within the ruling gap (100 = fitted)
  letterSpacing: number; // px
  wordSpacing: number; // px
  paperStyle: PaperTemplateId;
  inkColorId: string;
  customInk: string; // hex, used when inkColorId === CUSTOM_INK_ID
  formatId: string;
  naturalVariation: boolean;
  headerRows: number; // blank header rows (0 = no header)
}

export const DEFAULT_SETTINGS: EditorSettings = {
  fontId: "font-001",
  lineHeight: 8,
  textSize: 100,
  letterSpacing: 0.2,
  wordSpacing: 0.6,
  paperStyle: "ruled",
  inkColorId: "classic-blue",
  customInk: "#1e3a8a",
  formatId: "a4-portrait",
  naturalVariation: true,
  headerRows: 2,
};

/** Handwriting size (px): fitted to the ruling gap, then scaled by Text size. */
export function baseFontSizePx(lineHeightPx: number, sizeRatio: number, textSize: number): number {
  return lineHeightPx * sizeRatio * (textSize / 100);
}

export function getPageFormat(id: string): PageFormat {
  return PAGE_FORMATS.find((f) => f.id === id) ?? PAGE_FORMATS[0];
}

export function getPaperTemplate(id: string): PaperTemplate {
  return PAPER_TEMPLATES.find((p) => p.id === id) ?? PAPER_TEMPLATES[0];
}

export function getInkColor(id: string, customInk?: string): InkColor {
  if (id === CUSTOM_INK_ID && customInk) return { id, label: "Custom", value: customInk };
  return INK_COLORS.find((c) => c.id === id) ?? INK_COLORS[0];
}

/* ------------------------------------------------------------------ *
 * Geometry (all whole px)
 * ------------------------------------------------------------------ */

export interface PageGeometry {
  width: number; // px
  height: number; // px
  marginTop: number;
  marginRight: number;
  marginBottom: number;
  marginLeft: number;
  contentLeft: number; // px
  contentTop: number; // px
  contentWidth: number; // px
  contentHeight: number; // px
  lineHeight: number; // px (whole)
  gridSize: number; // px (whole)
  linesPerPage: number;
  ruleInset: number; // px: ruled lines inset for bordered (0 = full page)
  marginLineX: number; // px: red margin line x (0 = none)
  headerHeightPx: number; // px: blank header zone height (0 = none)
}

function snapToMultiple(value: number, unit: number): number {
  if (unit <= 0) return value;
  return Math.round(value / unit) * unit;
}

export function computeGeometry(settings: EditorSettings): PageGeometry {
  const format = getPageFormat(settings.formatId);
  const template = getPaperTemplate(settings.paperStyle);

  const px = (mm: number) => Math.max(1, Math.round(mm * MM_TO_PX));

  const width = format.widthPx;
  const height = format.heightPx;

  const lineHeight = px(settings.lineHeight);
  const gridSize = px(template.gridSize);

  const marginTop = px(template.margin.top);
  const marginRight = px(template.margin.right);
  const marginBottom = px(template.margin.bottom);
  const marginLeft = px(template.margin.left);

  // Ruled + margin: text begins to the right of the red margin line + gap.
  let contentLeft = marginLeft;
  if (template.showMarginLine) {
    const lineX = px(template.marginLineX ?? 27);
    const gap = px(template.marginLineGap ?? 5);
    contentLeft = lineX + gap;
  }

  // Blank header space (in rows), e.g. exam-sheet top area. Whole-px by
  // construction since it is a whole number of lineHeight rows.
  const headerHeightPx = (template.headerSpace ? settings.headerRows : 0) * lineHeight;

  let contentTop = marginTop + headerHeightPx;

  // Squared/dotted: snap the text origin to the grid so baselines land on
  // grid lines (lineHeight is 2 cells, so a grid-aligned top keeps rows aligned).
  if (template.id === "squared" || template.id === "dotted") {
    contentTop = snapToMultiple(contentTop, gridSize);
    contentLeft = snapToMultiple(contentLeft, gridSize);
  }

  const contentWidth = width - contentLeft - marginRight;
  const contentHeight = height - marginTop - marginBottom - headerHeightPx;

  const linesPerPage = Math.max(1, Math.floor(contentHeight / lineHeight));

  const ruleInset = template.border ? px(template.ruleInset ?? 10) : 0;
  const marginLineX = template.showMarginLine ? px(template.marginLineX ?? 27) : 0;

  return {
    width,
    height,
    marginTop,
    marginRight,
    marginBottom,
    marginLeft,
    contentLeft,
    contentTop,
    contentWidth,
    contentHeight,
    lineHeight,
    gridSize,
    linesPerPage,
    ruleInset,
    marginLineX,
    headerHeightPx,
  };
}

/**
 * y positions of every horizontal rule, whole px and evenly spaced, anchored so
 * each text baseline (contentTop + (i+1)*lineHeight) lands exactly on a rule.
 * Rules extend above the first text row into the top margin and down to the
 * bottom, so the ruling is a full-page background layer.
 */
export function computeRuleYPositions(geometry: PageGeometry): number[] {
  const { contentTop, lineHeight, height, ruleInset, headerHeightPx } = geometry;
  const bottomLimit = height - ruleInset;

  const ys: number[] = [];
  if (headerHeightPx > 0) {
    // Header on: the zone above contentTop is blank; rules start just below
    // the divider (contentTop) so the first text baseline lands on the first rule.
    for (let y = contentTop + lineHeight; y <= bottomLimit; y += lineHeight) ys.push(y);
  } else {
    // Header off: full-page ruling; walk up into the top margin, then down.
    const topLimit = ruleInset;
    for (let y = contentTop + lineHeight; y >= topLimit; y -= lineHeight) ys.push(y);
    ys.reverse();
    for (let y = contentTop + 2 * lineHeight; y <= bottomLimit; y += lineHeight) ys.push(y);
  }
  return ys;
}
