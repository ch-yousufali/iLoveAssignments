// Single source of truth for the glyph template sheets. make-template.js
// draws them; build-font.js reads filled scans with the exact same geometry.
// All sizes are pixels at 300 dpi on an A4 page.

export const DPI = 300;
export const PAGE_W = 2480;
export const PAGE_H = 3508;

const LOWER = "abcdefghijklmnopqrstuvwxyz";

const cells = (chars, variant = 1) => [...chars].map((char) => ({ char, variant }));

export const SHEETS = [
  {
    id: 1,
    title: "Letters, digits, punctuation",
    cells: cells(
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ" + LOWER + "0123456789" + ".,;:!?'\"-()/&@#%+=*[]<>$_{}|",
    ),
  },
  {
    id: 2,
    title: "Maths symbols and alternate letters",
    // variant 2/3 = a second and third way of writing the same letter; the
    // font cycles through them so repeated letters never look stamped.
    cells: [
      ...cells("±×÷≈≠≤≥∫∮∂∇ΣΠ∈∉⊂⊃∪∩∀∃∞√πθαβλμΔ°²³→"),
      ...cells(LOWER, 2),
      ...cells(LOWER, 3),
    ],
  },
  {
    id: 3,
    title: "Physics and maths: Greek letters and symbols",
    // What frontend/lib/latex.ts writes for physics answers (−, ·, ρ, ∏...)
    // that sheets 1 and 2 do not cover.
    cells: cells(
      "γδεζηκνξρστφχψω" + "ΓΘΛΞΦΨΩ" +
        "−·∓∝≡≅∼≪≫⊆⊇∅∴∵⊥∥∠△∏∬∭ℏℓ∘" +
        "½¼¾∛⁰¹⁴ⁿ⁻₀₁₂←↔⇒⇔⇌↑↓⟨⟩‖′″…ℝℕℤ~^`",
    ),
  },
  {
    id: 4,
    title: "More maths: logic, sets, brackets and arrows",
    cells: cells(
      "ιουϑϕϵ" +
        "∯∰∄¬∧∨⊕⊗⊙⊖⊘⊄⊊⊋⊢⊨≺≻≲≳≃≐≜≰≱⌊⌋⌈⌉∣∤ℂℚℙ∁ℵℜℑ℘∡⋯⋮⋱∗⋆†‡∎□■◇★✓✗" +
        "⇐⇑⇓↦↗↘↖↙↺↻⟶⟹↪⇋⇀",
    ),
  },
  {
    id: 5,
    title: "Science, money, punctuation, small numbers and letters",
    // Small raised / lowered characters: write them small, high (²) or low (₂).
    cells: cells(
      "µÅ℃℉‰№" +
        "₹₨€£¥¢₩₽₿" +
        "“”‘’«»¿¡§¶©®™•–—" +
        "⁵⁶⁷⁸⁹⁺⁼⁽⁾ⁱˣʸᵗ" +
        "₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓₙᵢⱼₖₘₜ" +
        "⅓⅔⅛⅜⅝⅞⅕",
    ),
  },
];

// One box per character across all sheets (variants aside).
{
  const seen = new Set();
  for (const s of SHEETS) {
    for (const { char, variant } of s.cells) {
      const key = `${char}#${variant}`;
      if (seen.has(key)) throw new Error(`"${char}" is on two sheets`);
      seen.add(key);
    }
  }
}

export const COLS = 10;
export const ROWS = 9;
for (const s of SHEETS) {
  if (s.cells.length > COLS * ROWS) throw new Error(`sheet ${s.id} has too many cells`);
}

// Registration squares: solid black, one per corner. Their centres are the
// reference points used to undo perspective/rotation from a phone photo.
export const MARK_SIZE = 70;
const MARK_INSET = 90; // page edge -> mark centre
export const MARK_CENTERS = [
  [MARK_INSET, MARK_INSET], // top-left
  [PAGE_W - MARK_INSET, MARK_INSET], // top-right
  [PAGE_W - MARK_INSET, PAGE_H - MARK_INSET], // bottom-right
  [MARK_INSET, PAGE_H - MARK_INSET], // bottom-left
];

export const GRID_LEFT = 150;
export const GRID_TOP = 420; // room for title + instructions
export const CELL_W = Math.floor((PAGE_W - 2 * GRID_LEFT) / COLS); // 218
export const CELL_H = Math.floor((PAGE_H - GRID_TOP - 150) / ROWS); // 326

// Each cell = a small label strip on top + the writing area below it.
export const LABEL_H = 48;
export const WRITE_H = CELL_H - LABEL_H;

// Guide lines as fractions of WRITE_H from the writing area's top. Capitals
// and ascenders reach ASC, lowercase bodies reach XH, everything sits on BASE,
// descenders (g, j, p, q, y) drop towards the bottom.
export const GUIDE_ASC = 0.28;
export const GUIDE_XH = 0.5;
export const GUIDE_BASE = 0.72;

// Ink this close to a cell edge is ignored, so the printed border never
// leaks into a glyph.
export const CELL_PAD = 10;

/** Writing area {x, y, w, h} of cell `index` on the canonical page. */
export function cellRect(index) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  return {
    x: GRID_LEFT + col * CELL_W,
    y: GRID_TOP + row * CELL_H + LABEL_H,
    w: CELL_W,
    h: WRITE_H,
  };
}
