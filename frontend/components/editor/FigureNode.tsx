"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { mergeAttributes, Node } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { DEFAULT_FIGURE, FIGURE_SIZES, importPicture, PLOT_ASPECT, readLabels, type FigureAttrs } from "@/lib/figures";
import { FigureView } from "./FigureView";

/** Pictures smaller than this are icons or avatars from a pasted page, not graphs. */
const MIN_PICTURE_PX = 48;

export interface FigureStorage {
  /** Opens the graph maker on this figure (set by the editor page). */
  onEdit: ((pos: number, attrs: FigureAttrs) => void) | null;
}

/** The handwriting and ink chosen in the toolbar, so the editor shows figures as the page will. */
export const FigureStyle = createContext({ ink: "#1e3a8a", fontStack: "inherit" });

function FigureNodeView({ node, updateAttributes, deleteNode, selected, editor, getPos }: NodeViewProps) {
  const attrs = node.attrs as FigureAttrs;
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [failed, setFailed] = useState(false);
  const [reading, setReading] = useState(false);
  const style = useContext(FigureStyle);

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

  // A new picture's words are read once, to be written in handwriting.
  useEffect(() => {
    if (attrs.kind !== "image" || !attrs.src.startsWith("data:") || attrs.labels !== "") return;
    let alive = true;
    setReading(true);
    readLabels(attrs.src)
      .then((labels) => alive && updateAttributes({ labels: JSON.stringify(labels) }))
      .catch(() => alive && updateAttributes({ labels: "[]" }))
      .finally(() => setReading(false));
    return () => {
      alive = false;
    };
  }, [attrs.kind, attrs.src, attrs.labels, updateAttributes]);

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
            <FigureView figure={attrs} width={Math.min(width, 280 * (attrs.aspect || 1.5))} height={Math.min(width, 280 * (attrs.aspect || 1.5)) / (attrs.aspect || 1.5)} ink={style.ink} fontStack={style.fontStack} fontSize={15} />
          ) : (
            <p className="p-3 text-[13px] text-stone-500">Copying the picture...</p>
          )
        ) : (
          <FigureView figure={attrs} width={width} height={height} ink={style.ink} fontStack={style.fontStack} fontSize={15} />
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
        {attrs.kind === "image" && reading && <span className="px-1 text-[12px] text-stone-400">Reading the words in the picture...</span>}
        {attrs.kind === "image" && !failed && attrs.labels.length > 2 && (
          <label className="flex cursor-pointer items-center gap-1.5 px-1 text-[12px] font-medium text-stone-600">
            <input type="checkbox" checked={attrs.relabel} onChange={(e) => updateAttributes({ relabel: e.target.checked })} className="h-3.5 w-3.5 accent-brand-600" />
            Words in my handwriting
          </label>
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
      labels: { default: "", parseHTML: (el) => el.getAttribute("data-labels") ?? "", ...hidden },
      relabel: { default: true, parseHTML: (el) => el.getAttribute("data-relabel") !== "false", ...hidden },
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
        "data-labels": a.labels || undefined,
        "data-relabel": String(a.relabel),
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(FigureNodeView);
  },
});
