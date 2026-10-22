/**
 * Math from AI chats and students -> what a student writes by hand. Covers
 * LaTeX however it arrives ($x^2$, \(\frac{a}{b}\), $$\int_0^1 x\,dx$$,
 * \[...\], bare \frac{1}{2}), chemistry (\ce{2H2 + O2 -> 2H2O}), and the
 * rendered math of chat pages (KaTeX, MathJax, Gemini, MathML, Wikipedia).
 *
 * The handwriting layout draws text one character at a time on ruled
 * lines, so a formula becomes plain text: ∫, √, ½, Greek letters, arrows,
 * with powers and indices marked as raised / lowered text (SUP_ON ...
 * SUP_OFF, SUB_ON ... SUB_OFF). Those are written smaller, above or below
 * the line, in the page's own handwriting, so every font can show them.
 *
 * convertLatex runs on pastes and on every render, so it must be
 * idempotent and leave ordinary text (prices like "$5 and $10") alone.
 */

import { SUB_OFF, SUB_ON, SUP_OFF, SUP_ON } from "./handwriting";

/* ------------------------------------------------------------------ *
 * Symbol tables
 * ------------------------------------------------------------------ */

const SYMBOLS: Record<string, string> = {
  // Greek
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ϵ", varepsilon: "ε", zeta: "ζ", eta: "η",
  theta: "θ", vartheta: "ϑ", iota: "ι", kappa: "κ", varkappa: "ϰ", lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", omicron: "ο",
  pi: "π", varpi: "ϖ", rho: "ρ", varrho: "ϱ", sigma: "σ", varsigma: "ς", tau: "τ", upsilon: "υ",
  phi: "ϕ", varphi: "φ", chi: "χ", psi: "ψ", omega: "ω", digamma: "ϝ",
  Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π", Sigma: "Σ", Upsilon: "Υ",
  Phi: "Φ", Psi: "Ψ", Omega: "Ω", varGamma: "Γ", varDelta: "Δ", varTheta: "Θ", varLambda: "Λ", varPi: "Π",
  varSigma: "Σ", varPhi: "Φ", varPsi: "Ψ", varOmega: "Ω",
  // Hebrew and other letters
  aleph: "ℵ", beth: "ℶ", gimel: "ℷ", daleth: "ℸ", eth: "ð", imath: "ı", jmath: "ȷ", wp: "℘", mho: "℧",
  // Binary operators
  times: "×", cdot: "·", cdotp: "·", centerdot: "·", div: "÷", pm: "±", mp: "∓", ast: "∗", star: "⋆", circ: "∘",
  bullet: "•", oplus: "⊕", ominus: "⊖", otimes: "⊗", oslash: "⊘", odot: "⊙", cup: "∪", cap: "∩", sqcup: "⊔",
  sqcap: "⊓", uplus: "⊎", setminus: "∖", smallsetminus: "∖", wedge: "∧", land: "∧", vee: "∨", lor: "∨",
  amalg: "⨿", dagger: "†", ddagger: "‡", wr: "≀", diamond: "⋄", intercal: "⊺", barwedge: "⊼", veebar: "⊻",
  // Relations
  leq: "≤", le: "≤", geq: "≥", ge: "≥", leqslant: "≤", geqslant: "≥", neq: "≠", ne: "≠", approx: "≈",
  approxeq: "≊", equiv: "≡", cong: "≅", sim: "∼", simeq: "≃", propto: "∝", varpropto: "∝", ll: "≪", gg: "≫",
  lesssim: "≲", gtrsim: "≳", prec: "≺", succ: "≻", preceq: "⪯", succeq: "⪰", asymp: "≍", doteq: "≐",
  triangleq: "≜", nleq: "≰", ngeq: "≱", nless: "≮", ngtr: "≯", nsim: "≁", ncong: "≇",
  in: "∈", notin: "∉", ni: "∋", owns: "∋", subset: "⊂", subseteq: "⊆", supset: "⊃", supseteq: "⊇",
  subsetneq: "⊊", supsetneq: "⊋", nsubseteq: "⊈", sqsubseteq: "⊑", sqsupseteq: "⊒",
  perp: "⊥", parallel: "∥", nparallel: "∦", mid: "∣", nmid: "∤", vdash: "⊢", dashv: "⊣", models: "⊨",
  smile: "⌣", frown: "⌢", bowtie: "⋈", lhd: "⊲", rhd: "⊳", unlhd: "⊴", unrhd: "⊵",
  // Logic and sets
  forall: "∀", exists: "∃", nexists: "∄", neg: "¬", lnot: "¬", emptyset: "∅", varnothing: "∅",
  complement: "∁", top: "⊤", bot: "⊥",
  therefore: "∴", because: "∵",
  // Misc symbols
  infty: "∞", infin: "∞", partial: "∂", nabla: "∇", hbar: "ℏ", hslash: "ℏ", ell: "ℓ", Re: "ℜ", Im: "ℑ",
  prime: "′", angle: "∠", measuredangle: "∡", sphericalangle: "∢", triangle: "△", vartriangle: "△",
  square: "□", Box: "□", blacksquare: "■", lozenge: "◊", Diamond: "◇", bigstar: "★", checkmark: "✓",
  degree: "°", surd: "√", flat: "♭", sharp: "♯", natural: "♮", clubsuit: "♣", diamondsuit: "♢",
  heartsuit: "♡", spadesuit: "♠", qed: "∎",
  // Big operators (written with their limits after them)
  sum: "Σ", prod: "∏", coprod: "∐", int: "∫", iint: "∬", iiint: "∭", iiiint: "⨌", oint: "∮",
  oiint: "∯", oiiint: "∰", intop: "∫", smallint: "∫", bigcup: "⋃", bigcap: "⋂", bigoplus: "⨁",
  bigotimes: "⨂", bigodot: "⨀", biguplus: "⨄", bigvee: "⋁", bigwedge: "⋀", bigsqcup: "⨆",
  // Arrows
  to: "→", rightarrow: "→", leftarrow: "←", gets: "←", leftrightarrow: "↔", Rightarrow: "⇒",
  Leftarrow: "⇐", Leftrightarrow: "⇔", implies: "⇒", impliedby: "⇐", iff: "⇔", mapsto: "↦",
  longrightarrow: "⟶", longleftarrow: "⟵", longleftrightarrow: "⟷", Longrightarrow: "⟹",
  Longleftarrow: "⟸", Longleftrightarrow: "⟺", longmapsto: "⟼", uparrow: "↑", downarrow: "↓",
  updownarrow: "↕", Uparrow: "⇑", Downarrow: "⇓", Updownarrow: "⇕", nearrow: "↗", searrow: "↘",
  nwarrow: "↖", swarrow: "↙", hookrightarrow: "↪", hookleftarrow: "↩", leadsto: "⇝",
  rightleftharpoons: "⇌", leftrightharpoons: "⇋", rightharpoonup: "⇀", rightharpoondown: "⇁",
  leftharpoonup: "↼", leftharpoondown: "↽", rightleftarrows: "⇄", leftrightarrows: "⇆",
  circlearrowleft: "↺", circlearrowright: "↻", curvearrowleft: "↶", curvearrowright: "↷",
  twoheadrightarrow: "↠", rightsquigarrow: "⇝", nrightarrow: "↛", nleftarrow: "↚", nRightarrow: "⇏",
  // Dots and spacing
  ldots: "…", dots: "…", dotsc: "…", dotsb: "⋯", dotsm: "⋯", dotsi: "⋯", dotso: "…", hdots: "…",
  cdots: "⋯", vdots: "⋮", ddots: "⋱", ldotp: ".", colon: ":",
  quad: "  ", qquad: "   ", space: " ", enspace: " ", thinspace: " ", medspace: " ", thickspace: " ",
  enskip: " ", negthinspace: "", negmedspace: "", negthickspace: "", nobreakspace: " ",
  // Delimiters
  langle: "⟨", rangle: "⟩", lfloor: "⌊", rfloor: "⌋", lceil: "⌈", rceil: "⌉", ulcorner: "⌜", urcorner: "⌝",
  lvert: "|", rvert: "|", vert: "|", lVert: "‖", rVert: "‖", Vert: "‖", Arrowvert: "‖",
  lbrace: "{", rbrace: "}", lbrack: "[", rbrack: "]", lparen: "(", rparen: ")", backslash: "\\",
  lt: "<", gt: ">", And: "&",
  // Number sets (KaTeX macros)
  N: "ℕ", Z: "ℤ", Q: "ℚ", R: "ℝ", C: "ℂ", Complex: "ℂ", natnums: "ℕ", reals: "ℝ", Reals: "ℝ", integers: "ℤ",
  // Text-mode symbols
  textdegree: "°", textcelsius: "℃", celsius: "℃", ohm: "Ω", micro: "µ", AA: "Å", angstrom: "Å",
  copyright: "©", textregistered: "®", texttrademark: "™", S: "§", P: "¶", dag: "†", ddag: "‡",
  pounds: "£", euro: "€", yen: "¥", cent: "¢", textbullet: "•", textendash: "–", textemdash: "—",
  textbackslash: "\\", textasciitilde: "~", textasciicircum: "^", textless: "<", textgreater: ">",
  textbar: "|", textperthousand: "‰", textellipsis: "…", textquotedblleft: "“", textquotedblright: "”",
};

/** Function names written upright in math: \sin x -> "sin x". */
const FUNCTIONS = new Set([
  "sin", "cos", "tan", "cot", "sec", "csc", "arcsin", "arccos", "arctan", "arccot", "arcsec", "arccsc",
  "sinh", "cosh", "tanh", "coth", "sech", "csch", "arsinh", "arcosh", "artanh",
  "log", "ln", "lg", "exp", "lim", "liminf", "limsup", "max", "min", "sup", "inf", "det", "dim", "ker",
  "deg", "gcd", "lcm", "arg", "Pr", "hom", "argmax", "argmin", "tr", "Tr", "rank", "sgn", "erf", "Var", "Cov",
]);

/** Font switches on a math argument: \mathbf{F} -> F, \mathrm{d}x -> dx. */
const MATH_FONTS = new Set([
  "mathrm", "mathbf", "mathit", "mathsf", "mathtt", "mathnormal", "boldsymbol", "bm", "mathcal",
  "mathscr", "mathfrak", "pmb", "mathbfit", "Bbb", "bold", "frak", "cal", "mit",
]);

/** Commands whose argument is ordinary text, kept as typed. */
const TEXT_COMMANDS = new Set([
  "text", "textrm", "textbf", "textit", "textsf", "texttt", "textnormal", "textup", "textmd", "textsl",
  "textsc", "mbox", "hbox", "emph", "fbox", "framebox",
]);

/** Commands written nowhere: sizing, \left / \right, \limits, font switches... */
const IGNORED = new Set([
  "left", "right", "big", "Big", "bigg", "Bigg", "bigl", "bigr", "Bigl", "Bigr", "biggl", "biggr",
  "Biggl", "Biggr", "bigm", "Bigm", "middle", "limits", "nolimits", "displaystyle", "textstyle",
  "scriptstyle", "scriptscriptstyle", "nonumber", "notag", "label", "phantom", "hphantom", "vphantom",
  "rm", "bf", "it", "sf", "tt", "cal", "normalfont", "tiny", "small", "large", "Large", "LARGE", "huge",
  "Huge", "normalsize", "footnotesize", "scriptsize", "strut", "mathstrut", "allowbreak", "nolinebreak",
  "newline", "linebreak", "hline", "centering", "noindent", "par", "relax", "smash", "mathop", "mathbin",
  "mathrel", "mathord", "mathopen", "mathclose", "mathpunct", "mathinner",
]);

/** Commands with an argument that is dropped: \label{...}, \color{red}. */
const DROPPED_ARG = new Set(["label", "phantom", "hphantom", "vphantom", "color", "hspace", "vspace", "hskip", "vskip", "kern", "mkern", "mskip", "hspace*", "vspace*", "ref", "eqref", "cite"]);

/** \mathcal{L} -> ℒ, for the letters Unicode has in one character. */
const CALLIGRAPHIC: Record<string, string> = {
  B: "ℬ", E: "ℰ", F: "ℱ", H: "ℋ", I: "ℐ", L: "ℒ", M: "ℳ", R: "ℛ", e: "ℯ", g: "ℊ", o: "ℴ",
};

const BLACKBOARD: Record<string, string> = {
  R: "ℝ", N: "ℕ", Z: "ℤ", Q: "ℚ", C: "ℂ", P: "ℙ", H: "ℍ", E: "𝔼", F: "𝔽", K: "𝕂", "1": "𝟙",
};

/** Unicode small characters, for the rare script inside a script (x^{2^n}). */
const SUPERSCRIPT: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
  "+": "⁺", "-": "⁻", "−": "⁻", "=": "⁼", "(": "⁽", ")": "⁾",
  a: "ᵃ", b: "ᵇ", c: "ᶜ", d: "ᵈ", e: "ᵉ", f: "ᶠ", g: "ᵍ", h: "ʰ", i: "ⁱ", j: "ʲ", k: "ᵏ", l: "ˡ", m: "ᵐ",
  n: "ⁿ", o: "ᵒ", p: "ᵖ", r: "ʳ", s: "ˢ", t: "ᵗ", u: "ᵘ", v: "ᵛ", w: "ʷ", x: "ˣ", y: "ʸ", z: "ᶻ",
};

const SUBSCRIPT: Record<string, string> = {
  "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
  "+": "₊", "-": "₋", "−": "₋", "=": "₌", "(": "₍", ")": "₎",
  a: "ₐ", e: "ₑ", h: "ₕ", i: "ᵢ", j: "ⱼ", k: "ₖ", l: "ₗ", m: "ₘ", n: "ₙ", o: "ₒ", p: "ₚ", r: "ᵣ",
  s: "ₛ", t: "ₜ", u: "ᵤ", v: "ᵥ", x: "ₓ",
};

const FRACTIONS: Record<string, string> = {
  "1/2": "½", "1/3": "⅓", "2/3": "⅔", "1/4": "¼", "3/4": "¾", "1/5": "⅕", "2/5": "⅖", "3/5": "⅗",
  "4/5": "⅘", "1/6": "⅙", "5/6": "⅚", "1/8": "⅛", "3/8": "⅜", "5/8": "⅝", "7/8": "⅞",
};

const ROOTS: Record<string, string> = { "2": "√", "3": "∛", "4": "∜" };

/** Accents over one letter: \hat{x} -> x̂ (one character where Unicode has it). */
const ACCENTS: Record<string, string> = {
  hat: "\u0302", widehat: "\u0302", check: "\u030c", tilde: "\u0303", widetilde: "\u0303", acute: "\u0301",
  grave: "\u0300", dot: "\u0307", ddot: "\u0308", dddot: "\u20db", breve: "\u0306", bar: "\u0304", mathring: "\u030a",
};

/* ------------------------------------------------------------------ *
 * Raised / lowered text
 * ------------------------------------------------------------------ */

const sup = (t: string) => SUP_ON + t + SUP_OFF;
const sub = (t: string) => SUB_ON + t + SUB_OFF;
const SCRIPTED = /\u001a[^\u001a-\u001d]*\u001b|\u001c[^\u001a-\u001d]*\u001d/g;
/** The text without its raised / lowered parts: what decides brackets. */
const bare = (t: string) => t.replace(SCRIPTED, "");

/** Maps every character, or returns null if one has no small form. */
function mapAll(text: string, table: Record<string, string>): string | null {
  let out = "";
  for (const ch of Array.from(text)) {
    const m = table[ch];
    if (m === undefined) return null;
    out += m;
  }
  return out;
}

/**
 * Attaches a power (^) or index (_) to what is written so far. A script
 * inside a script is written in Unicode small letters where they exist.
 */
function attach(base: string, arg: string, kind: "^" | "_"): string {
  const b = base.replace(/ +$/, "");
  // Small text is written tight: x^{n+1}, not x^{n + 1}.
  let t = arg.trim().replace(/ ([+−=±×·<>≤≥→]) /g, "$1");
  if (!t) return b;
  if (kind === "^" && /^[°∘]+$/.test(t)) return `${b}°`; // 90^\circ
  if (kind === "^" && /^′+$/.test(t)) return b + (t.length === 2 ? "″" : t.length === 3 ? "‴" : t); // f^{\prime}
  t = t
    .replace(/\u001a([^\u001b]*)\u001b/g, (_, s: string) => mapAll(s, SUPERSCRIPT) ?? `^${s}`)
    .replace(/\u001c([^\u001d]*)\u001d/g, (_, s: string) => mapAll(s, SUBSCRIPT) ?? `_${s}`);
  return b + (kind === "^" ? sup(t) : sub(t));
}

/* ------------------------------------------------------------------ *
 * Spacing, as TeX sets it: spaces typed inside math do not count;
 * relations (=, ≤, →) and binary operators (+, ×) get a space each side.
 * ------------------------------------------------------------------ */

const RELATIONS = new Set(Array.from("=<>≤≥≠≈≊≡≅∼≃∝≪≫≲≳≺≻⪯⪰≍≐≜≰≱≮≯≁≇∈∉∋⊂⊆⊃⊇⊊⊋⊈⊑⊒∣∤⊥∥∦⊢⊣⊨→←↔⇒⇐⇔↦⟶⟵⟷⟹⟸⟺⟼↑↓↕⇑⇓↗↘↖↙↪↩⇝⇌⇋⇀⇁↼↽⇄⇆↠↛↚⇏:"));
const BINARY = new Set(Array.from("+−±∓×·÷∘∪∩∖∧∨⊕⊖⊗⊘⊙⊔⊓⊎∗⋆†‡⋄⊼⊻≀"));
const OPENERS = new Set(Array.from("([{⟨⌊⌈|‖,"));
const BIG_OPS = new Set(Array.from("Σ∏∐∫∬∭⨌∮∯∰⋃⋂⨁⨂⨀⨄⋁⋀⨆"));

/** A piece of output: text, or a word that needs space around it. */
type Piece = string | { k: "func" | "bigop" | "frac"; s: string } | { k: "raw"; s: string };

class Out {
  s = "";
  /** A space is due before the next operand (after sin, ∫, a fraction). */
  gap: "func" | "op" | null = null;
  constructor(private readonly inScript: () => boolean) {}

  private prev(): string {
    const t = this.s.replace(/ +$/, "");
    return t.slice(-1);
  }

  /** "|" and "‖" open or close: a closing one ends an operand (|x| + 1). */
  private closes(bar: string): boolean {
    return this.s.split(bar).length % 2 === 1;
  }

  private operandBefore(): boolean {
    const p = this.prev();
    if (p === "|" || p === "‖") return this.closes(p);
    return p !== "" && !OPENERS.has(p) && !RELATIONS.has(p) && !BINARY.has(p);
  }

  push(piece: Piece): void {
    if (typeof piece !== "string") {
      if (piece.k === "raw") {
        this.s += piece.s;
        return;
      }
      if (piece.k === "func" || piece.k === "bigop") {
        if (this.operandBefore() || this.gap) this.s = this.s.replace(/ +$/, "") + " ";
        this.s += piece.s;
        this.gap = piece.k === "func" ? "func" : "op";
        return;
      }
      // A fraction or root after lim / sin is its operand: "lim (sin x)/x".
      if (this.gap && !this.s.endsWith(" ")) this.s += " ";
      this.gap = null;
      this.text(piece.s);
      this.gap = "op";
      return;
    }
    this.text(piece);
  }

  private text(a: string): void {
    if (!a) return;
    if (!this.inScript()) {
      if (RELATIONS.has(a)) {
        this.s = this.s.replace(/ +$/, "") + (this.s.trim() ? " " : "") + a + " ";
        this.gap = null;
        return;
      }
      if (BINARY.has(a)) {
        this.s = this.operandBefore() ? `${this.s.replace(/ +$/, "")} ${a} ` : this.s + a;
        this.gap = null;
        return;
      }
      if (a === ",") {
        this.s = `${this.s.replace(/ +$/, "")}, `;
        this.gap = null;
        return;
      }
    }
    if (this.gap) {
      const opens = /^[(\[]/.test(a) || ((a === "|" || a === "‖") && !this.closes(a));
      if (/^[^\s)\]},;.!:′″⟩⌋⌉|‖]/.test(a) || opens) {
        if (!(this.gap === "func" && opens) && !this.s.endsWith(" ")) this.s += " ";
      }
      this.gap = null;
    }
    this.s += a;
  }

  /** A power or index on what is written so far; any due space waits. */
  script(arg: string, kind: "^" | "_"): void {
    this.s = attach(this.s, arg, kind);
  }
}

/* ------------------------------------------------------------------ *
 * Math expression -> text
 * ------------------------------------------------------------------ */

/** "x+1" needs brackets after a root or around a fraction part; "x", "12", "x²" do not. */
// Built with RegExp: the "u" flag (for \p{...}) is not allowed in an es5 regex literal.
const ATOM = new RegExp("^[\\p{L}\\p{N}.,°!′″∞∂∇ℏ]+$|^\\(.*\\)$|^\\[.*\\]$|^[√∛∜][\\p{L}\\p{N}]+$|^[√∛∜]\\(.*\\)$", "u");
const FRACTION_PART = new RegExp(
  "^[\\p{N}.,]+$|^\\p{L}[′″]*$|^\\p{L}{3,}$|^\\p{L}\\([^()]*\\)$|^[dδ∂Δ]\\p{L}$|^\\(.*\\)$|^[√∛]?\\p{N}+$|^[√∛]\\p{L}$|^\\p{L}!$|^\\p{N}+!$|^[∂d]$",
  "u",
);

const wrap = (text: string) => (ATOM.test(bare(text)) ? text : `(${text})`);

/** A fraction part needs brackets unless it is one number, one letter or dx: (−b ± …)/(2a). */
const wrapPart = (text: string) => (FRACTION_PART.test(bare(text).trim()) ? text.trim() : `(${text.trim()})`);

const accent = (arg: string, mark: string, fallback: string) =>
  Array.from(bare(arg)).length === 1 ? (arg + mark).normalize("NFC") : `${arg}${fallback}`;

class Parser {
  private i = 0;
  private scriptDepth = 0;
  constructor(private readonly src: string) {}

  parse(): string {
    return this.until(null);
  }

  private newOut(): Out {
    return new Out(() => this.scriptDepth > 0);
  }

  /** Reads until `end` (a closing brace or bracket) or the end of input. */
  private until(end: "}" | "]" | null): string {
    const out = this.newOut();
    while (this.i < this.src.length) {
      const ch = this.src[this.i];
      if (end && ch === end) {
        this.i += 1;
        return out.s;
      }
      if (ch === "^" || ch === "_") {
        this.i += 1;
        out.script(this.scriptArgument(), ch);
        continue;
      }
      // {a \over b} / {n \choose k}: everything so far is the top.
      const infix = /^\\(over|choose|atop)(?![a-zA-Z])/.exec(this.src.slice(this.i, this.i + 8));
      if (infix) {
        this.i += infix[0].length;
        const top = out.s.trim();
        const bottom = this.until(end).trim();
        return infix[1] === "choose" ? `C(${top}, ${bottom})` : `${wrapPart(top)}/${wrapPart(bottom)}`;
      }
      out.push(this.atom());
    }
    return out.s;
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
    const piece = this.atom();
    return (typeof piece === "string" ? piece : piece.s).trim();
  }

  /** The argument of ^ or _, read as a script (no spacing around = in it). */
  private scriptArgument(): string {
    this.scriptDepth += 1;
    try {
      return this.argument();
    } finally {
      this.scriptDepth -= 1;
    }
  }

  /** An optional [argument], as in \sqrt[3]{x}. */
  private optional(): string | null {
    this.skipSpace();
    if (this.src[this.i] !== "[") return null;
    this.i += 1;
    return this.until("]").trim();
  }

  /** A following ^{...} or _{...} (limits of \underbrace, \xrightarrow...). */
  private following(kind: "^" | "_"): string | null {
    const save = this.i;
    this.skipSpace();
    if (this.src[this.i] !== kind) {
      this.i = save;
      return null;
    }
    this.i += 1;
    return this.scriptArgument();
  }

  private atom(): Piece {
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
    if (/\s/.test(ch)) {
      // Spaces typed in math do not show; TeX spaces it by meaning.
      this.skipSpace();
      return "";
    }
    this.i += 1;
    if (ch === "~") return { k: "raw", s: " " };
    if (ch === "&") return "";
    if (ch === "'") return "′";
    if (ch === "-") return "−";
    if (ch === "*") return "∗";
    return ch;
  }

  private command(): Piece {
    const m = /^\\([a-zA-Z]+\*?)|^\\(.)/.exec(this.src.slice(this.i));
    if (!m) {
      this.i += 1;
      return "";
    }
    this.i += m[0].length;
    if (m[2] !== undefined) {
      // \, \; \: \> \  spacing; \\ line break; \{ \} \% \$ \# \& \_ \| escapes.
      if (m[2] === "\\") {
        this.optional(); // \\[2pt]
        return { k: "raw", s: "\n" };
      }
      if (",;:> ".includes(m[2])) return { k: "raw", s: " " };
      if (m[2] === "!") return "";
      if (m[2] === "|") return "‖";
      return m[2];
    }
    const starred = m[1].endsWith("*");
    const name = starred ? m[1].slice(0, -1) : m[1];
    // A control word swallows the spaces after it (\Delta G -> ΔG).
    if (!DROPPED_ARG.has(m[1])) this.skipSpace();

    switch (name) {
      case "frac": case "dfrac": case "tfrac": case "cfrac": case "sfrac": {
        if (name === "cfrac") this.optional();
        const num = this.argument();
        const den = this.argument();
        const simple = FRACTIONS[`${bare(num)}/${bare(den)}`];
        if (simple && num === bare(num) && den === bare(den)) return simple;
        return { k: "frac", s: `${wrapPart(num)}/${wrapPart(den)}` };
      }
      case "binom": case "dbinom": case "tbinom":
        return { k: "frac", s: `C(${this.argument()}, ${this.argument()})` };
      case "sqrt": {
        const index = this.optional();
        const body = this.argument();
        const sign = index === null ? "√" : ROOTS[index] ?? `${sup(index)}√`;
        return { k: "frac", s: sign + wrap(body) };
      }
      case "mathbb": case "Bbb": case "mathds": {
        const arg = this.argument();
        return mapAll(arg, BLACKBOARD) ?? arg;
      }
      case "vec": case "overrightarrow": case "overleftrightarrow": {
        // An arrow over the letter (F⃗); over a longer name, after it (AB→).
        const arg = this.argument();
        return Array.from(bare(arg)).length === 1 ? `${arg}\u20d7` : `${arg}→`;
      }
      case "overleftarrow":
        return `${this.argument()}←`;
      case "bar": case "overline": {
        const arg = this.argument();
        return accent(arg, "\u0304", "‾");
      }
      case "underline": case "boxed": case "cancel": case "bcancel": case "xcancel": case "sout": case "fbox":
        return this.argument();
      case "underbrace": case "overbrace": case "underbracket": case "overbracket": {
        // The label under / over the brace is written beside it in brackets.
        const arg = this.argument();
        const note = this.following(name.startsWith("under") ? "_" : "^");
        return note ? `${arg} (${note})` : arg;
      }
      case "overset": case "stackrel": {
        const over = this.argument();
        return attach(this.argument(), over, "^");
      }
      case "underset": {
        const under = this.argument();
        return attach(this.argument(), under, "_");
      }
      case "xrightarrow": case "xleftarrow": case "xRightarrow": case "xLeftarrow": case "xleftrightarrow":
      case "xLeftrightarrow": case "xrightleftharpoons": case "xleftrightharpoons": case "xmapsto": case "xlongequal": {
        // Conditions over a reaction arrow: →(heat) written small above.
        const below = this.optional();
        const above = this.argument();
        const arrow = ({ xleftarrow: "←", xRightarrow: "⇒", xLeftarrow: "⇐", xleftrightarrow: "↔", xLeftrightarrow: "⇔", xrightleftharpoons: "⇌", xleftrightharpoons: "⇋", xmapsto: "↦", xlongequal: "=" } as Record<string, string>)[name] ?? "→";
        const label = [above, below].filter(Boolean).join(", ");
        return { k: "raw", s: ` ${label ? arrow + sup(label) : arrow} ` };
      }
      case "pmod":
        return { k: "raw", s: ` (mod ${this.argument()})` };
      case "mod": case "bmod":
        return { k: "raw", s: " mod " };
      case "tag":
        return { k: "raw", s: `   (${this.argument()})` };
      case "begin":
        return { k: "raw", s: this.environment(this.argument()) };
      case "end":
        this.argument();
        return "";
      case "textcolor": case "colorbox":
        this.argument();
        return this.argument();
      case "operatorname": case "mathop":
        return { k: "func", s: this.argument() };
      case "not": {
        const next = this.atom();
        const t = typeof next === "string" ? next : next.s;
        return ({ "=": "≠", "∈": "∉", "<": "≮", ">": "≯", "≡": "≢", "⊂": "⊄", "⊆": "⊈", "∼": "≁", "≅": "≇", "∣": "∤" } as Record<string, string>)[t] ?? t;
      }
      case "ce":
        return { k: "raw", s: chemistry(this.rawArgument()) };
      case "pu":
        return { k: "raw", s: units(this.rawArgument()) };
      case "textsuperscript":
        return sup(this.textArgument());
      case "textsubscript":
        return sub(this.textArgument());
      case "kern": case "mkern": case "hskip": case "mskip": case "mspace":
        // \kern1em, \mkern-3mu: a length, not an argument in braces.
        this.skipSpace();
        if (this.src[this.i] === "{") this.argument();
        else this.i += /^-?[\d.]+\s*[a-z]{2}/.exec(this.src.slice(this.i))?.[0].length ?? 0;
        return { k: "raw", s: " " };
    }

    if (name in ACCENTS) {
      const arg = this.argument();
      return accent(arg, ACCENTS[name], name === "dot" ? "′" : name === "ddot" ? "″" : name.includes("tilde") ? "~" : "^");
    }
    if (MATH_FONTS.has(name)) {
      const arg = this.argument();
      return name === "mathcal" || name === "mathscr" || name === "cal" ? mapAll(arg, CALLIGRAPHIC) ?? arg : arg;
    }
    if (TEXT_COMMANDS.has(name)) return this.textArgument();
    if (DROPPED_ARG.has(m[1]) || DROPPED_ARG.has(name)) {
      this.argument();
      return name.includes("space") || name.includes("skip") ? { k: "raw", s: " " } : "";
    }
    if (IGNORED.has(name)) {
      // \left( \right. : the delimiter after them is written, "." is invisible.
      if (this.src[this.i] === ".") this.i += 1;
      return "";
    }
    if (FUNCTIONS.has(name)) return { k: "func", s: name };
    const symbol = SYMBOLS[name];
    if (symbol !== undefined) {
      if (BIG_OPS.has(symbol)) return { k: "bigop", s: symbol };
      if (/^ +$/.test(symbol)) return { k: "raw", s: symbol };
      return symbol;
    }
    return name;
  }

  /** {...} taken as typed (for \ce, \pu). */
  private rawArgument(): string {
    this.skipSpace();
    if (this.src[this.i] !== "{") return this.atom() as string;
    let depth = 0;
    let out = "";
    for (; this.i < this.src.length; this.i += 1) {
      const ch = this.src[this.i];
      if (ch === "{" && depth++ === 0) continue;
      if (ch === "}" && --depth === 0) {
        this.i += 1;
        break;
      }
      out += ch;
    }
    return out;
  }

  /** \text{...}: spaces and words kept as typed; $...$ inside is math. */
  private textArgument(): string {
    const raw = this.rawArgument();
    return raw
      .replace(/\$([^$]+)\$/g, (_, m: string) => latexToText(m))
      .replace(/\\([%&_#${}])/g, "$1")
      .replace(/\\([a-zA-Z]+)\s*(\{\})?/g, (whole, cmd: string) => SYMBOLS[cmd] ?? (TEXT_COMMANDS.has(cmd) ? "" : whole))
      .replace(/[{}]/g, "")
      .replace(/~/g, " ");
  }

  /**
   * Matrices as [a b; c d]; cases as one line per case after "{"; align,
   * gather... as one line per row.
   */
  private environment(name: string): string {
    const env = name.replace(/\*$/, "");
    const endTag = `\\end{${name}}`;
    const stop = this.src.indexOf(endTag, this.i);
    let body = this.src.slice(this.i, stop < 0 ? undefined : stop);
    this.i = stop < 0 ? this.src.length : stop + endTag.length;
    // Column specs ({cc}, {2}) and table rules are not written.
    if (/^(array|tabular|alignat|alignedat|subarray|darray)$/.test(env)) body = body.replace(/^\s*\{[^}]*\}/, "");
    body = body.replace(/\\(hline|cline\{[^}]*\}|hdashline)/g, "");
    const rows = body.split(/\\\\(?:\s*\[[^\]]*\])?/).filter((row) => row.replace(/&/g, "").trim());
    if (/matrix$/.test(env) || env === "array" || env === "darray") {
      const inner = rows.map((row) => row.split("&").map((cell) => latexToText(cell)).join("  ")).join("; ");
      return env === "pmatrix" ? `(${inner})` : env === "vmatrix" ? `|${inner}|` : env === "Vmatrix" ? `‖${inner}‖` : env === "Bmatrix" ? `{${inner}}` : env === "matrix" || env === "smallmatrix" || env === "array" ? inner : `[${inner}]`;
    }
    if (env === "subarray") return rows.map((row) => latexToText(row)).join(", ");
    if (/cases$/.test(env)) {
      const lines = rows.map((row) => row.split("&").map((cell) => latexToText(cell)).filter(Boolean).join(",  "));
      return `{ ${lines.join("\n  ")}`;
    }
    // align, aligned, gather, split, equation, multline, eqnarray...: & only lines things up.
    return rows.map((row) => latexToText(row.replace(/&/g, " "))).join("\n");
  }
}

/** Spacing a student uses, after the parser's: no doubled or edge spaces. */
function tidy(text: string): string {
  return text
    .replace(/[ \t]+/g, " ")
    .replace(/ +\n/g, "\n")
    .replace(/\n +(?=\S)/g, (m) => (m.length > 2 ? "\n  " : "\n"))
    .replace(/([([⟨]) +/g, "$1")
    .replace(/ +([)\]⟩,;!])/g, "$1")
    .replace(/′′′/g, "‴")
    .replace(/′′/g, "″")
    .replace(/^ +| +$/g, "");
}

/** One math expression (without its $ delimiters) as handwriting text. */
export function latexToText(math: string): string {
  return tidy(new Parser(math).parse());
}

/* ------------------------------------------------------------------ *
 * Chemistry (mhchem): \ce{2H2 + O2 -> 2H2O}, \ce{SO4^2-}, \pu{25 m s-1}
 * ------------------------------------------------------------------ */

const CE_ARROWS: [RegExp, string][] = [
  [/<=>>|<<=>|<=>/g, " ⇌ "],
  [/<-->/g, " ⇄ "],
  [/<->/g, " ↔ "],
  [/->/g, " → "],
  [/<-/g, " ← "],
];

function chemistry(text: string): string {
  let src = text.trim();
  for (const [re, arrow] of CE_ARROWS) src = src.replace(re, arrow);
  return src
    .split(/(\s+)/)
    .map((token) => {
      if (/^\s+$/.test(token) || /^[→←↔⇌⇄+=]$/.test(token)) return token;
      if (token === "^") return "↑"; // gas given off
      if (token === "v") return "↓"; // precipitate
      return species(token);
    })
    .join("")
    .replace(/ +/g, " ")
    .trim();
}

/** One formula: 2H2O -> 2H₂O, SO4^2- -> SO₄²⁻, Fe^3+, (aq) kept. */
function species(token: string): string {
  if (/^\$.*\$$/.test(token)) return latexToText(token.slice(1, -1));
  let out = "";
  let i = 0;
  // Leading amount: 2H2O, 1/2O2.
  const coefficient = /^\d+(?:\/\d+)?(?=[A-Z(\[])/.exec(token);
  if (coefficient) {
    out += coefficient[0];
    i = coefficient[0].length;
  }
  while (i < token.length) {
    const ch = token[i];
    if (ch === "^") {
      const brace = token[i + 1] === "{";
      const end = brace ? token.indexOf("}", i) : token.length;
      const charge = token.slice(i + (brace ? 2 : 1), end < 0 ? undefined : end);
      out += sup(charge.replace(/-/g, "−"));
      i = end < 0 ? token.length : brace ? end + 1 : end;
      continue;
    }
    if (ch === "_") {
      const brace = token[i + 1] === "{";
      const end = brace ? token.indexOf("}", i) : i + 2;
      out += sub(token.slice(i + (brace ? 2 : 1), end));
      i = brace ? end + 1 : end;
      continue;
    }
    if (/\d/.test(ch) && /[A-Za-z)\]]/.test(token[i - 1] ?? "")) {
      const digits = /^\d+/.exec(token.slice(i))![0];
      out += sub(digits);
      i += digits.length;
      continue;
    }
    // A trailing charge right after the formula: Na+, Cl-, SO4 2-.
    if (/[+-]/.test(ch) && i === token.length - 1 && /[A-Za-z0-9)\]]/.test(token[i - 1] ?? "")) {
      out += sup(ch === "-" ? "−" : "+");
      i += 1;
      continue;
    }
    if (ch === "*" || (ch === "." && /[A-Z\d]/.test(token[i + 1] ?? ""))) {
      out += "·"; // hydrate: CuSO4*5H2O
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

/** Physical units: \pu{9.81 m s-2} -> 9.81 m s⁻². */
function units(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .map((t) => {
      const m = /^([A-Za-zµΩ°%]+)\^?\{?(-?\d+)\}?$/.exec(t);
      return m ? m[1] + sup(m[2].replace("-", "−")) : t.replace(/\\cdot|\*/g, "·");
    })
    .join(" ");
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
// Environments written without $ around them: \begin{aligned}...\end{aligned}.
const BARE_ENV = /\\begin\{([a-zA-Z]+\*?)\}([\s\S]*?)\\end\{\1\}/g;

// Commands that do something with arguments, beyond the symbol tables.
const STRUCTURAL = new Set([
  "frac", "dfrac", "tfrac", "cfrac", "binom", "dbinom", "tbinom", "sqrt", "mathbb", "vec", "overrightarrow",
  "hat", "widehat", "bar", "overline", "dot", "ddot", "tilde", "widetilde", "underline", "boxed", "pmod",
  "begin", "not", "ce", "pu", "underbrace", "overbrace", "overset", "underset", "stackrel", "xrightarrow",
  "xleftarrow", "operatorname", "textcolor", "check", "breve", "acute", "grave",
]);
const isMathCommand = (name: string) =>
  name in SYMBOLS || FUNCTIONS.has(name) || MATH_FONTS.has(name) || TEXT_COMMANDS.has(name) || IGNORED.has(name) || STRUCTURAL.has(name);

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

/** End of a script argument at `i`: {group}, (group), -digits, a number or one letter. */
function scriptEnd(s: string, i: number): number {
  if (s[i] === "{") return groupEnd(s, i);
  if (s[i] === "(") {
    // e^(x+1), as chats write powers in plain text.
    let depth = 0;
    for (let k = i; k < s.length; k += 1) {
      if (s[k] === "(") depth += 1;
      else if (s[k] === ")" && --depth === 0) return k + 1;
    }
    return -1;
  }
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
    } else if ((ch === "^" || (ch === "_" && line[i + 1] === "{")) && i > 0 && /[\w)\]}′\u001b\u001d]/.test(line[i - 1])) {
      end = scriptEnd(line, i + 1);
    }
    if (end > i) {
      const piece = line.slice(i, end);
      // A script attaches to what is already written: "x" + "^2" -> "x²".
      if (ch === "\\") out += latexToText(piece);
      else out = attach(out, latexToText(piece.slice(1).replace(/^\{([\s\S]*)\}$|^\(([\s\S]*)\)$/, "$1$2")), ch === "^" ? "^" : "_");
      i = end;
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}

/**
 * Plain-text indices as chats write them: a_n, x_1, v_0. Only a single
 * letter with a single-character index, in a word of its own, so
 * snake_case names, file names and web addresses stay as they are.
 */
function plainIndices(line: string): string {
  if (!line.includes("_")) return line;
  return line
    .split(/(\s+)/)
    .map((token) => (/[\/\\@]|:\/\/|\.\w/.test(token) ? token : token.replace(/(^|[^\w])([A-Za-zα-ωΑ-Ω])_([0-9A-Za-z])(?![\w])/g, (_, pre: string, base: string, index: string) => pre + base + sub(index))))
    .join("");
}

/* Unicode small characters (x², H₂O, 10⁻³ typed or pasted as text) become
 * raised / lowered text, so they are written in the page's handwriting. */
const UNSUPER: Record<string, string> = {};
const UNSUB: Record<string, string> = {};
for (const [k, v] of Object.entries(SUPERSCRIPT)) if (k !== "−") UNSUPER[v] = k === "-" ? "−" : k;
for (const [k, v] of Object.entries(SUBSCRIPT)) if (k !== "−") UNSUB[v] = k === "-" ? "−" : k;
const SUPER_RUN = new RegExp(`[${Object.keys(UNSUPER).join("")}]+`, "g");
const SUB_RUN = new RegExp(`[${Object.keys(UNSUB).join("")}]+`, "g");

function unicodeScripts(text: string): string {
  // Small characters already inside raised / lowered text stay as they are
  // (e^{−x²}: the ² is a power of a power).
  return text
    .split(/(\u001a[^\u001a-\u001d]*\u001b|\u001c[^\u001a-\u001d]*\u001d)/)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part
            .replace(SUPER_RUN, (run) => sup(Array.from(run).map((c) => UNSUPER[c]).join("")))
            .replace(SUB_RUN, (run) => sub(Array.from(run).map((c) => UNSUB[c]).join(""))),
    )
    .join("");
}

const HAS_MATH = new RegExp(`[\\\\$^]|_\\{|[A-Za-z]_[0-9A-Za-z]|[${Object.keys(UNSUPER).join("")}${Object.keys(UNSUB).join("")}]`);

/**
 * Replaces LaTeX math in text with handwriting math. Text without any
 * LaTeX is returned unchanged.
 */
export function convertLatex(text: string): string {
  if (!HAS_MATH.test(text)) return text;
  return unicodeScripts(
    text
      .replace(DISPLAY, (_, a?: string, b?: string) => latexToText(a ?? b ?? ""))
      .replace(INLINE_PAREN, (_, a: string) => latexToText(a))
      .replace(INLINE_DOLLAR, (_, pre: string, a: string) => pre + latexToText(a))
      .replace(BARE_ENV, (whole: string) => latexToText(whole))
      .split("\n")
      .map((line) => plainIndices(convertBare(line)))
      .join("\n"),
  );
}

/* ------------------------------------------------------------------ *
 * Marked text -> editor content and HTML
 * ------------------------------------------------------------------ */

/** Splits marked text into runs: { text, script: 1 raised / -1 lowered / 0 }. */
export function scriptRuns(text: string): { text: string; script: number }[] {
  const runs: { text: string; script: number }[] = [];
  let script = 0;
  let cur = "";
  for (const ch of Array.from(text)) {
    const next = ch === SUP_ON ? 1 : ch === SUB_ON ? -1 : ch === SUP_OFF || ch === SUB_OFF ? 0 : null;
    if (next === null) {
      cur += ch;
      continue;
    }
    if (cur) runs.push({ text: cur, script });
    cur = "";
    script = next;
  }
  if (cur) runs.push({ text: cur, script });
  return runs;
}

function markedToNodes(doc: Document, text: string): Node[] {
  return scriptRuns(text).map(({ text: t, script }) => {
    if (!script) return doc.createTextNode(t);
    const el = doc.createElement(script > 0 ? "sup" : "sub");
    el.textContent = t;
    return el;
  });
}

/* ------------------------------------------------------------------ *
 * Rendered math in pasted HTML
 * ------------------------------------------------------------------ */

const MO_MAP: Record<string, string> = { "-": "−", "\u2061": "", "\u2062": "", "\u2063": "", "\u2064": "", "*": "∗" };

/** MathML (MathJax, Word, Wikipedia without TeX) -> handwriting text. */
function mathmlToText(el: Element): string {
  const kids = Array.from(el.children);
  const all = () => kids.map(mathmlToText).join("");
  const text = (el.textContent ?? "").trim();
  switch (el.localName) {
    case "mi": case "mn": case "mtext": case "ms":
      return el.localName === "mtext" ? ` ${text} ` : text;
    case "mo": {
      const t = MO_MAP[text] ?? text;
      return RELATIONS.has(t) || BINARY.has(t) ? ` ${t} ` : t === "," ? ", " : t;
    }
    case "mspace": return " ";
    case "msup": return attach(mathmlToText(kids[0]), mathmlToText(kids[1]).trim(), "^");
    case "msub": return attach(mathmlToText(kids[0]), mathmlToText(kids[1]).trim(), "_");
    case "msubsup": case "munderover": {
      const base = mathmlToText(kids[0]);
      const limits = attach(attach(base, mathmlToText(kids[1]).trim(), "_"), mathmlToText(kids[2]).trim(), "^");
      // Σ, ∫ with limits: a space before what they act on.
      return BIG_OPS.has(base.trim()) || base.trim() === "∑" ? `${limits} ` : limits;
    }
    case "munder": {
      const base = mathmlToText(kids[0]);
      const limit = attach(base, mathmlToText(kids[1]).trim(), "_");
      return BIG_OPS.has(base.trim()) || FUNCTIONS.has(base.trim()) || base.trim() === "∑" ? `${limit} ` : limit;
    }
    case "mover": {
      const base = mathmlToText(kids[0]);
      const over = (kids[1]?.textContent ?? "").trim();
      if (/^[→⃗]$/.test(over)) return Array.from(bare(base)).length === 1 ? `${base}\u20d7` : `${base}→`;
      if (/^[\^ˆ̂]$/.test(over)) return accent(base, "\u0302", "^");
      if (/^[¯‾_̄]$/.test(over)) return accent(base, "\u0304", "‾");
      if (/^[˙.̇]$/.test(over)) return accent(base, "\u0307", "′");
      if (/^[¨̈]$/.test(over)) return accent(base, "\u0308", "″");
      if (/^[~˜̃]$/.test(over)) return accent(base, "\u0303", "~");
      return attach(base, mathmlToText(kids[1]).trim(), "^");
    }
    case "mfrac": return ` ${wrapPart(mathmlToText(kids[0]))}/${wrapPart(mathmlToText(kids[1]))} `;
    case "msqrt": return `√${wrap(all().trim())}`;
    case "mroot": return `${ROOTS[mathmlToText(kids[1]).trim()] ?? sup(mathmlToText(kids[1]).trim()) + "√"}${wrap(mathmlToText(kids[0]).trim())}`;
    case "mfenced": {
      const open = el.getAttribute("open") ?? "(";
      const close = el.getAttribute("close") ?? ")";
      return open + kids.map(mathmlToText).join(el.getAttribute("separators") ?? ", ") + close;
    }
    case "mtable": return kids.map((row) => Array.from(row.children).map((cell) => mathmlToText(cell).trim()).join("  ")).join("; ");
    case "annotation": case "annotation-xml": case "mphantom": return "";
    case "semantics": return kids[0] ? mathmlToText(kids[0]) : "";
    default: return kids.length ? all() : text;
  }
}

const TEX_ANNOTATION = 'annotation[encoding="application/x-tex"], annotation[encoding="TeX"]';

/** The formula of a rendered-math element as handwriting text. */
function formulaText(el: Element): string {
  const tex =
    el.getAttribute("data-math") ?? // Gemini
    el.getAttribute("data-latex") ?? // MathJax 4 and others
    el.querySelector(TEX_ANNOTATION)?.textContent ?? // KaTeX, Wikipedia, MathJax
    (el.matches('script[type^="math/tex"]') ? el.textContent : null); // MathJax 2
  if (tex != null) return latexToText(tex);
  const math = el.localName === "math" ? el : el.querySelector("math");
  if (math) return tidy(mathmlToText(math));
  const alt = el.getAttribute("alt") ?? el.getAttribute("aria-label");
  return alt ? latexToText(alt.replace(/^\{\\displaystyle\s*([\s\S]*)\}$/, "$1")) : (el.textContent ?? "");
}

// Outermost first, so each formula is replaced once.
const FORMULA_SELECTOR = [
  ".katex-display", ".katex", "[data-math]", ".math-inline", ".math-block", "mjx-container",
  'script[type^="math/tex"]', ".mwe-math-element", "math", "img.tex", "img[alt^='{\\\\displaystyle']",
  'img[src*="latex"]', 'img[src*="codecogs"]', 'img[src*="mathtex"]',
].join(", ");

/**
 * Pasted HTML with rendered math (KaTeX in ChatGPT, Claude and others,
 * Gemini, MathJax, MathML, Wikipedia) carries each formula two or three
 * times: as hidden source, as drawn symbols, as speech. Each formula
 * becomes its written text once; LaTeX left in the text is converted too.
 */
export function htmlMathToText(html: string): string {
  if (!/katex|<math|mjx|MathJax|data-math|math-inline|mwe-math|[\\$^]|[²³¹⁰-⁹₀-₉]/.test(html)) return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  // MathJax 2 draws next to its <script>: drop the drawing, keep the source.
  // (MathJax 3 wraps its formulas in <mjx-container class="MathJax">: kept.)
  if (doc.querySelector('script[type^="math/tex"]')) {
    doc.querySelectorAll(".MathJax_Preview, span.MathJax, div.MathJax_Display, span.MathJax_SVG, div.MathJax_SVG_Display, span.MathJax_CHTML").forEach((el) => el.remove());
  }
  doc.querySelectorAll(FORMULA_SELECTOR).forEach((el) => {
    if (!el.isConnected) return; // inside a formula already replaced
    const text = formulaText(el);
    const display = el.matches(".katex-display, .math-block, mjx-container[display='true'], math[display='block']");
    const parts = markedToNodes(doc, text.replace(/\n+/g, " "));
    if (display) {
      // A formula on its own line stays on its own line.
      const block = doc.createElement("p");
      block.append(...parts);
      el.replaceWith(block);
    } else el.replaceWith(...parts);
  });
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const changes: [Node, string][] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest("pre, code, sup, sub")) continue;
    const text = node.textContent ?? "";
    const converted = convertLatex(text);
    if (converted !== text) changes.push([node, converted]);
  }
  for (const [node, converted] of changes) (node as ChildNode).replaceWith(...markedToNodes(doc, converted));
  return doc.body.innerHTML;
}
