# PRD — Text-to-Handwriting Generator (Frontend-Only, Next.js)

**Version:** 1.0 (Draft)
**Stack:** Next.js (App Router) · React · TypeScript · Tailwind CSS
**Status:** For review

---

## 1. Overview

We are building a website that converts typed text into realistic handwritten documents — visually and functionally comparable to **texttohandwriting.com**, but with two deliberate differentiators:

1. **A fully interactive page editor** — the user can add, remove, and drag horizontal ruled lines, and draw/adjust vertical margin lines with explicit start/end control (from where to where on the page). This is our headline feature; the reference site only offers static paper templates.
2. **Our own proprietary handwritten fonts** — digitized from the handwriting documents shared by the team, packaged as downloadable font files users can also install on their own machines.

### 1.1 Hard constraints (non-negotiable)

| Constraint | Implication |
|---|---|
| **No backend** | No servers, no APIs, no auth, no database. Everything runs in the browser. |
| **No data storage** | User data is one-time/ephemeral. Nothing is persisted, uploaded, or logged. Session state lives in React state (and optionally `sessionStorage` for accidental-refresh recovery — cleared on tab close, never sent anywhere). |
| **Zero-cost infra** | Static hosting only (Vercel free tier / GitHub Pages / Netlify). Client-side rendering for generation. |

> **Privacy as a feature:** "Everything happens in your browser. Your text never leaves your device." This becomes a marketing point.

---

## 2. Goals & Non-Goals

### 2.1 Goals (MVP scope)
- G1: Type/paste text → preview a realistic handwritten page in real time.
- G2: Offer 4+ paper templates (blank, ruled notebook, assignment, decorated) matching the shared reference images.
- G3: Interactive line/margin editor: add, remove, drag horizontal lines; add/move/resize vertical lines with start–end control.
- G4: Offer our proprietary handwritten font(s) for use in the editor **and** as a downloadable file.
- G5: Multi-page documents with automatic pagination.
- G6: Export: per-page PNG and single multi-page PDF, client-side.
- G7: Custom paper upload (user's own paper image), custom font upload (.ttf/.otf/.woff2).

### 2.2 Non-goals (explicitly out of scope for v1)
- User accounts, saved documents, cloud sync.
- AI/procedural stroke generation (we use real font files, like the reference).
- Math equation rendering, tables, drawing/diagram tools (phase 2 candidates).
- Mobile-native apps.
- Monetization of any kind.

---

## 3. Competitor Inspection — texttohandwriting.com

Deep inspection of the reference site yields this feature inventory, which we treat as our **baseline**:

**Text input**
- Separate heading field + body/content field
- Paste from clipboard (Word/PDF copy-paste works)

**Typography**
- 8 handwriting font styles (neat, school-style, bold, etc.)
- Independent heading font size and content font size
- Ink color: blue, black, red
- (Our additions: line height, letter spacing, word spacing controls)

**Paper**
- Lined paper, plain paper, notebook-style paper templates
- Custom paper image upload

**Effects**
- Shadow effect, scanner-effect on output
- Resolution/DPI control for export

**Export**
- Download as image
- Multi-page support → merged PDF
- Library stack used by the open-source original: `html2canvas` (DOM→canvas) + `jsPDF` (images→PDF) — both pure client-side, confirming our no-backend approach is viable.

**Known weaknesses of the reference (our opportunities)**
- Lines and margins are **static per template** — users cannot adjust where writing lines sit. → Our interactive line editor.
- Only 8 fonts, all generic Google-Fonts-grade. → Our proprietary fonts.
- No per-page layout control. → Our per-page layout overrides.
- The original project is archived/read-only with known limitations (no randomized glyphs, math symbols unsupported) — we inherit those constraints knowingly.

---

## 4. Page Inventory (Site Map)

```
/                     Landing page (marketing + hero + CTA → editor)
/editor               Main tool: text input + live preview + line/margin editor
/fonts                Font gallery — preview our fonts, download font files
/templates            Paper template gallery (4 templates + custom upload)
/about                How it works, privacy promise, ethical-use disclaimer
```

**Marketing/landing** — hero, "how it works" (3 steps), feature grid, privacy statement, ethics note, footer links.

**/fonts** — each font shown as a live preview card ("The quick brown fox…"), glyph set viewer, download button (.ttf + .woff2 zip), and "Use in editor" deep link.

**/templates** — thumbnails of the four templates below; "Use this template" deep link into `/editor?t=<id>`.

---

## 5. Paper Templates (from shared reference images)

| ID | Name | Description (from references) |
|---|---|---|
| `blank` | Blank Page | Clean white A4, no ruling. |
| `ruled-notebook` | Ruled Notebook | Horizontal dark rules, **two red vertical margin lines**, spiral punch holes on the right edge (ref: image.png). |
| `assignment` | Assignment Sheet | White sheet with a **red ruled border frame**, stacked-sheets look, dense horizontal rules inside the frame (ref: image(1).png). |
| `decorated` | Decorated Lined | White sheet, horizontal rules, **multicolor striped border frame** around the page (ref: image(2).png). |

Each template ships as a **layout preset** (see §7) so every line/margin is individually editable by the user.

---

## 6. The Editor — Deep Spec (core of this PRD)

### 6.1 Layout: two panes
- **Left pane (controls):** tabs → *Text* | *Style* | *Lines & Margins* | *Paper* | *Export*
- **Right pane (canvas preview):** A4-ratio page (210×297mm → rendered at configurable zoom), live re-render on any change, page navigation for multi-page docs.

### 6.2 Text tab
- Heading field (optional) and body field (`<textarea>` or lightweight rich text: paragraphs, bold, lists).
- Word/character counter. Long text auto-paginates.
- Paste button, "load sample text" button.

### 6.3 Style tab
- Font family selector (our proprietary fonts + any user-uploaded font), with live preview in dropdown.
- Heading font size, content font size (pt/px steppers).
- Line height, letter spacing, word spacing (sliders, ±range).
- Ink color: preset swatches (blue/black/red) + custom color picker.
- Realism options (phase 1.5): slight per-character rotation/offset jitter via CSS transforms seeded per character — kept subtle; text remains selectable/searchable in DOM.

### 6.4 Lines & Margins tab — **headline feature**
Rendered as an overlay layer on the preview page. All interactions are drag-based with pointer events; no backend, all in React state.

**Horizontal ruled lines**
- **Add line:** click "Add line" → a new line spawns at a sensible default Y (below the last line); or click directly on the page at an empty Y position in "line edit mode".
- **Move line:** drag vertically. Live snap to other lines' Y (8px threshold) with a subtle guide indicator.
- **Delete line:** select line → Delete key or × button on the line.
- **Edit per line (inspector panel):** color, stroke width (0.5–2px), opacity, dash pattern (solid/dotted), start-X and end-X (a line can span the full width or a segment — e.g., only under a heading).
- **Distribute evenly:** given first-line Y, last-line Y, and count N → auto-space N lines between them. Critical for matching real notebook ruling.

**Vertical margin lines**
- **Add vertical line:** click "Add vertical line", then click-drag on the page to define **start point (top boundary) and end point (bottom boundary)** — the line is defined by *from where to where*, exactly as specified. Alternatively, a form: X position + top Y + bottom Y.
- **Move line:** drag horizontally to change X.
- **Resize endpoints:** drag the top handle to move the start boundary; drag the bottom handle to move the end boundary. Handles visible on selection.
- **Inspector:** color (default red for notebook margins), stroke width, opacity, dash.
- Default preset for `ruled-notebook`: two red vertical lines at ~18mm and ~170mm, spanning the full rule area (top rule → bottom rule).

**Content bounds**
- A *content box* (top-left X/Y, width, height) controls where text flows. Defaults derived from margin lines; user can adjust independently. Text wraps inside the box; overflow flows to the next page (or next content box).
- Optional **title-rule zone**: a rule directly under the heading with its own spacing control.

**Edit modes & UX safety**
- Modes: *Write* (default) / *Edit lines*. In Edit-lines mode, text layer is locked and lines become draggable; clear mode indicator + "Done" button.
- Undo/redo stack (in-memory) covering every line/margin/text/style action.
- Reset-to-template button.

### 6.5 Paper tab
- Template picker (4 presets) + custom paper upload (PNG/JPG, max ~10MB, object-fit: cover, user warned image stays local).
- Page size: A4 / US Letter. Orientation: portrait / landscape (phase 2 for landscape).
- Effects: paper shadow, scanner-effect toggle, export resolution (1×/2×/3× DPI multiplier).

### 6.6 Export tab
- "Generate" flow: render each page to canvas (via `html-to-image` or drawing directly to `<canvas>`), then:
  - Download current page as PNG/JPG.
  - Download all pages as **one merged PDF** (`jsPDF` — proven stack from the reference project).
- Progress indicator for multi-page renders; render offscreen.

---

## 7. Data Model (in-memory only)

```ts
interface PageLayout {
  id: string;
  size: 'A4' | 'Letter';            // portrait only in v1
  paper: { type: 'template' | 'custom'; templateId?: string; customImageDataUrl?: string };
  contentBox: { x: number; y: number; width: number; height: number }; // mm or px @96dpi
  horizontalLines: RuledLine[];
  verticalLines: VerticalLine[];
}

interface RuledLine {
  id: string;
  y: number;                        // position
  xStart: number; xEnd: number;     // segment support
  stroke: { color: string; width: number; opacity: number; dash: 'solid' | 'dotted' };
}

interface VerticalLine {
  id: string;
  x: number;                        // position
  yStart: number; yEnd: number;     // start/end boundaries — "from where to where"
  stroke: { color: string; width: number; opacity: number; dash: 'solid' | 'dotted' };
}

interface DocState {
  pages: PageLayout[];              // auto-generated by pagination, each overridable
  globalLayout: Omit<PageLayout, 'id'>; // shared defaults for new pages
  text: { heading: string; body: string };
  style: {
    fontId: string;                 // our fonts or user-uploaded
    headingSize: number; contentSize: number;
    lineHeight: number; letterSpacing: number; wordSpacing: number;
    inkColor: string;
    realism: { jitter: number; slant: number }; // 0 = off
  };
  effects: { pageShadow: boolean; scanner: boolean; exportScale: 1 | 2 | 3 };
}
```

- All coordinates in a fixed virtual pixel space (e.g., A4 @ 96dpi = 794×1123px), scaled by CSS zoom for preview.
- Pagination engine measures text height against `contentBox.height` and spawns new pages cloning `globalLayout` (or the previous page's layout — user choice).
- Persistence: **none** beyond React state; optional `sessionStorage` snapshot for crash recovery, cleared on tab close.

---

## 8. Rendering Pipeline

**Preview (live):** DOM-based — paper background (CSS/canvas) + absolutely positioned SVG/HTML lines layer + text layer styled with the selected font. Fast, selectable, accessible.

**Export (on demand):** serialize the same DOM per page with `html-to-image` → PNG dataURL per page → single `jsPDF` document → download. This mirrors the reference tool's proven architecture (html2canvas + jsPDF) and is 100% client-side.

*Alternative considered:* direct `<canvas>` drawing of text+lines (more control, harder rich text). Decision: DOM route for v1.

---

## 9. Font Strategy (our proprietary fonts)

### 9.1 Source & creation pipeline
1. Collect the team's handwritten documents (shared docs). **Note:** the three reference images currently shared are *page/background references* (ruled notebook, assignment sheet, decorated sheet), not glyph samples — we need handwriting samples (a filled A–Z/a–z/0–9/punctuation sheet per writer) to proceed.
2. Each writer fills a standard glyph template sheet (print + cursive).
3. Digitize: scan at ≥300dpi → vectorize glyphs (FontForge / Illustrator Image Trace / Calligraphr-assisted) → manual cleanup for consistent baselines, x-height, stroke weight.
4. Kern & space (handwriting fonts need loose, uneven kerning to look real); add OpenType ligatures for common pairs if time permits.
5. Export **TTF + WOFF2** (subset to Latin + common punctuation for web weight; full TTF offered as download).
6. Serve via `@font-face` (`font-display: swap`), self-hosted static files. License: team-owned, free for personal use; state terms on /fonts.

### 9.2 In-app font features
- Font picker with live previews and per-font "character set" modal.
- Download zip (TTF + WOFF2 + a one-line install README).
- **User-uploaded fonts:** file input (.ttf/.otf/.woff2, ≤10MB) parsed with `opentype.js` in-browser → registered via `FontFace` API → appears in picker, marked "My font". Parsed locally; file never uploaded.

### 9.3 Realism limitation (accepted)
Like the reference, a font repeats identical glyphs. Mitigation (phase 1.5): per-character jitter (rotation ±1.5°, x/y offset ±1px, scale ±2%) seeded deterministically per character index so re-renders are stable. Document this honestly on the site.

---

## 10. User Flow (happy path)

1. Land on `/` → click "Start writing" → `/editor`.
2. Paste assignment text → see it rendered on the ruled-notebook template in our handwriting font, blue ink.
3. Switch to *Edit lines* mode → drag the red margin line slightly right; add two extra ruled lines under the heading; adjust the first rule's start-X to create a title underline.
4. Switch to *Style* → tune line height until writing sits perfectly on the rules (snap assist: line-height stepper snaps to rule spacing).
5. Text overflows → page 2 auto-created with same layout; user tweaks page 2's top rule individually.
6. *Export* → merged PDF → print/submit. Close tab — nothing was stored.

---

## 11. Non-Functional Requirements

- **Privacy:** zero network calls carrying user content; verifiable in DevTools; state this on the site.
- **Performance:** editor interactive ≤100ms re-render; 20-page PDF export ≤30s on mid-range laptop.
- **Accessibility:** keyboard support for line inspector numeric inputs; contrast-compliant UI (the handwritten preview is exempt by nature).
- **Compatibility:** evergreen Chrome/Firefox/Safari/Edge; functional on mobile (editor usable, generation works).
- **i18n-ready:** copy externalized (Hindi + English in phase 2).

---

## 12. Milestones

| Milestone | Scope | Exit criteria |
|---|---|---|
| **M1 — Core engine** | Next.js scaffold, data model, DOM preview, pagination, one font, blank+ruled templates, PNG/PDF export | 3-page doc exports correctly to PDF |
| **M2 — Line/margin editor** | Add/move/delete/distribute horizontal lines; vertical lines with start–end handles; edit modes; undo/redo; inspector | User can reproduce all 4 reference templates from blank page |
| **M3 — Fonts & templates** | Proprietary fonts (2 writers) shipped + downloadable; all 4 templates as presets; custom paper & font upload | /fonts live with downloads; upload flow works offline |
| **M4 — Polish & launch** | Landing, /about, ethics note, realism jitter, scanner/shadow effects, perf pass, SEO | Lighthouse ≥90, zero-console-error demo, deployed on free static host |

---

## 13. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Font digitization takes longer than expected (manual cleanup) | Start with one writer/one style; ship with 2 fonts; Calligraphr to accelerate first pass |
| html-to-image cross-browser quirks (fonts in canvas) | Embed fonts as dataURLs at render time; fallback to native canvas renderer for export only |
| Long-doc performance | Virtualize page previews; render export pages sequentially offscreen |
| User expects "more real" output | Set expectations via FAQ (font-based realism limits); jitter feature helps |
| Copyright concern if "copying" third-party fonts | We digitize *our own team's handwriting* from shared documents — no third-party font files are copied |

---

## 14. Open Questions

1. How many writers/fonts for launch? (Proposal: 2 fonts, 1 per writer.)
2. Should per-page layout edits propagate to later pages automatically? (Proposal: ask user — "Apply to following pages? Y/N".)
3. sessionStorage crash-recovery: in or out for v1? (Proposal: in — it's still zero-backend.)
4. Dark mode for the editor UI? (Proposal: yes, trivial with Tailwind.)
