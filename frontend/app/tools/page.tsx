import type { Metadata } from "next";
import Link from "next/link";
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

        <section className="mt-16 max-w-3xl space-y-8 leading-relaxed text-stone-600">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-stone-900">Your files never leave your device</h2>
            <p className="mt-3">
              Every tool on this page runs inside your browser. When you merge, compress or unlock a PDF,
              the work is done by your own computer or phone, so your files are not uploaded to us or
              anyone else. That also means there is no queue and no daily limit; very large files simply
              take a little longer on slower devices.
            </p>
          </div>
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-stone-900">Which tool do you need?</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="text-stone-800">Submitting one file from many:</strong> photograph your
                pages with <Link href="/tools/images-to-pdf" className="text-brand-700 underline underline-offset-2">Images to PDF</Link>,
                then add a cover sheet with <Link href="/tools/merge-pdf" className="text-brand-700 underline underline-offset-2">Merge PDF</Link>.
              </li>
              <li>
                <strong className="text-stone-800">Upload rejected for size:</strong> scans and phone photos
                are usually the cause, and <Link href="/tools/compress-pdf" className="text-brand-700 underline underline-offset-2">Compress PDF</Link> shrinks them the most.
              </li>
              <li>
                <strong className="text-stone-800">Pages in the wrong order or sideways:</strong> use{' '}
                <Link href="/tools/organize-pdf" className="text-brand-700 underline underline-offset-2">Organize PDF</Link> to drag, rotate
                and delete pages in one place.
              </li>
              <li>
                <strong className="text-stone-800">Filling in or signing a form:</strong>{' '}
                <Link href="/tools/edit-pdf" className="text-brand-700 underline underline-offset-2">Edit PDF</Link> adds text, a signature
                and highlights to any page.
              </li>
              <li>
                <strong className="text-stone-800">Handwritten-style notes:</strong> write them in the{' '}
                <Link href="/editor" className="text-brand-700 underline underline-offset-2">handwriting editor</Link>, download the PDF, then
                add page numbers or merge it with other files here.
              </li>
            </ul>
          </div>
        </section>
      </main>
      <section className="mx-auto max-w-4xl px-6 pb-16">
        <AdSlot unit="native" />
      </section>
      <SiteFooter />
    </div>
  );
}
