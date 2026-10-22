/**
 * LaTeX math (as AI chats and students write it: $x^2$, \(\frac{a}{b}\),
 * $$\int_0^1 x\,dx$$) -> the symbols a student writes by hand: x², a/b,
 * ∫₀¹ x dx. The handwriting layout draws text one character at a time on
 * ruled lines, so math becomes plain Unicode text: superscript and
 * subscript characters, √, ½, Greek letters, operators and arrows.
 *
 * convertLatex runs on pastes and on every render, so it must be
 * idempotent and leave ordinary text (prices like "$5 and $10") alone.
 */

/* ------------------------------------------------------------------ *
 * Symbol tables
 * ------------------------------------------------------------------ */

const SYMBOLS: Record<string, string> = {
  // Greek
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε", zeta: "ζ", eta: "η",
  theta: "θ", vartheta: "ϑ", iota: "ι", kappa: "κ", lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", omicron: "ο",
  pi: "π", varpi: "ϖ", rho: "ρ", varrho: "ϱ", sigma: "σ", varsigma: "ς", tau: "τ", upsilon: "υ",
  phi: "φ", varphi: "φ", chi: "χ", psi: "ψ", omega: "ω",
  Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π", Sigma: "Σ", Upsilon: "Υ",
  Phi: "Φ", Psi: "Ψ", Omega: "Ω",
  // Operators and relations
  times: "×", cdot: "·", div: "÷", pm: "±", mp: "∓", ast: "∗", star: "⋆", circ: "∘", bullet: "•",
  leq: "≤", le: "≤", geq: "≥", ge: "≥", neq: "≠", ne: "≠", approx: "≈", equiv: "≡", cong: "≅",
  sim: "∼", simeq: "≃", propto: "∝", ll: "≪", gg: "≫", leqslant: "≤", geqslant: "≥",
  in: "∈", notin: "∉", ni: "∋", subset: "⊂", subseteq: "⊆", supset: "⊃", supseteq: "⊇",
  cup: "∪", cap: "∩", setminus: "∖", emptyset: "∅", varnothing: "∅",
  forall: "∀", exists: "∃", nexists: "∄", neg: "¬", lnot: "¬", land: "∧", wedge: "∧", lor: "∨", vee: "∨",
  oplus: "⊕", otimes: "⊗", perp: "⊥", parallel: "∥", mid: "|", nmid: "∤",
  angle: "∠", triangle: "△", square: "□", degree: "°",
  therefore: "∴", because: "∵",
  infty: "∞", partial: "∂", nabla: "∇", hbar: "ℏ", ell: "ℓ", Re: "ℜ", Im: "ℑ", aleph: "ℵ",
  prime: "′", dagger: "†",
  // Big operators (scripts are attached after them)
  sum: "Σ", prod: "∏", coprod: "∐", int: "∫", iint: "∬", iiint: "∭", oint: "∮",
  bigcup: "∪", bigcap: "∩",
  // Arrows
  to: "→", rightarrow: "→", leftarrow: "←", gets: "←", leftrightarrow: "↔", Rightarrow: "⇒",
  Leftarrow: "⇐", Leftrightarrow: "⇔", implies: "⇒", impliedby: "⇐", iff: "⇔", mapsto: "↦",
  longrightarrow: "⟶", longleftarrow: "⟵", Longrightarrow: "⟹", uparrow: "↑", downarrow: "↓",
  rightleftharpoons: "⇌", longmapsto: "⟼",
  // Dots and spacing
  ldots: "…", dots: "…", cdots: "⋯", vdots: "⋮", ddots: "⋱",
  quad: "  ", qquad: "   ", space: " ",
  // Delimiters
  langle: "⟨", rangle: "⟩", lfloor: "⌊", rfloor: "⌋", lceil: "⌈", rceil: "⌉",
  lvert: "|", rvert: "|", vert: "|", lVert: "‖", rVert: "‖", Vert: "‖",
  lbrace: "{", rbrace: "}", backslash: "\\",
  // Text-mode symbols
  textdegree: "°", copyright: "©", S: "§", P: "¶", dag: "†", pounds: "£", euro: "€",
};

/** Function names written upright in math: \sin x -> "sin x". */
const FUNCTIONS = new Set([
  "sin", "cos", "tan", "cot", "sec", "csc", "arcsin", "arccos", "arctan", "sinh", "cosh", "tanh", "coth",
  "log", "ln", "lg", "exp", "lim", "liminf", "limsup", "max", "min", "sup", "inf", "det", "dim", "ker",
  "deg", "gcd", "arg", "Pr", "mod", "bmod",
]);

/** Commands that only change the font: their argument is kept as is. */
const FONT_COMMANDS = new Set([
  "text", "textrm", "textbf", "textit", "textsf", "texttt", "textnormal", "mathrm", "mathbf", "mathit",
  "mathsf", "mathtt", "mathnormal", "boldsymbol", "bm", "operatorname", "mbox", "hbox", "emph",
  "displaystyle", "textstyle", "scriptstyle", "rm", "bf", "it", "mathcal", "mathscr", "mathfrak",
]);

/** Commands written nowhere: sizing, \left / \right, \limits... */
const IGNORED = new Set([
  "left", "right", "big", "Big", "bigg", "Bigg", "bigl", "bigr", "Bigl", "Bigr", "biggl", "biggr",
  "middle", "limits", "nolimits", "displaystyle", "textstyle", "nonumber", "notag", "label",
  "tag", "phantom", "hphantom", "vphantom", "cancel",
]);

const BLACKBOARD: Record<string, string> = { R: "ℝ", N: "ℕ", Z: "ℤ", Q: "ℚ", C: "ℂ", P: "ℙ", H: "ℍ" };

const SUPERSCRIPT: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
  "+": "⁺", "-": "⁻", "−": "⁻", "=": "⁼", "(": "⁽", ")": "⁾", " ": "",
  a: "ᵃ", b: "ᵇ", c: "ᶜ", d: "ᵈ", e: "ᵉ", f: "ᶠ", g: "ᵍ", h: "ʰ", i: "ⁱ", j: "ʲ", k: "ᵏ", l: "ˡ", m: "ᵐ",
  n: "ⁿ", o: "ᵒ", p: "ᵖ", r: "ʳ", s: "ˢ", t: "ᵗ", u: "ᵘ", v: "ᵛ", w: "ʷ", x: "ˣ", y: "ʸ", z: "ᶻ",
  A: "ᴬ", B: "ᴮ", D: "ᴰ", E: "ᴱ", G: "ᴳ", H: "ᴴ", I: "ᴵ", J: "ᴶ", K: "ᴷ", L: "ᴸ", M: "ᴹ", N: "ᴺ",
  O: "ᴼ", P: "ᴾ", R: "ᴿ", T: "ᵀ", U: "ᵁ", V: "ⱽ", W: "ᵂ",
  "α": "ᵅ", "β": "ᵝ", "γ": "ᵞ", "δ": "ᵟ", "θ": "ᶿ", "φ": "ᵠ", "χ": "ᵡ",
  "′": "′", "°": "°", "∘": "°", "*": "*", "∗": "*",
};

const SUBSCRIPT: Record<string, string> = {
  "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
  "+": "₊", "-": "₋", "−": "₋", "=": "₌", "(": "₍", ")": "₎", " ": "",
  a: "ₐ", e: "ₑ", h: "ₕ", i: "ᵢ", j: "ⱼ", k: "ₖ", l: "ₗ", m: "ₘ", n: "ₙ", o: "ₒ", p: "ₚ", r: "ᵣ",
  s: "ₛ", t: "ₜ", u: "ᵤ", v: "ᵥ", x: "ₓ",
  "β": "ᵦ", "γ": "ᵧ", "ρ": "ᵨ", "φ": "ᵩ", "χ": "ᵪ",
};

const FRACTIONS: Record<string, string> = {
  "1/2": "½", "1/3": "⅓", "2/3": "⅔", "1/4": "¼", "3/4": "¾", "1/5": "⅕", "2/5": "⅖", "3/5": "⅗",
  "4/5": "⅘", "1/6": "⅙", "5/6": "⅚", "1/8": "⅛", "3/8": "⅜", "5/8": "⅝", "7/8": "⅞",
};

const ROOTS: Record<string, string> = { "2": "√", "3": "∛", "4": "∜" };

/* ------------------------------------------------------------------ *
 * Math expression -> text
 * ------------------------------------------------------------------ */

/** Maps every character, or returns null if one has no small form. */
function mapAll(text: string, table: Record<string, string>): string | null {
  let out = "";
  for (const ch of text) {
    const m = table[ch];
    if (m === undefined) return null;
    out += m;
  }
  return out;
}

/** "x+1" needs brackets after a root or around a fraction part; "x", "12", "x²" do not. */
// Built with RegExp: the "u" flag (for \p{...}) is not allowed in an es5 regex literal.
const SMALL = "¹²³⁰-⁹ⁱⁿ₀-₉ᵃ-ᶿ′";
const ATOM = new RegExp(`^[\\p{L}\\p{N}.,°!${SMALL}]+$|^\\(.*\\)$|^√[\\p{L}\\p{N}]+$`, "u");
const FRACTION_PART = new RegExp(`^[\\p{N}.,]+$|^\\p{L}[${SMALL}]*$|^[d∂][${SMALL}]*\\p{L}[${SMALL}]*$|^\\(.*\\)$|^√?\\p{N}+$`, "u");

function isAtom(text: string): boolean {
  return ATOM.test(text);
}

const wrap = (text: string) => (isAtom(text) ? text : `(${text})`);

/** A fraction part needs brackets unless it is one number, one letter or dx: (−b ± …)/(2a). */
const wrapPart = (text: string) =>
  FRACTION_PART.test(text) ? text : `(${text})`;

function script(base: string, text: string, table: Record<string, string>, mark: "^" | "_"): string {
  const small = mapAll(text, table);
  if (small !== null && text !== "") return base + small;
  // A degree sign is written on the line: 90^\circ -> 90°.
  if (mark === "^" && /^°+$/.test(text)) return base + text;
  // lim_{x \to 0} -> "lim (x→0)", as written under the word by hand.
  if (mark === "_" && /(lim|max|min|sup|inf)$/.test(base)) return `${base} (${text.replace(/ *→ */g, "→")})`;
  return `${base}${mark}${wrap(text)}`;
}

class Parser {
  private i = 0;
  constructor(private readonly src: string) {}

  parse(): string {
    return this.until(null);
  }

  /** Reads until `end` (a closing brace or an \end{...}) or the end of input. */
  private until(end: "}" | "]" | null): string {
    let out = "";
    while (this.i < this.src.length) {
      const ch = this.src[this.i];
      if (end && ch === end) {
        this.i += 1;
        return out;
      }
      if (ch === "^" || ch === "_") {
        this.i += 1;
        const arg = this.argument();
        out = ch === "^" ? script(out, arg, SUPERSCRIPT, "^") : script(out, arg, SUBSCRIPT, "_");
        continue;
      }
      out += this.atom();
    }
    return out;
  }

  private skipSpace(): void {
    while (this.i < this.src.length && /\s/.test(this.src[this.i])) this.i += 1;
  }

  /** One argument: {group}, \command, or a single character. */
  private argument(): string {
    this.skipSpace();
    if (this.src[this.i] === "{") {
      this.i += 1;
      return this.until("}").trim();
    }
    return this.atom().trim();
  }

  /** An optional [argument], as in \sqrt[3]{x}. */
  private optional(): string | null {
    this.skipSpace();
    if (this.src[this.i] !== "[") return null;
    this.i += 1;
    return this.until("]").trim();
  }

  private atom(): string {
    const ch = this.src[this.i];
    if (ch === "{") {
      this.i += 1;
      return this.until("}");
    }
    if (ch === "}") {
      this.i += 1; // stray closing brace
      return "";
    }
    if (ch === "\\") return this.command();
    if (ch === "~") {
      this.i += 1;
      return " ";
    }
    if (ch === "&") {
      this.i += 1;
      return " ";
    }
    if (ch === "'") {
      this.i += 1;
      return "′";
    }
    if (/\s/.test(ch)) {
      this.skipSpace();
      return " ";
    }
    this.i += 1;
    return ch === "-" ? "−" : ch === "*" ? "×" : ch;
  }

  private command(): string {
    const m = /^\\([a-zA-Z]+)\*?|^\\(.)/.exec(this.src.slice(this.i));
    if (!m) {
      this.i += 1;
      return "";
    }
    this.i += m[0].length;
    if (m[2] !== undefined) {
      // \, \; \: \! \  spacing; \\ line break; \{ \} \% \$ \# \& \_ escapes.
      if (m[2] === "\\") return "\n";
      if (",;: ".includes(m[2])) return " ";
      if (m[2] === "!") return "";
      return m[2];
    }
    const name = m[1];

    if (name === "frac" || name === "dfrac" || name === "tfrac" || name === "cfrac") {
      const num = this.argument();
      const den = this.argument();
      return FRACTIONS[`${num}/${den}`] ?? `${wrapPart(num)}/${wrapPart(den)}`;
    }
    if (name === "binom" || name === "dbinom" || name === "tbinom") {
      const n = this.argument();
      const k = this.argument();
      return `C(${n}, ${k})`;
    }
    if (name === "sqrt") {
      const index = this.optional();
      const body = this.argument();
      const sign = index === null ? "√" : ROOTS[index] ?? `${mapAll(index, SUPERSCRIPT) ?? index}√`;
      return sign + wrap(body);
    }
    if (name === "mathbb") {
      const arg = this.argument();
      return mapAll(arg, BLACKBOARD) ?? arg;
    }
    if (name === "vec" || name === "overrightarrow") return `${this.argument()}→`;
    if (name === "hat" || name === "widehat") return `${this.argument()}^`;
    if (name === "bar" || name === "overline") return `${this.argument()}‾`;
    if (name === "dot") return `${this.argument()}′`;
    if (name === "ddot") return `${this.argument()}″`;
    if (name === "tilde" || name === "widetilde" || name === "underline" || name === "underbrace" || name === "overbrace" || name === "boxed" || name === "cancel") {
      return this.argument();
    }
    if (name === "pmod") return ` (mod ${this.argument()})`;
    if (name === "begin") return this.environment(this.argument());
    if (name === "end") {
      this.argument();
      return "";
    }
    if (FONT_COMMANDS.has(name)) {
      if (name === "displaystyle" || name === "rm" || name === "bf" || name === "it") return "";
      return name === "operatorname" ? this.argument() : this.textArgument();
    }
    if (IGNORED.has(name)) {
      if (name === "label" || name === "tag" || name.endsWith("phantom")) this.argument();
      // \left( \right. : the delimiter after them is written, "." is invisible.
      if (this.src[this.i] === ".") this.i += 1;
      return "";
    }
    if (FUNCTIONS.has(name)) return name === "bmod" ? " mod " : name;
    if (name === "not") {
      const next = this.atom();
      return next === "=" ? "≠" : next === "∈" ? "∉" : next;
    }
    // ∂ and ∇ are written against what they act on: \partial B -> ∂B.
    if (name === "partial" || name === "nabla") {
      const next = /^\s+(?=[a-zA-Z])/.exec(this.src.slice(this.i));
      if (next) this.i += next[0].length;
    }
    return SYMBOLS[name] ?? name;
  }

  /** \text{...}: spaces and words kept as typed, no math rewriting. */
  private textArgument(): string {
    this.skipSpace();
    if (this.src[this.i] !== "{") return this.atom();
    let depth = 0;
    let out = "";
    for (; this.i < this.src.length; this.i += 1) {
      const ch = this.src[this.i];
      if (ch === "{" && depth++ === 0) continue;
      if (ch === "}" && --depth === 0) {
        this.i += 1;
        break;
      }
      if (ch === "$") continue;
      out += ch;
    }
    return out;
  }

  /** Matrices as [a b; c d]; cases, align... as one line per row. */
  private environment(name: string): string {
    const endTag = `\\end{${name}}`;
    const stop = this.src.indexOf(endTag, this.i);
    const body = this.src.slice(this.i, stop < 0 ? undefined : stop);
    this.i = stop < 0 ? this.src.length : stop + endTag.length;
    const rows = body
      .split(/\\\\/)
      .map((row) => row.split("&").map((cell) => latexToText(cell)))
      .filter((cells) => cells.some(Boolean));
    if (/matrix$/.test(name) || name === "array") {
      if (name === "array") rows[0]?.[0]?.startsWith("{") && rows[0].shift();
      const inner = rows.map((cells) => cells.join("  ")).join("; ");
      return name === "pmatrix" ? `(${inner})` : name === "vmatrix" ? `|${inner}|` : `[${inner}]`;
    }
    if (name === "cases") {
      return `{ ${rows.map((cells) => cells.filter(Boolean).join(",  ")).join("\n  ")}`;
    }
    return rows.map((cells) => cells.join(" ")).join("\n");
  }
}

/** Spacing a student uses: one space around = and the like, none inside "x²". */
function tidy(text: string): string {
  return text
    .replace(/[ \t]+/g, " ")
    .replace(/ *([=≠≤≥≈≡<>]) */g, " $1 ")
    .replace(/ +\n/g, "\n")
    .replace(/\n +/g, "\n")
    .replace(/ {2,}/g, " ")
    .replace(/\( +/g, "(")
    .replace(/ +\)/g, ")")
    .trim();
}

/** One math expression (without its $ delimiters) as handwriting text. */
export function latexToText(math: string): string {
  return tidy(new Parser(math).parse());
}

/* ------------------------------------------------------------------ *
 * Finding math in text
 * ------------------------------------------------------------------ */

// $$...$$ and \[...\] may span lines; \(...\) and $...$ stay on one line.
const DISPLAY = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]/g;
const INLINE_PAREN = /\\\(([^\n]+?)\\\)/g;
// Pandoc's rule, so prices are not math: no space just inside the $, and
// no digit right after the closing one ("$5 and $10" stays text).
const INLINE_DOLLAR = /(^|[^\\$\w])\$(?!\s)([^$\n]*?[^\s\\$])\$(?![\d$])/g;

// Commands that do something with arguments, beyond the symbol tables.
const STRUCTURAL = new Set([
  "frac", "dfrac", "tfrac", "cfrac", "binom", "dbinom", "tbinom", "sqrt", "mathbb", "vec", "overrightarrow",
  "hat", "widehat", "bar", "overline", "dot", "ddot", "tilde", "widetilde", "underline", "boxed", "pmod",
  "begin", "not",
]);
const isMathCommand = (name: string) =>
  name in SYMBOLS || FUNCTIONS.has(name) || FONT_COMMANDS.has(name) || IGNORED.has(name) || STRUCTURAL.has(name);

/** End of the balanced {group} starting at `i` (index after "}"), or -1. */
function groupEnd(s: string, i: number): number {
  let depth = 0;
  for (let k = i; k < s.length; k += 1) {
    if (s[k] === "\\") k += 1;
    else if (s[k] === "{") depth += 1;
    else if (s[k] === "}" && --depth === 0) return k + 1;
  }
  return -1;
}

/** End of a script argument at `i`: {group}, -digits, a number or one letter. */
function scriptEnd(s: string, i: number): number {
  if (s[i] === "{") return groupEnd(s, i);
  const m = /^-?(?:\d+(?:\.\d+)?|[a-zA-Z])/.exec(s.slice(i));
  return m ? i + m[0].length : -1;
}

/**
 * LaTeX typed without $ delimiters: "x = \frac{1}{2}", "x^2 + y^{n+1}".
 * Only the commands and scripts change; the words around them are kept
 * exactly, so ordinary text (snake_case, C:\Users...) is safe.
 */
function convertBare(line: string): string {
  if (!/\\[a-zA-Z]|[\w)\]}]\^|_\{/.test(line)) return line;
  let out = "";
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    let end = -1;
    if (ch === "\\") {
      const m = /^\\([a-zA-Z]+)\*?/.exec(line.slice(i));
      if (m && isMathCommand(m[1])) {
        end = i + m[0].length;
        if (m[1] === "begin") {
          const close = line.indexOf("\\end{", end);
          end = close < 0 ? line.length : Math.max(end, groupEnd(line, close + 4));
        } else {
          if (line[end] === "[") end = line.indexOf("]", end) + 1 || line.length;
          // Its {arguments}, then any scripts: \sum_{i=1}^{n}, \sqrt{x}^2.
          for (let next = end; ; ) {
            while (line[next] === " ") next += 1;
            if (line[next] === "{") next = groupEnd(line, next);
            else if (line[next] === "^" || line[next] === "_") next = scriptEnd(line, next + 1);
            else break;
            if (next < 0) break;
            end = next;
          }
        }
      }
    } else if ((ch === "^" || (ch === "_" && line[i + 1] === "{")) && i > 0 && /[\w)\]}′]/.test(line[i - 1])) {
      end = scriptEnd(line, i + 1);
    }
    if (end > i) {
      const piece = line.slice(i, end);
      // A script attaches to what is already written: "x" + "^2" -> "x²".
      if (ch === "\\") out += latexToText(piece);
      else {
        const arg = latexToText(piece.slice(1).replace(/^\{([\s\S]*)\}$/, "$1"));
        const last = Array.from(out).pop() ?? "";
        out = out.slice(0, out.length - last.length) + script(last, arg, ch === "^" ? SUPERSCRIPT : SUBSCRIPT, ch === "^" ? "^" : "_");
      }
      i = end;
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}

/**
 * Replaces LaTeX math in text with handwriting math. Text without any
 * LaTeX is returned unchanged.
 */
export function convertLatex(text: string): string {
  if (!/[\\$^]|_\{/.test(text)) return text;
  return text
    .replace(DISPLAY, (_, a?: string, b?: string) => latexToText(a ?? b ?? ""))
    .replace(INLINE_PAREN, (_, a: string) => latexToText(a))
    .replace(INLINE_DOLLAR, (_, pre: string, a: string) => pre + latexToText(a))
    .split("\n")
    .map(convertBare)
    .join("\n");
}

/**
 * Pasted HTML with rendered math (KaTeX in ChatGPT and others, MathML)
 * carries each formula twice: as hidden source and as drawn symbols.
 * Each formula becomes its written text once; LaTeX left in the text is
 * converted too.
 */
export function htmlMathToText(html: string): string {
  if (!/katex|<math|[\\$^]/.test(html)) return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll(".katex-display, .katex, math").forEach((el) => {
    if (!el.isConnected) return; // inside a formula already replaced
    const tex = el.querySelector('annotation[encoding="application/x-tex"]')?.textContent;
    const text = tex != null ? latexToText(tex) : (el.querySelector("math") ?? el).textContent ?? "";
    el.replaceWith(doc.createTextNode(text));
  });
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? "";
    const converted = convertLatex(text);
    if (converted !== text) node.textContent = converted;
  }
  return doc.body.innerHTML;
}
