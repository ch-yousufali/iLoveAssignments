import type { Metadata } from "next";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import AdSlot from "@/components/ads/AdSlot";
import ToolCards from "@/components/tools/ToolCards";
import JsonLd from "@/components/site/JsonLd";
import { LIVE_TOOLS } from "@/lib/tools";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Free PDF Tools",
  alternates: { canonical: "/tools" },
  description:
    "Free PDF tools for students: merge, split, compress, rotate, protect and edit PDFs, add page numbers and watermarks, and convert Word, JPG and PDF files.",
};

export default function ToolsPage() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "ItemList",
              name: "Free PDF tools",
              itemListElement: LIVE_TOOLS.map((tool, i) => ({
                "@type": "ListItem",
                position: i + 1,
                name: tool.name,
                url: absoluteUrl(`/tools/${tool.slug}`),
              })),
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
                { "@type": "ListItem", position: 2, name: "PDF tools", item: absoluteUrl("/tools") },
              ],
            },
          ],
        }}
      />
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-10 max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Free PDF tools</h1>
          <p className="mt-3 text-lg text-stone-600">
            Merge, split, compress, rotate, protect and edit PDFs, add page numbers or watermarks, and convert Word, JPG and PDF files.
            Free and easy to use.
          </p>
        </div>
        <ToolCards />
      </main>
      <section className="mx-auto max-w-4xl px-6 pb-16">
        <AdSlot unit="native" />
      </section>
      <SiteFooter />
    </div>
  );
}
