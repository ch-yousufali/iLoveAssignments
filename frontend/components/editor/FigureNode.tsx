"use client";

import { useEffect, useRef, useState } from "react";
import { mergeAttributes, Node } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { DEFAULT_FIGURE, FIGURE_SIZES, importPicture, PLOT_ASPECT, type FigureAttrs } from "@/lib/figures";
import { FigureView } from "./FigureView";

/** Pictures smaller than this are icons or avatars from a pasted page, not graphs. */
const MIN_PICTURE_PX = 48;

export interface FigureStorage {
  /** Opens the graph maker on this figure (set by the editor page). */
  onEdit: ((pos: number, attrs: FigureAttrs) => void) | null;
}

const PREVIEW_INK = "#1e3a8a";

function FigureNodeView({ node, updateAttributes, deleteNode, selected, editor, getPos }: NodeViewProps) {
  const attrs = node.attrs as FigureAttrs;
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setWidth(Math.max(160, Math.min(box.clientWidth, 520))));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // A picture pasted from a web page arrives as its web address: copy it
  // into the document now, so it still prints after the page is gone.
  useEffect(() => {
    if (attrs.kind !== "image" || !attrs.src || attrs.src.startsWith("data:")) return;
    let alive = true;
    importPicture(attrs.src)
      .then(({ src, aspect }) => {
        if (!alive) return;
        const img = new Image();
        img.onload = () => {
          if (!alive) return;
          if (Math.max(img.naturalWidth, img.naturalHeight) < MIN_PICTURE_PX) deleteNode();
          else updateAttributes({ src, aspect });
        };
        img.src = src;
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [attrs.kind, attrs.src, deleteNode, updateAttributes]);

  const storage = editor.storage.figure as FigureStorage;
  const edit = () => {
    const pos = typeof getPos === "function" ? getPos() : undefined;
    if (typeof pos === "number") storage.onEdit?.(pos, attrs);
  };

  const button = "rounded-md px-2 py-1 text-[12px] font-medium transition";
  const height = width / (attrs.aspect || PLOT_ASPECT);

  return (
    <NodeViewWrapper
      contentEditable={false}
      data-drag-handle
      className={`figure-node my-2 rounded-xl border bg-white p-2 ${selected ? "border-brand-500 ring-2 ring-brand-100" : "border-stone-200"}`}
    >
      <div ref={boxRef} className="flex justify-center" onDoubleClick={attrs.kind === "plot" ? edit : undefined}>
        {failed ? (
          <p className="p-3 text-[13px] leading-relaxed text-stone-600">
            This picture is locked by the website it came from, so it could not be copied. Right-click (or press and hold) the picture
            there, choose <strong>Copy image</strong>, then paste it here.
          </p>
        ) : attrs.kind === "image" ? (
          attrs.src.startsWith("data:") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={attrs.src} alt="Picture on your page" style={{ maxHeight: 280, maxWidth: "100%" }} />
          ) : (
            <p className="p-3 text-[13px] text-stone-500">Copying the picture...</p>
          )
        ) : (
          <FigureView figure={attrs} width={width} height={height} ink={PREVIEW_INK} fontStack="inherit" fontSize={15} />
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-stone-100 pt-2" onMouseDown={(e) => e.preventDefault()}>
        {attrs.kind === "plot" && (
          <button type="button" onClick={edit} className={`${button} bg-stone-900 text-white hover:bg-stone-700`}>
            Edit graph
          </button>
        )}
        {!failed && (
          <span className="flex items-center rounded-lg bg-stone-100 p-0.5" role="group" aria-label="Size on the page">
            {FIGURE_SIZES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={attrs.size === s.id}
                onClick={() => updateAttributes({ size: s.id })}
                className={`${button} ${attrs.size === s.id ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}
              >
                {s.label}
              </button>
            ))}
          </span>
        )}
        {attrs.kind === "image" && !failed && (
          <span className="flex items-center rounded-lg bg-stone-100 p-0.5" role="group" aria-label="Picture colours">
            {(
              [
                ["ink", "Pen ink"],
                ["color", "Original colours"],
              ] as const
            ).map(([look, label]) => (
              <button
                key={look}
                type="button"
                aria-pressed={attrs.look === look}
                onClick={() => updateAttributes({ look })}
                className={`${button} ${attrs.look === look ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}
              >
                {label}
              </button>
            ))}
          </span>
        )}
        <button type="button" onClick={deleteNode} className={`${button} ml-auto text-brand-700 hover:bg-brand-50`}>
          Remove
        </button>
      </div>
    </NodeViewWrapper>
  );
}

const num = (v: string | null, fallback: number) => {
  const n = v === null ? NaN : parseFloat(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/** A graph or picture in the text, drawn on the page by the layout. */
export const Figure = Node.create<Record<string, never>, FigureStorage>({
  name: "figure",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addStorage() {
    return { onEdit: null };
  },

  addAttributes() {
    // Written out once, as data-* attributes, by renderHTML below.
    const hidden = { renderHTML: () => ({}) };
    return {
      kind: { default: DEFAULT_FIGURE.kind, parseHTML: (el) => el.getAttribute("data-figure") ?? "image", ...hidden },
      plot: { default: "", parseHTML: (el) => el.getAttribute("data-plot") ?? "", ...hidden },
      src: { default: "", parseHTML: (el) => el.getAttribute("data-src") ?? el.getAttribute("src") ?? "", ...hidden },
      aspect: {
        default: PLOT_ASPECT,
        parseHTML: (el) =>
          el.hasAttribute("data-aspect")
            ? num(el.getAttribute("data-aspect"), PLOT_ASPECT)
            : num(el.getAttribute("width"), 0) && num(el.getAttribute("height"), 0)
              ? num(el.getAttribute("width"), 1) / num(el.getAttribute("height"), 1)
              : 1.5,
        ...hidden,
      },
      size: { default: DEFAULT_FIGURE.size, parseHTML: (el) => el.getAttribute("data-size") ?? DEFAULT_FIGURE.size, ...hidden },
      look: { default: DEFAULT_FIGURE.look, parseHTML: (el) => el.getAttribute("data-look") ?? DEFAULT_FIGURE.look, ...hidden },
    };
  },

  parseHTML() {
    return [
      { tag: "figure[data-figure]", priority: 60 },
      {
        // Pictures in pasted web pages and chats; tiny ones are icons.
        tag: "img[src]",
        getAttrs: (el) => {
          const img = el as HTMLImageElement;
          const src = img.getAttribute("src") ?? "";
          if (!/^(https?:|data:image\/)/.test(src)) return false;
          const w = num(img.getAttribute("width"), 0);
          const h = num(img.getAttribute("height"), 0);
          if ((w && w < MIN_PICTURE_PX) || (h && h < MIN_PICTURE_PX)) return false;
          return null;
        },
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const a = node.attrs as FigureAttrs;
    return [
      "figure",
      mergeAttributes(HTMLAttributes, {
        "data-figure": a.kind,
        "data-plot": a.plot || undefined,
        "data-src": a.src || undefined,
        "data-aspect": String(a.aspect),
        "data-size": a.size,
        "data-look": a.look,
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(FigureNodeView);
  },
});
