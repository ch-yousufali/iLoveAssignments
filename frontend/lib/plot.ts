/**
 * Graphs drawn by hand: a graph is a small description (equations to plot,
 * points to mark, axis labels) that the page draws in the student's ink and
 * handwriting. This module reads equations as students and AI chats write
 * them ("y = 2x² − 3", "sin x", Python's "np.sin(x)**2"), works out sensible
 * axes, and finds graphs in pasted text (matplotlib code, "y = ..." lines,
 * tables of values).
 *
 * Nothing here runs user text as code: equations are parsed into a small
 * tree and evaluated by hand.
 */

/* ------------------------------------------------------------------ *
 * Graph description
 * ------------------------------------------------------------------ */

export type Join = "none" | "straight" | "smooth" | "fit";

export type Series =
  | { type: "function"; expr: string; label?: string }
  | { type: "points"; points: [number, number][]; join: Join; label?: string };

export interface PlotSpec {
  title: string;
  xLabel: string;
  yLabel: string;
  grid: boolean;
  /** x range for equations; points decide their own range when omitted. */
  xMin?: number;
  xMax?: number;
  series: Series[];
}

export const EMPTY_PLOT: PlotSpec = { title: "", xLabel: "x", yLabel: "y", grid: false, series: [] };

/* ------------------------------------------------------------------ *
 * Equations: text -> tree -> numbers
 * ------------------------------------------------------------------ */

type Node =
  | { k: "num"; v: number }
  | { k: "var"; name: string }
  | { k: "neg"; a: Node }
  | { k: "bin"; op: "+" | "-" | "*" | "/" | "^"; a: Node; b: Node }
  | { k: "call"; fn: string; args: Node[] }
  | { k: "fact"; a: Node };

const FUNCS: Record<string, (...a: number[]) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan,
  asin: Math.asin, acos: Math.acos, atan: Math.atan, arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  sec: (x) => 1 / Math.cos(x), csc: (x) => 1 / Math.sin(x), cosec: (x) => 1 / Math.sin(x), cot: (x) => 1 / Math.tan(x),
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp,
  ln: Math.log, log: Math.log10, log10: Math.log10, log2: Math.log2,
  floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign,
  min: Math.min, max: Math.max, pow: Math.pow, atan2: Math.atan2,
};

const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI };

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-", "⁺": "+", "ⁿ": "n",
};

/** Writing as students and chats type it -> the parser's plain syntax. */
function normalizeExpr(text: string): string {
  return text
    .replace(/\*\*/g, "^")
    .replace(/\b(?:np|numpy|math|sp|sympy)\./g, "")
    .replace(/[×·∙⋅]/g, "*")
    .replace(/÷/g, "/")
    .replace(/[−–—]/g, "-")
    .replace(/π/g, " pi ")
    .replace(/√/g, " sqrt ")
    .replace(/∛/g, " cbrt ")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ⁿ]+/g, (m) => `^(${Array.from(m).map((c) => SUPERSCRIPT_DIGITS[c]).join("")})`)
    .replace(/\|([^|]+)\|/g, " abs($1) ");
}

type Token = { t: "num"; v: number } | { t: "id"; v: string } | { t: "op"; v: string };

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  const re = /^\s*(?:(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+)|([A-Za-zα-ωΑ-Ω_][A-Za-z0-9α-ωΑ-Ω_]*)|(\S))/;
  const end = src.trimEnd().length;
  let pos = 0;
  while (pos < end) {
    const m = re.exec(src.slice(pos));
    if (!m || m[0] === "") throw new Error("bad input");
    pos += m[0].length;
    if (m[1] !== undefined) tokens.push({ t: "num", v: parseFloat(m[1]) });
    else if (m[2] !== undefined) tokens.push({ t: "id", v: m[2] });
    else if (m[3] !== undefined) tokens.push({ t: "op", v: m[3] });
  }
  return tokens;
}

class ExprParser {
  private i = 0;
  constructor(private readonly tokens: Token[], private readonly known: Set<string>) {}

  parse(): Node {
    const node = this.sum();
    if (this.i < this.tokens.length) throw new Error("unexpected input");
    return node;
  }

  private peek(): Token | undefined {
    return this.tokens[this.i];
  }

  private isOp(v: string): boolean {
    const t = this.peek();
    return t !== undefined && t.t === "op" && t.v === v;
  }

  private sum(): Node {
    let node = this.product();
    while (this.isOp("+") || this.isOp("-")) {
      const op = (this.tokens[this.i++] as { v: "+" | "-" }).v;
      node = { k: "bin", op, a: node, b: this.product() };
    }
    return node;
  }

  /** Starts a factor, so "2x", "3(x+1)" and "x sin x" multiply. */
  private startsFactor(): boolean {
    const t = this.peek();
    return t !== undefined && (t.t === "num" || t.t === "id" || (t.t === "op" && t.v === "("));
  }

  private product(): Node {
    let node = this.unary();
    for (;;) {
      if (this.isOp("*") || this.isOp("/")) {
        const op = (this.tokens[this.i++] as { v: "*" | "/" }).v;
        node = { k: "bin", op, a: node, b: this.unary() };
      } else if (this.startsFactor()) {
        node = { k: "bin", op: "*", a: node, b: this.power() };
      } else return node;
    }
  }

  private unary(): Node {
    if (this.isOp("-")) {
      this.i += 1;
      return { k: "neg", a: this.unary() };
    }
    if (this.isOp("+")) {
      this.i += 1;
      return this.unary();
    }
    return this.power();
  }

  private power(): Node {
    let base = this.primary();
    while (this.isOp("!")) {
      this.i += 1;
      base = { k: "fact", a: base };
    }
    if (this.isOp("^")) {
      this.i += 1;
      return { k: "bin", op: "^", a: base, b: this.unary() };
    }
    return base;
  }

  private primary(): Node {
    const t = this.tokens[this.i++];
    if (!t) throw new Error("unexpected end");
    if (t.t === "num") return { k: "num", v: t.v };
    if (t.t === "op") {
      if (t.v === "(" || t.v === "[") {
        const node = this.sum();
        if (!this.isOp(t.v === "(" ? ")" : "]")) throw new Error("missing )");
        this.i += 1;
        return node;
      }
      throw new Error(`unexpected ${t.v}`);
    }
    const name = t.v;
    if (name in FUNCS) {
      // "sin(x)", "sin x", "sin^2 x" (= (sin x)²), "sqrt 2x".
      let exponent: Node | null = null;
      if (this.isOp("^")) {
        this.i += 1;
        exponent = this.primary();
      }
      let args: Node[];
      if (this.isOp("(")) {
        this.i += 1;
        args = [this.sum()];
        while (this.isOp(",")) {
          this.i += 1;
          args.push(this.sum());
        }
        if (!this.isOp(")")) throw new Error("missing )");
        this.i += 1;
      } else {
        args = [this.power()];
      }
      const call: Node = { k: "call", fn: name, args };
      return exponent ? { k: "bin", op: "^", a: call, b: exponent } : call;
    }
    if (name in CONSTS || this.known.has(name) || name.length === 1 || /^[α-ωΑ-Ω]$/.test(name)) return { k: "var", name };
    // "xy", "ax": letters written next to each other multiply.
    if (/^[A-Za-z]+$/.test(name)) {
      return Array.from(name)
        .map((c): Node => ({ k: "var", name: c }))
        .reduce((a, b) => ({ k: "bin", op: "*", a, b }));
    }
    return { k: "var", name };
  }
}

function factorial(n: number): number {
  if (n < 0 || n > 170 || !Number.isInteger(n)) return NaN;
  let r = 1;
  for (let k = 2; k <= n; k += 1) r *= k;
  return r;
}

function evaluate(node: Node, env: Record<string, number>): number {
  switch (node.k) {
    case "num":
      return node.v;
    case "var":
      return node.name in env ? env[node.name] : node.name in CONSTS ? CONSTS[node.name] : NaN;
    case "neg":
      return -evaluate(node.a, env);
    case "fact":
      return factorial(evaluate(node.a, env));
    case "call":
      return FUNCS[node.fn](...node.args.map((a) => evaluate(a, env)));
    case "bin": {
      const a = evaluate(node.a, env);
      const b = evaluate(node.b, env);
      switch (node.op) {
        case "+": return a + b;
        case "-": return a - b;
        case "*": return a * b;
        case "/": return a / b;
        case "^": return a < 0 && !Number.isInteger(b) ? cubeLikeRoot(a, b) : Math.pow(a, b);
      }
    }
  }
}

/** x^(1/3) of a negative x, as written by hand: ∛(−8) = −2. */
function cubeLikeRoot(a: number, b: number): number {
  const inv = 1 / b;
  return Number.isInteger(Math.round(inv)) && Math.abs(inv - Math.round(inv)) < 1e-9 && Math.round(inv) % 2 === 1
    ? -Math.pow(-a, b)
    : NaN;
}

function freeVars(node: Node, out: Set<string>): Set<string> {
  if (node.k === "var" && !(node.name in CONSTS)) out.add(node.name);
  if (node.k === "neg" || node.k === "fact") freeVars(node.a, out);
  if (node.k === "bin") {
    freeVars(node.a, out);
    freeVars(node.b, out);
  }
  if (node.k === "call") node.args.forEach((a) => freeVars(a, out));
  return out;
}

export interface Equation {
  /** f(x); NaN where it is undefined. */
  f: (x: number) => number;
  /** The variable on the horizontal axis (x, t, θ...). */
  variable: string;
  /** What the equation names: "y" in "y = ...", "" if nothing. */
  name: string;
  /** Uses trig functions: plotted over −2π..2π by default. */
  trig: boolean;
  /** Only defined for x > 0 or x ≥ 0 (log, √): plotted from 0. */
  positive: boolean;
}

const LEFT_SIDE = /^\s*([A-Za-zα-ωΑ-Ω]\w*)\s*(?:\(\s*([A-Za-zα-ωΑ-Ω]\w*)\s*\))?\s*=(?!=)/;

/**
 * Reads one equation: "y = x^2", "f(x) = sin x", "v(t) = 3t + 2", or just
 * the right-hand side. `env` holds known constants (from pasted code).
 * Returns null if it is not something that can be plotted.
 */
export function parseEquation(text: string, env: Record<string, number> = {}): Equation | null {
  let src = normalizeExpr(text.trim().replace(/[.;,]+$/, ""));
  let name = "";
  let declared = "";
  const lhs = LEFT_SIDE.exec(src);
  if (lhs) {
    name = lhs[1];
    declared = lhs[2] ?? "";
    src = src.slice(lhs[0].length);
  }
  if (!src.trim() || src.includes("=")) return null;
  let node: Node;
  try {
    node = new ExprParser(tokenize(src), new Set(Object.keys(env))).parse();
  } catch {
    return null;
  }
  const vars = Array.from(freeVars(node, new Set())).filter((v) => !(v in env));
  if (vars.length > 1) return null;
  const variable = declared || vars[0] || "x";
  if (vars.length === 1 && declared && vars[0] !== declared) return null;
  if (name && name === variable) return null; // "x = 3" is not a curve
  const f = (x: number) => {
    try {
      const y = evaluate(node, { ...env, [variable]: x });
      return Number.isFinite(y) ? y : NaN;
    } catch {
      return NaN;
    }
  };
  const fns = JSON.stringify(node);
  return {
    f,
    variable,
    name,
    trig: /"fn":"(?:sin|cos|tan|sec|csc|cosec|cot)"/.test(fns),
    positive: /"fn":"(?:ln|log|log10|log2|sqrt)"/.test(fns),
  };
}

/** Equation text as written on paper: x^2 -> x², 2*x -> 2x, sqrt -> √. */
export function prettyEquation(text: string): string {
  const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻", n: "ⁿ" };
  return text
    .replace(/\*\*/g, "^")
    .replace(/\b(?:np|numpy|math)\./g, "")
    .replace(/\^\(?(-?\d+|n)\)?/g, (_, p: string) => Array.from(p).map((c) => SUP[c] ?? c).join(""))
    .replace(/(\d)\s*\*\s*(?=[A-Za-z(])/g, "$1")
    .replace(/\s*\*\s*/g, "·")
    .replace(/\bsqrt\b\s*/g, "√")
    .replace(/\bpi\b/g, "π")
    .replace(/-/g, "−")
    .replace(/\s+/g, " ")
    .trim();
}

/* ------------------------------------------------------------------ *
 * Axes
 * ------------------------------------------------------------------ */

export interface Axis {
  min: number;
  max: number;
  ticks: number[];
  step: number;
}

function niceStep(range: number, target: number): number {
  const raw = range / target;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / pow;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * pow;
}

function axis(min: number, max: number, target = 6): Axis {
  if (!(max > min)) {
    const pad = Math.abs(min) > 0 ? Math.abs(min) * 0.5 : 1;
    min -= pad;
    max += pad;
  }
  const step = niceStep(max - min, target);
  const lo = Math.floor(min / step + 1e-9) * step;
  const hi = Math.ceil(max / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.abs(v) < step / 1e6 ? 0 : +v.toPrecision(12));
  return { min: lo, max: hi, ticks, step };
}

/** An axis over exactly min..max (the x range asked for), ticks inside it. */
function exactAxis(min: number, max: number): Axis {
  const step = niceStep(max - min, 6);
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step / 1e6; v += step) ticks.push(Math.abs(v) < step / 1e6 ? 0 : +v.toPrecision(12));
  return { min, max, ticks, step };
}

/** Tick label as a student writes it: 0.5, 2, 1000, 2π. */
export function formatTick(v: number, step: number, piUnits: boolean): string {
  if (piUnits) {
    const k = Math.round((v / Math.PI) * 2) / 2;
    if (k === 0) return "0";
    const n = Number.isInteger(k) ? k : k * 2;
    const coeff = Math.abs(n) === 1 ? "" : String(Math.abs(n));
    return `${k < 0 ? "−" : ""}${coeff}π${Number.isInteger(k) ? "" : "/2"}`;
  }
  const digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return v.toFixed(Math.min(digits, 4)).replace("-", "−");
}

export interface Prepared {
  x: Axis;
  y: Axis;
  /** Trig graphs label the x axis in multiples of π/2. */
  piUnits: boolean;
  curves: { pts: ([number, number] | null)[]; label: string; dashed: boolean }[];
  marks: { pts: [number, number][]; join: Join; label: string }[];
}

const SAMPLES = 240;

function quantile(sorted: number[], q: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];
}

/** Works out the axes and the points to draw for a graph. */
export function preparePlot(spec: PlotSpec): Prepared | null {
  const equations = spec.series
    .filter((s): s is Extract<Series, { type: "function" }> => s.type === "function")
    .map((s) => ({ s, eq: parseEquation(s.expr) }))
    .filter((e): e is { s: Extract<Series, { type: "function" }>; eq: Equation } => e.eq !== null);
  const pointSets = spec.series.filter((s): s is Extract<Series, { type: "points" }> => s.type === "points" && s.points.length > 0);
  if (equations.length === 0 && pointSets.length === 0) return null;

  const allPts = pointSets.flatMap((s) => s.points);
  let xMin = spec.xMin;
  let xMax = spec.xMax;
  const trig = equations.length > 0 && equations.every((e) => e.eq.trig);
  if (xMin === undefined || xMax === undefined || !(xMax > xMin)) {
    if (allPts.length) {
      xMin = Math.min(...allPts.map((p) => p[0]));
      xMax = Math.max(...allPts.map((p) => p[0]));
      if (xMin > 0 && xMin < 0.5 * xMax) xMin = 0;
    } else if (trig) {
      xMin = -2 * Math.PI;
      xMax = 2 * Math.PI;
    } else if (equations.some((e) => e.eq.positive)) {
      xMin = 0;
      xMax = 10;
    } else {
      xMin = -5;
      xMax = 5;
    }
  }
  // Only for the default −2π..2π range: a time axis of 0..10 s stays in numbers.
  const piUnits = trig && allPts.length === 0 && (spec.xMin === undefined || spec.xMax === undefined);
  const x: Axis = piUnits
    ? (() => {
        const step = (xMax! - xMin!) / Math.PI > 6 ? Math.PI : Math.PI / 2;
        const lo = Math.floor(xMin! / step + 1e-9) * step;
        const hi = Math.ceil(xMax! / step - 1e-9) * step;
        const ticks: number[] = [];
        for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
        return { min: lo, max: hi, ticks, step };
      })()
    : exactAxis(xMin!, xMax!);

  // Sample every curve, then fit the y axis to what it shows.
  const curves = equations.map(({ s, eq }) => {
    const pts: ([number, number] | null)[] = [];
    for (let k = 0; k <= SAMPLES; k += 1) {
      const xv = x.min + ((x.max - x.min) * k) / SAMPLES;
      const yv = eq.f(xv);
      pts.push(Number.isFinite(yv) ? [xv, yv] : null);
    }
    const label = s.label ?? `${eq.name || "y"} = ${prettyEquation(s.expr.replace(LEFT_SIDE, ""))}`;
    return { pts, label, dashed: false };
  });
  const ys = curves
    .flatMap((c) => c.pts.filter((p): p is [number, number] => p !== null).map((p) => p[1]))
    .concat(allPts.map((p) => p[1]))
    .sort((a, b) => a - b);
  if (ys.length === 0) return null;
  let yMin = ys[0];
  let yMax = ys[ys.length - 1];
  // An asymptote (tan x, 1/x) shoots far past the rest of the curve: then
  // fit the middle 90% of values, so it does not squash everything flat.
  const lo = quantile(ys, 0.05);
  const hi = quantile(ys, 0.95);
  if (curves.length && yMax - yMin > 4 * (hi - lo || 1)) {
    yMin = lo;
    yMax = hi;
  }
  if (allPts.length) {
    yMin = Math.min(yMin, ...allPts.map((p) => p[1]));
    yMax = Math.max(yMax, ...allPts.map((p) => p[1]));
  }
  if (yMin > 0 && yMin < 0.5 * yMax) yMin = 0;
  if (yMax < 0 && yMax > 0.5 * yMin) yMax = 0;
  // The axis already rounds out to whole steps: no extra padding.
  const y = axis(yMin, yMax);

  // Break a curve where it leaves the axes (asymptotes), instead of drawing
  // a vertical line from +∞ to −∞.
  const span = y.max - y.min;
  for (const c of curves) {
    for (let k = 0; k < c.pts.length; k += 1) {
      const p = c.pts[k];
      if (p && (p[1] < y.min - span || p[1] > y.max + span)) c.pts[k] = null;
      const prev = c.pts[k - 1];
      if (p && prev && Math.abs(p[1] - prev[1]) > span * 0.9) c.pts[k] = null;
    }
  }
  // A second curve is dashed, as students tell two lines apart in one pen.
  curves.forEach((c, i) => (c.dashed = i % 2 === 1));

  const marks = pointSets.map((s) => ({ pts: s.points, join: s.join, label: s.label ?? "" }));
  return { x, y, piUnits, curves, marks };
}

/** Least-squares straight line through points: [slope, intercept]. */
export function bestFit(pts: [number, number][]): [number, number] | null {
  const n = pts.length;
  if (n < 2) return null;
  const sx = pts.reduce((a, p) => a + p[0], 0);
  const sy = pts.reduce((a, p) => a + p[1], 0);
  const sxx = pts.reduce((a, p) => a + p[0] * p[0], 0);
  const sxy = pts.reduce((a, p) => a + p[0] * p[1], 0);
  const d = n * sxx - sx * sx;
  if (d === 0) return null;
  const m = (n * sxy - sx * sy) / d;
  return [m, (sy - m * sx) / n];
}

/* ------------------------------------------------------------------ *
 * Finding graphs in pasted text
 * ------------------------------------------------------------------ */

const NUMBER = /^[-−+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/;
const toNumber = (s: string): number => parseFloat(s.trim().replace("−", "-").replace(/,/g, ""));
const isNumber = (s: string) => NUMBER.test(s.trim().replace(/,/g, ""));

/** Splits "a, b" at top-level commas (not inside brackets or quotes). */
function splitArgs(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = "";
  let cur = "";
  for (const ch of s) {
    if (quote) {
      if (ch === quote) quote = "";
      cur += ch;
      continue;
    }
    if (ch === "'" || ch === '"') quote = ch;
    if ("([{".includes(ch)) depth += 1;
    if (")]}".includes(ch)) depth -= 1;
    if (ch === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** The text inside the call's brackets, e.g. args of "plt.plot(...)". */
function callArgs(line: string, name: RegExp): string | null {
  const m = name.exec(line);
  if (!m) return null;
  let depth = 0;
  const start = m.index + m[0].length;
  for (let i = start - 1; i < line.length; i += 1) {
    if (line[i] === "(") depth += 1;
    if (line[i] === ")" && --depth === 0) return line.slice(start, i);
  }
  return null;
}

const unquote = (s: string): string => s.trim().replace(/^[rfbu]?(['"])([\s\S]*)\1$/i, "$2").replace(/\$([^$]*)\$/g, "$1").replace(/\\/g, "");

type PyValue = { kind: "range"; min: number; max: number } | { kind: "list"; values: number[] } | { kind: "expr"; text: string } | { kind: "num"; v: number };

/**
 * Reads matplotlib code (as ChatGPT and others write it) into a graph:
 * np.linspace ranges, lists of values, y = f(x) lines, plt.plot / scatter,
 * titles and axis labels. Returns null if no plot can be recovered.
 */
export function plotFromPython(code: string): PlotSpec | null {
  if (!/\b(?:plt|ax\w*|pyplot)\s*\.\s*(?:plot|scatter|bar)\s*\(/.test(code)) return null;
  const vars: Record<string, PyValue> = {};
  const consts: Record<string, number> = {};
  const spec: PlotSpec = { ...EMPTY_PLOT, series: [] };

  const valueOf = (raw: string): PyValue | null => {
    const s = raw.trim();
    const lin = callArgs(s, /^(?:np|numpy)\.linspace\s*\(/);
    if (lin !== null) {
      const [a, b] = splitArgs(lin).map((t) => parseEquation(t, consts)?.f(0) ?? NaN);
      return Number.isFinite(a) && Number.isFinite(b) ? { kind: "range", min: a, max: b } : null;
    }
    const ar = callArgs(s, /^(?:np|numpy)\.arange\s*\(/) ?? callArgs(s, /^range\s*\(/);
    if (ar !== null) {
      const args = splitArgs(ar).map((t) => parseEquation(t, consts)?.f(0) ?? NaN);
      const [a, b, step] = args.length === 1 ? [0, args[0], 1] : [args[0], args[1], args[2] ?? 1];
      if (![a, b, step].every(Number.isFinite) || step <= 0) return null;
      if ((b - a) / step <= 60) {
        const values: number[] = [];
        for (let v = a; v < b - step / 1e6; v += step) values.push(+v.toPrecision(12));
        return { kind: "list", values };
      }
      return { kind: "range", min: a, max: b };
    }
    const list = /^(?:np\.array\s*\(\s*)?\[([^\]]*)\]\s*\)?$/.exec(s);
    if (list) {
      const items = splitArgs(list[1]);
      if (items.length && items.every((t) => isNumber(t))) return { kind: "list", values: items.map(toNumber) };
      return null;
    }
    if (isNumber(s)) return { kind: "num", v: toNumber(s) };
    return { kind: "expr", text: s };
  };

  /** An expression in terms of a range variable, with other names substituted. */
  const exprText = (name: string, depth = 0): string | null => {
    const v = vars[name];
    if (!v || v.kind !== "expr" || depth > 5) return null;
    return v.text.replace(/\b[A-Za-z_]\w*\b/g, (id) => {
      const inner = vars[id];
      if (inner?.kind === "expr") {
        const t = exprText(id, depth + 1);
        return t ? `(${t})` : id;
      }
      // Constants (A = 2) are written in, so the equation stands alone.
      return inner?.kind === "num" ? `(${inner.v})` : id;
    });
  };

  const seriesFor = (xs: string, ys: string, scatter: boolean, label: string): Series | null => {
    const xv = vars[xs.trim()];
    const yName = ys.trim();
    const yv = vars[yName] ?? valueOf(yName);
    if (!xv || !yv) return null;
    const join: Join = scatter ? "none" : "straight";
    if (xv.kind === "list" && yv.kind === "list") {
      const n = Math.min(xv.values.length, yv.values.length);
      return { type: "points", points: xv.values.slice(0, n).map((x, i) => [x, yv.values[i]]), join, label };
    }
    const text = vars[yName] ? exprText(yName) : yv.kind === "expr" ? yv.text.replace(/\b[A-Za-z_]\w*\b/g, (id) => (id in consts ? `(${consts[id]})` : id)) : null;
    if (!text) return null;
    const eq = parseEquation(text.replace(new RegExp(`\\b${xs.trim()}\\b`, "g"), "x"), consts);
    if (!eq) return null;
    if (xv.kind === "list") {
      return { type: "points", points: xv.values.map((x) => [x, eq.f(x)] as [number, number]).filter((p) => Number.isFinite(p[1])), join, label };
    }
    if (xv.kind === "range") {
      spec.xMin = spec.xMin === undefined ? xv.min : Math.min(spec.xMin, xv.min);
      spec.xMax = spec.xMax === undefined ? xv.max : Math.max(spec.xMax, xv.max);
      return { type: "function", expr: text.replace(new RegExp(`\\b${xs.trim()}\\b`, "g"), "x"), ...(label ? { label } : {}) };
    }
    return null;
  };

  for (const rawLine of code.split("\n")) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const assign = /^([A-Za-z_]\w*)\s*=(?!=)\s*(.+)$/.exec(line);
    if (assign && !/^\s*(?:plt|ax|fig)\b/.test(assign[2])) {
      const v = valueOf(assign[2]);
      if (v) {
        vars[assign[1]] = v;
        if (v.kind === "num") consts[assign[1]] = v.v;
      }
      continue;
    }
    const label = (args: string[]) => {
      const kw = args.find((a) => /^label\s*=/.test(a));
      return kw ? unquote(kw.replace(/^label\s*=/, "")) : "";
    };
    const plot = callArgs(line, /\b(?:plt|ax\w*)\s*\.\s*(plot|scatter)\s*\(/);
    if (plot !== null) {
      const args = splitArgs(plot);
      const positional = args.filter((a) => !/^\w+\s*=/.test(a) && !/^['"]/.test(a));
      if (positional.length >= 2) {
        const s = seriesFor(positional[0], positional[1], /scatter/.test(line) || /['"][^'"]*[o.x*+sd^][^'"]*['"]/.test(args[2] ?? "") && !/-/.test(args[2] ?? ""), label(args));
        if (s) spec.series.push(s);
      }
      continue;
    }
    const text = (re: RegExp) => {
      const a = callArgs(line, re);
      return a !== null ? unquote(splitArgs(a)[0] ?? "") : null;
    };
    spec.title = text(/\b(?:plt\.title|ax\w*\.set_title)\s*\(/) ?? spec.title;
    spec.xLabel = text(/\b(?:plt\.xlabel|ax\w*\.set_xlabel)\s*\(/) ?? spec.xLabel;
    spec.yLabel = text(/\b(?:plt\.ylabel|ax\w*\.set_ylabel)\s*\(/) ?? spec.yLabel;
    if (/\b(?:plt|ax\w*)\.grid\s*\(\s*(?:True)?\s*\)/.test(line)) spec.grid = true;
  }
  return spec.series.length ? spec : null;
}

/** Equations in text, one per line: "y = 2x + 1", "f(x) = x²". */
export function plotFromEquations(text: string): PlotSpec | null {
  const series: Series[] = [];
  // "Plot y = 2x + 1 and y = x² − 4": each "name = ..." up to a word
  // like "and", a comma, or the end of the line.
  const EQ = /(?:^|[^\w(])([A-Za-zα-ωΑ-Ω]\w*(?:\(\s*[A-Za-zα-ωΑ-Ω]\w*\s*\))?\s*=(?!=)[^=\n]+)/g;
  for (const m of Array.from(text.replace(/\$/g, "").matchAll(EQ))) {
    const line = m[1].split(/\s+(?:and|or|where|for|with|when|if|is|from|on)\b|[;:]|,\s/)[0].replace(/[.;,]+$/, "").trim();
    if (series.some((s) => s.type === "function" && s.expr === line)) continue;
    if (parseEquation(line)) series.push({ type: "function", expr: line });
  }
  return series.length ? { ...EMPTY_PLOT, series } : null;
}

/** A table of values (header row optional): the first two number columns. */
export function plotFromTable(rows: string[][]): PlotSpec | null {
  if (rows.length < 2) return null;
  const header = rows[0].some((c) => c.trim() && !isNumber(c)) ? rows[0] : null;
  const body = header ? rows.slice(1) : rows;
  const cols = Math.max(...rows.map((r) => r.length));
  const numeric: number[] = [];
  for (let c = 0; c < cols; c += 1) {
    if (body.filter((r) => isNumber(r[c] ?? "")).length >= Math.max(2, body.length * 0.7)) numeric.push(c);
  }
  if (numeric.length < 2) return null;
  const [cx, cy] = numeric;
  const points = body
    .filter((r) => isNumber(r[cx] ?? "") && isNumber(r[cy] ?? ""))
    .map((r) => [toNumber(r[cx]), toNumber(r[cy])] as [number, number]);
  if (points.length < 2) return null;
  return {
    ...EMPTY_PLOT,
    xLabel: header?.[cx]?.trim() || "x",
    yLabel: header?.[cy]?.trim() || "y",
    series: [{ type: "points", points, join: "straight" }],
  };
}

/** Pairs of numbers typed or pasted as "1, 2" / "1 2" / "(1, 2)" per line. */
export function parsePointList(text: string): [number, number][] {
  const out: [number, number][] = [];
  for (const line of text.split(/\n|\)\s*,?\s*(?=\()/)) {
    const nums = line.replace(/[()[\]]/g, " ").split(/[\s,;\t]+/).filter(Boolean);
    if (nums.length >= 2 && isNumber(nums[0]) && isNumber(nums[1])) out.push([toNumber(nums[0]), toNumber(nums[1])]);
  }
  return out;
}

/**
 * Any graph in a piece of text: matplotlib code, a table of values, or
 * "y = ..." equations, in that order of preference.
 */
export function detectPlot(text: string): PlotSpec | null {
  const py = plotFromPython(text);
  if (py) return py;
  const tableLines = text.split("\n").filter((l) => /^\s*\|.*\|\s*$/.test(l) && !/^\s*\|?\s*:?-{2,}/.test(l));
  if (tableLines.length >= 3) {
    const t = plotFromTable(tableLines.map((l) => l.trim().slice(1, -1).split("|")));
    if (t) return t;
  }
  const tabbed = text.split("\n").filter((l) => l.includes("\t"));
  if (tabbed.length >= 3) {
    const t = plotFromTable(tabbed.map((l) => l.split("\t")));
    if (t) return t;
  }
  return plotFromEquations(text);
}

/* ------------------------------------------------------------------ *
 * Python code blocks in pasted chat answers
 * ------------------------------------------------------------------ */

const CODE_LINE = /^\s*(?:import |from \w+ import|plt\.|ax\w*\.|fig\w*\s*[,=]|[A-Za-z_]\w*\s*=\s*(?:np\.|\[|\d|[A-Za-z_]\w*\s*[-+*/(]|[A-Za-z_]\w*$)|#|print\(|for .* in |def |return |\s+\S)/;

/**
 * Finds matplotlib code in pasted text: a ``` fenced block, or the run of
 * code lines around a plt. call. Each becomes [start, end) line indices.
 */
export function findPlotCode(lines: string[]): { start: number; end: number; spec: PlotSpec }[] {
  const found: { start: number; end: number; spec: PlotSpec }[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    let start = -1;
    let end = -1;
    if (/^\s*(```|~~~)/.test(lines[i])) {
      const fence = lines[i].trim().slice(0, 3);
      const close = lines.findIndex((l, k) => k > i && l.trim().startsWith(fence));
      start = i;
      end = close < 0 ? lines.length : close + 1;
    } else if (/^\s*(?:import (?:matplotlib|numpy)|from matplotlib)/.test(lines[i]) || /\bplt\.\w+\(/.test(lines[i])) {
      start = i;
      // A chat's "python" / "Copy code" header just above the code.
      while (start > 0 && /^\s*(?:python|py|Copy(?: code)?|Code)\s*$/i.test(lines[start - 1])) start -= 1;
      end = i + 1;
      while (end < lines.length && (CODE_LINE.test(lines[end]) || !lines[end].trim()) && !/^\s*(```|~~~)/.test(lines[end])) end += 1;
      while (end > i + 1 && !lines[end - 1].trim()) end -= 1;
    }
    if (start < 0) continue;
    const spec = plotFromPython(lines.slice(start, end).join("\n"));
    if (spec) {
      found.push({ start, end, spec });
      i = end - 1;
    } else if (/^\s*(```|~~~)/.test(lines[i])) {
      i = end - 1;
    }
  }
  return found;
}
