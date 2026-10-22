"use client";

import dynamic from "next/dynamic";

const Loading = () => <p className="py-16 text-center text-sm text-stone-500">Loading...</p>;

// Browser-only (files, canvas, pdf.js), so never rendered on the server.
const TOOLS: Record<string, React.ComponentType> = {
  "merge-pdf": dynamic(() => import("./MergeTool"), { ssr: false, loading: Loading }),
  "split-pdf": dynamic(() => import("./SplitTool"), { ssr: false, loading: Loading }),
  "organize-pdf": dynamic(() => import("./OrganizeTool"), { ssr: false, loading: Loading }),
  "images-to-pdf": dynamic(() => import("./ImagesTool"), { ssr: false, loading: Loading }),
};

export default function ToolApp({ slug }: { slug: string }) {
  const Tool = TOOLS[slug];
  return Tool ? <Tool /> : null;
}
