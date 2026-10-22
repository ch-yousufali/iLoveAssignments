"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { Slice } from "@tiptap/pm/model";
import { NodeSelection } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import Placeholder from "@tiptap/extension-placeholder";
import TextAlign from "@tiptap/extension-text-align";
import Toolbar from "./Toolbar";
import SponsoredLink from "@/components/ads/SponsoredLink";
import Logo from "@/components/site/Logo";
import ThemeToggle from "@/components/site/ThemeToggle";
import PdfExportDialog from "./PdfExportDialog";
import MoreMenu from "./MoreMenu";
import PagePreview from "./PagePreview";
import GraphDialog from "./GraphDialog";
import { Figure, FigureStyle, type FigureStorage } from "./FigureNode";
import { getHandwritingFont, HANDWRITING_FONTS } from "@/lib/fonts";
import { hashString, layoutContent, paginate, resetMeasurements, tabsToTable } from "@/lib/handwriting";
import { DEFAULT_FIGURE, htmlCodeToFigures, importPicture, pictureFiles, type FigureAttrs } from "@/lib/figures";
import { htmlMathToText } from "@/lib/latex";
import { exportPagesToPdf } from "@/lib/pdf";
import { detectPlot, plotFromTable, type PlotSpec } from "@/lib/plot";
import { docToLayoutText, LatexMath, Marker, Subscript, Superscript, TextSize, textToDoc, Underline } from "@/lib/richtext";
import {
  DEFAULT_SETTINGS,
  baseFontSizePx,
  computeGeometry,
  getInkColor,
  getPageFormat,
  getPaperTemplate,
  PAPER_TEMPLATES,
  type EditorSettings,
} from "@/lib/paper";

const SAMPLE_TEXT = `Name: ______________________

Roll No: ___________________

[marker=black]Question 1[/marker]

Explain the concept of energy conservation with a suitable example. Energy can neither be created nor destroyed; it only changes from one form to another. In a closed system, the total energy remains constant over time, which is why a pendulum keeps swinging until friction gradually converts its mechanical energy into heat.

[marker=black]Question 2[/marker]

Describe the process of photosynthesis and list the conditions required for it. Green plants convert carbon dioxide and water into glucose and oxygen in the presence of sunlight and chlorophyll, storing light energy as chemical energy.

[marker=black]Question 3[/marker]

Write a short note on the importance of water conservation and suggest two practical ways to reduce daily water waste at home.

**Daily water-saving plan**

| Activity | Simple action | Expected result |
| --- | --- | --- |
| Brushing teeth | Turn off the tap while brushing | Saves water every morning and night |
| Washing vegetables | Collect leftover water in a bowl | Reusable water for plants |
| Cleaning outdoor areas | Use a bucket instead of a running hose | Reduces unnecessary water waste |`;

const SAMPLE_DOC = textToDoc(SAMPLE_TEXT);
const SAMPLE_LAYOUT_TEXT = docToLayoutText(SAMPLE_DOC);

// Only what the handwriting can show: no italic, strike, code or quotes.
const EDITOR_EXTENSIONS = [
  StarterKit.configure({ italic: false, strike: false, code: false, codeBlock: false, blockquote: false, horizontalRule: false }),
  Underline,
  Marker,
  TextSize,
  Superscript,
  Subscript,
  LatexMath,
  Figure,
  // Ctrl+Shift+L / E / R, like Docs.
  TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right"] }),
  Table.configure({ resizable: false }),
  TableRow,
  TableHeader,
  TableCell,
  Placeholder.configure({ placeholder: "Paste or type your text here..." }),
];

/** Longest the preview waits for a font before drawing with what it has. */
const FONT_WAIT_MS = 2500;

export default function EditorWorkspace() {
  // The editor document as layout text (see lib/richtext).
  const [content, setContent] = useState(SAMPLE_LAYOUT_TEXT);
  const [settings, setSettings] = useState<EditorSettings>(DEFAULT_SETTINGS);
  const [fontsReady, setFontsReady] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [mobileView, setMobileView] = useState<"write" | "preview">("write");
  // The graph maker: editing the figure at pos, or adding a new one.
  const [graph, setGraph] = useState<{ pos: number | null; editing: FigureAttrs | null; prefill: PlotSpec | null } | null>(null);

  // Both render from the preview pages, which must be laid out (not
  // display:none, as on the phone Write tab) to be printed or captured.
  const openPdf = () => {
    setMobileView("preview");
    setPdfOpen(true);
  };
  const printPages = () => {
    setMobileView("preview");
    setTimeout(() => window.print(), 100);
  };

  const editor = useEditor({
    extensions: EDITOR_EXTENSIONS,
    content: SAMPLE_DOC,
    // Rendered on the client only; avoids a hydration mismatch in Next.
    immediatelyRender: false,
    editorProps: {
      attributes: { class: "rich-editor", "aria-label": "Your content", spellcheck: "false" },
      // Rich pastes (web pages, AI chats, Word, Excel, Sheets) arrive as
      // HTML and keep their bold text and tables. Plain text is read as
      // markdown, so "**bold**" and "| a | b |" rows from an AI chat arrive
      // formatted instead of as symbols; tab-separated rows become a table.
      // Math copied from a rendered chat answer (KaTeX / MathML) arrives as
      // written math instead of doubled symbols.
      // Plotting code in a chat answer arrives as the graph it draws.
      transformPastedHTML: (html) => htmlCodeToFigures(htmlMathToText(html)),
      handlePaste: (view, event) => {
        const data = event.clipboardData;
        // A copied picture (Copy image, a screenshot) goes in as a figure.
        const files = pictureFiles(data);
        if (files.length && !data?.getData("text/plain").trim()) {
          insertPictures(files, null);
          return true;
        }
        if (!data || data.getData("text/html")) return false;
        const text = data.getData("text/plain");
        if (!text) return false;
        const doc = view.state.schema.nodeFromJSON(textToDoc(tabsToTable(text) ?? text));
        const first = doc.firstChild;
        const last = doc.lastChild;
        // Open ends let a single pasted line flow into the current paragraph.
        const slice = new Slice(doc.content, first?.type.name === "paragraph" ? 1 : 0, last?.type.name === "paragraph" ? 1 : 0);
        view.dispatch(view.state.tr.replaceSelection(slice).scrollIntoView());
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = moved ? [] : pictureFiles(event.dataTransfer);
        if (!files.length) return false;
        event.preventDefault();
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
        insertPictures(files, at ? at.pos : null);
        return true;
      },
    },
    onUpdate: ({ editor }) => setContent(docToLayoutText(editor.getJSON())),
  });

  /** Where a new figure goes: after the block holding the cursor (or at pos). */
  const figureSpot = (pos: number | null): number => {
    if (!editor) return 0;
    const $pos = pos === null ? editor.state.selection.$to : editor.state.doc.resolve(pos);
    return $pos.depth >= 1 ? $pos.after(1) : $pos.pos;
  };

  const insertFigure = (attrs: FigureAttrs, pos: number | null) =>
    editor?.chain().insertContentAt(figureSpot(pos), { type: "figure", attrs }).run();

  // Late-bound: the paste and drop handlers above run after the editor exists.
  async function insertPictures(files: File[], pos: number | null) {
    for (const file of files) {
      try {
        const { src, aspect } = await importPicture(file);
        insertFigure({ ...DEFAULT_FIGURE, kind: "image", src, aspect }, pos);
      } catch {
        // Not a readable picture: nothing to add.
      }
    }
  }

  /**
   * The Graph button: edits a selected graph, or starts a new one from
   * what is selected (equations, plotting code) or the table the cursor
   * is in (its numbers become points).
   */
  const openGraph = () => {
    if (!editor) return;
    const { selection } = editor.state;
    if (selection instanceof NodeSelection && selection.node.type.name === "figure") {
      setGraph({ pos: selection.from, editing: selection.node.attrs as FigureAttrs, prefill: null });
      return;
    }
    let prefill: PlotSpec | null = null;
    const { $from } = selection;
    for (let d = $from.depth; d > 0 && !prefill; d -= 1) {
      const node = $from.node(d);
      if (node.type.name !== "table") continue;
      const rows: string[][] = [];
      node.forEach((row) => {
        const cells: string[] = [];
        row.forEach((cell) => cells.push(cell.textContent));
        rows.push(cells);
      });
      prefill = plotFromTable(rows);
    }
    if (!prefill && !selection.empty) prefill = detectPlot(editor.state.doc.textBetween(selection.from, selection.to, "\n"));
    setGraph({ pos: null, editing: null, prefill });
  };

  const saveGraph = (attrs: FigureAttrs) => {
    if (!editor || !graph) return;
    if (graph.pos !== null) {
      const { tr } = editor.state;
      editor.view.dispatch(tr.setNodeMarkup(graph.pos, undefined, attrs));
    } else {
      insertFigure(attrs, null);
    }
    setGraph(null);
    editor.commands.focus();
  };

  useEffect(() => {
    if (!editor) return;
    (editor.storage.figure as FigureStorage).onEdit = (pos, attrs) => setGraph({ pos, editing: attrs, prefill: null });
  }, [editor]);

  const loadText = (text: string) => editor?.chain().setContent(textToDoc(text), true).focus("start").run();

  // Deep links: /editor?font=<id>&paper=<id> (e.g. "Use in editor" links).
  // Read once on mount; unknown ids are ignored.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const patch: Partial<EditorSettings> = {};
    const fontId = params.get("font");
    if (fontId && HANDWRITING_FONTS.some((f) => f.id === fontId)) patch.fontId = fontId;
    const paper = params.get("paper");
    const template = PAPER_TEMPLATES.find((p) => p.id === paper);
    if (template) {
      patch.paperStyle = template.id;
      patch.lineHeight = template.defaultLineHeight;
    }
    if (Object.keys(patch).length) setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const geometry = useMemo(() => computeGeometry(settings), [settings]);
  const font = getHandwritingFont(settings.fontId);
  const inkValue = getInkColor(settings.inkColorId, settings.customInk).value;
  // Graphs and pictures in the editor show the toolbar's handwriting and ink.
  const figureStyle = useMemo(() => ({ ink: inkValue, fontStack: font.stack }), [inkValue, font.stack]);

  // Fonts: wait only for the font in use (and its fallback), never for all
  // of them, and never longer than FONT_WAIT_MS. Waiting on every font made
  // one slow or blocked font file keep "Preparing fonts" up forever. When a
  // font arrives later, measurements are reset and the pages re-laid out.
  const [fontEpoch, setFontEpoch] = useState(0);
  useEffect(() => {
    const refresh = () => {
      resetMeasurements();
      setFontEpoch((n) => n + 1);
    };
    document.fonts.addEventListener("loadingdone", refresh);
    return () => document.fonts.removeEventListener("loadingdone", refresh);
  }, []);

  useEffect(() => {
    let alive = true;
    const families = font.stack.split(",").map((f) => f.trim()).filter((f) => f && f !== "sans-serif");
    const timer = setTimeout(() => alive && setFontsReady(true), FONT_WAIT_MS);
    Promise.all(families.map((f) => document.fonts.load(`18px ${f}`).catch(() => []))).then(() => {
      if (!alive) return;
      clearTimeout(timer);
      resetMeasurements();
      setFontEpoch((n) => n + 1);
      setFontsReady(true);
    });
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [font.stack]);

  // font-size is fitted to the ruling gap (lineHeight), then scaled by Text size.
  const fontSizePx = baseFontSizePx(geometry.lineHeight, font.sizeRatio, settings.textSize);

  // Typing stays instant on long documents: React lays the pages out with
  // the latest text when it has a moment, not on every keystroke.
  const layoutText = useDeferredValue(content);

  const lines = useMemo(() => {
    if (!fontsReady) return [];
    return layoutContent(layoutText, {
      // Full stack, so characters a font lacks are measured in the same
      // fallback font the page renders them with.
      fontFamily: font.stack,
      fontSize: fontSizePx,
      letterSpacing: settings.letterSpacing,
      wordSpacing: settings.wordSpacing,
      maxWidth: geometry.contentWidth,
    }, font.alternates, { lineHeight: geometry.lineHeight, linesPerPage: geometry.linesPerPage });
    // fontEpoch: not read here, but a font finishing loading changes every
    // measurement, so the layout must be redone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontsReady, fontEpoch, layoutText, font.stack, font.alternates, fontSizePx, settings.letterSpacing, settings.wordSpacing, geometry.contentWidth, geometry.lineHeight, geometry.linesPerPage]);

  const pages = useMemo(() => paginate(lines, geometry.linesPerPage), [lines, geometry.linesPerPage]);
  const contentSeed = useMemo(() => hashString(layoutText), [layoutText]);

  const format = getPageFormat(settings.formatId);
  // Explicit mm dimensions cover every format, including Foolscap.
  const pageSize = `${format.widthMm}mm ${format.heightMm}mm`;

  // The PDF is rendered from the very pages shown in the preview.
  const getPreviewPages = useCallback(
    () => Array.from(document.querySelectorAll<HTMLElement>(".print-area .page")),
    [],
  );
  const pdfFormat = useMemo(() => ({ widthMm: format.widthMm, heightMm: format.heightMm }), [format.widthMm, format.heightMm]);

  const handleSettingsChange = (patch: Partial<EditorSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      // Switching paper resets the ruling gap to that template's default.
      if (patch.paperStyle && patch.paperStyle !== prev.paperStyle && patch.lineHeight === undefined) {
        next.lineHeight = getPaperTemplate(patch.paperStyle).defaultLineHeight;
      }
      return next;
    });
  };

  const plainText = editor?.getText({ blockSeparator: "\n" }) ?? "";
  const wordCount = plainText.trim() ? plainText.trim().split(/\s+/).length : 0;
  const charCount = plainText.length;

  return (
    // dvh: the visible height on phones, so the bottom of the editor is never
    // hidden behind the browser's address bar.
    <div className="flex h-dvh flex-col bg-stone-50">
      <header className="print-hide flex items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <a href="/" className="flex shrink-0 items-center gap-2">
            <Logo className="text-[16px]" />
          </a>
          <span className="ml-1 hidden rounded-full border border-stone-200 px-2.5 py-0.5 text-[11px] font-medium text-stone-500 lg:inline">
            Editor
          </span>
        </div>

        {/* Sponsor link in the header on laptops and up; smaller screens show it at the bottom. */}
        <SponsoredLink className="hidden min-w-0 truncate lg:block" />

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {/* Secondary actions: buttons from sm up, a "More" menu on phones. */}
          <div className="hidden items-center gap-2 sm:flex">
            <button type="button" onClick={() => loadText("")} className="whitespace-nowrap rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-stone-600 transition hover:border-stone-300 hover:bg-stone-50">
              Clear
            </button>
            <button type="button" onClick={() => loadText(SAMPLE_TEXT)} className="whitespace-nowrap rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-stone-600 transition hover:border-stone-300 hover:bg-stone-50">
              Load sample
            </button>
            <button type="button" onClick={printPages} className="whitespace-nowrap rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-stone-600 transition hover:border-stone-300 hover:bg-stone-50">
              Print
            </button>
          </div>
          <MoreMenu
            items={[
              { label: "Clear", onSelect: () => loadText("") },
              { label: "Load sample", onSelect: () => loadText(SAMPLE_TEXT) },
              { label: "Print", onSelect: printPages },
            ]}
          />
          <button
            type="button"
            onClick={openPdf}
            disabled={!fontsReady || pages.length === 0}
            className="whitespace-nowrap rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-paper transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 sm:px-4"
          >
            <span className="sm:hidden">Download</span>
            <span className="hidden sm:inline">Download PDF</span>
          </button>
        </div>
      </header>

      {/* Google Docs-style layout: toolbar on top, text and preview side by side below. */}
      <div className="print-hide">
        <div className="hidden md:block">
          <Toolbar settings={settings} onChange={handleSettingsChange} editor={editor} onGraph={openGraph} />
        </div>
        {/* Phones: the same compact toolbar on both the Write and Preview tabs. */}
        <div className="md:hidden">
          <Toolbar settings={settings} onChange={handleSettingsChange} editor={editor} onGraph={openGraph} phone />
        </div>
      </div>

      {/* Phones: Write and Preview take turns using the whole screen. */}
      <div role="tablist" aria-label="Editor view" className="print-hide grid grid-cols-2 gap-1 border-b border-stone-200 bg-white p-1.5 md:hidden">
        {(["write", "preview"] as const).map((view) => (
          <button
            key={view}
            type="button"
            role="tab"
            aria-selected={mobileView === view}
            onClick={() => setMobileView(view)}
            className={`rounded-lg py-2 text-sm font-medium transition ${
              mobileView === view ? "bg-stone-900 text-white" : "text-stone-500 hover:bg-stone-100"
            }`}
          >
            {view === "write" ? "Write" : `Preview${pages.length ? ` (${pages.length} ${pages.length === 1 ? "page" : "pages"})` : ""}`}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <section className={`print-hide ${mobileView === "write" ? "flex" : "hidden"} max-md:animate-fade-in min-h-0 flex-1 flex-col bg-white md:flex md:w-[40%] md:min-w-[320px] md:max-w-[560px] md:flex-none md:border-r md:border-stone-200`}>
          {/* Mirrors the preview's top bar so both panes line up. */}
          <div className="flex h-11 shrink-0 items-center border-b border-stone-200 bg-white px-4">
            <span className="text-sm font-medium text-stone-700">Paste your content here</span>
            <span className="ml-auto hidden text-xs text-stone-400 xl:inline">Select text, then style it from the toolbar</span>
          </div>
          <div className="min-h-0 flex-1 p-4">
            <FigureStyle.Provider value={figureStyle}>
              <EditorContent
                editor={editor}
                className="scroll-thin h-full overflow-y-auto overscroll-contain rounded-xl border border-stone-200 bg-stone-50 text-[15px] leading-relaxed text-stone-800 transition focus-within:border-stone-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-stone-100"
              />
            </FigureStyle.Provider>
          </div>
          <div className="flex items-center justify-between border-t border-stone-200 px-4 py-2.5 text-xs text-stone-400">
            <span>
              {wordCount} {wordCount === 1 ? "word" : "words"}
            </span>
            <span>{charCount} characters</span>
          </div>
        </section>

        <main className={`print-area ${mobileView === "preview" ? "block" : "hidden"} max-md:animate-fade-in min-h-0 min-w-0 flex-1 md:block print:block`}>
          <PagePreview
            pages={pages}
            geometry={geometry}
            settings={settings}
            contentSeed={contentSeed}
            isLoading={!fontsReady}
          />
        </main>
      </div>

      <SponsoredLink className="border-t border-stone-200 bg-white px-4 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 lg:hidden" />

      {graph && (
        <GraphDialog
          editing={graph.editing}
          prefill={graph.prefill}
          ink={inkValue}
          fontStack={font.stack}
          onClose={() => setGraph(null)}
          onSave={saveGraph}
        />
      )}

      {pdfOpen && (
        <PdfExportDialog
          onClose={() => setPdfOpen(false)}
          build={(onProgress, isCancelled) => exportPagesToPdf(getPreviewPages(), pdfFormat, onProgress, isCancelled)}
          filename="handwritten-pages.pdf"
        />
      )}

      <style>{`@page { size: ${pageSize}; margin: 0; }`}</style>
    </div>
  );
}
