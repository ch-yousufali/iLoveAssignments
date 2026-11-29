import Link from "next/link";
import ToolIcon from "./ToolIcon";
import { PDF_TOOLS, type PdfTool } from "@/lib/tools";

/** The grid of PDF tool cards, on /tools, the home page and under each tool. */
export default function ToolCards({ tools = PDF_TOOLS, className = "" }: { tools?: PdfTool[]; className?: string }) {
  return (
    <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${className}`}>
      {tools.map((tool) => {
        const body = (
          <>
            <div className="mb-4 flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-ink bg-pop-pink text-ink">
                <ToolIcon name={tool.icon} className="h-6 w-6" />
              </span>
              {tool.status === "soon" && (
                <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-medium text-stone-500">Coming soon</span>
              )}
            </div>
            <h3 className="font-extrabold text-ink">{tool.name}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600">{tool.short}</p>
          </>
        );
        return tool.status === "live" ? (
          <Link
            key={tool.slug}
            href={`/tools/${tool.slug}`}
            className="rounded-2xl border-2 border-ink bg-paper p-6 transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-brut"
          >
            {body}
          </Link>
        ) : (
          <div key={tool.slug} className="rounded-2xl border-2 border-dashed border-ink/40 bg-paper/60 p-6 opacity-80">
            {body}
          </div>
        );
      })}
    </div>
  );
}
