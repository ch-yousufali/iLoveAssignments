"use client";

import dynamic from "next/dynamic";

const Loading = () => <p className="py-16 text-center text-sm text-stone-500">Loading...</p>;

const page = (name: "RotateTool" | "PageNumbersTool" | "WatermarkTool" | "PdfToJpgTool") =>
  dynamic(() => import("./PageTools").then((m) => m[name]), { ssr: false, loading: Loading });
const lock = (name: "ProtectTool" | "UnlockTool") => dynamic(() => import("./LockTools").then((m) => m[name]), { ssr: false, loading: Loading });

// Browser-only (files, canvas, pdf.js), so never rendered on the server.
const TOOLS: Record<string, React.ComponentType> = {
  "merge-pdf": dynamic(() => import("./MergeTool"), { ssr: false, loading: Loading }),
  "split-pdf": dynamic(() => import("./SplitTool"), { ssr: false, loading: Loading }),
  "organize-pdf": dynamic(() => import("./OrganizeTool"), { ssr: false, loading: Loading }),
  "images-to-pdf": dynamic(() => import("./ImagesTool"), { ssr: false, loading: Loading }),
  "edit-pdf": dynamic(() => import("./EditTool"), { ssr: false, loading: Loading }),
  "compress-pdf": dynamic(() => import("./CompressTool"), { ssr: false, loading: Loading }),
  "word-to-pdf": dynamic(() => import("./WordTool"), { ssr: false, loading: Loading }),
  "rotate-pdf": page("RotateTool"),
  "add-page-numbers": page("PageNumbersTool"),
  "add-watermark": page("WatermarkTool"),
  "pdf-to-jpg": page("PdfToJpgTool"),
  "protect-pdf": lock("ProtectTool"),
  "unlock-pdf": lock("UnlockTool"),
};

export default function ToolApp({ slug }: { slug: string }) {
  const Tool = TOOLS[slug];
  return Tool ? <Tool /> : null;
}
