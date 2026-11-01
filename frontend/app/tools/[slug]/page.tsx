import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import AdSlot, { ResponsiveAd } from "@/components/ads/AdSlot";
import JsonLd from "@/components/site/JsonLd";
import ToolApp from "@/components/tools/ToolApp";
import ToolCards from "@/components/tools/ToolCards";
import { getTool, LIVE_TOOLS } from "@/lib/tools";
import { absoluteUrl } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return LIVE_TOOLS.map((tool) => ({ slug: tool.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const tool = getTool(params.slug);
  if (!tool) return {};
  return {
    title: `${tool.name} Free Online`,
    description: tool.description,
    keywords: tool.keywords,
    alternates: { canonical: `/tools/${tool.slug}` },
    openGraph: { title: tool.heading, description: tool.description, url: `/tools/${tool.slug}` },
  };
}

export default function ToolPage({ params }: { params: { slug: string } }) {
  const tool = getTool(params.slug);
  if (!tool) notFound();

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebApplication",
              "@id": `${absoluteUrl(`/tools/${tool.slug}`)}#app`,
              name: tool.heading,
              url: absoluteUrl(`/tools/${tool.slug}`),
              description: tool.description,
              applicationCategory: "UtilitiesApplication",
              operatingSystem: "Any (runs in the browser)",
              isAccessibleForFree: true,
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
              publisher: { "@id": `${absoluteUrl("/")}#organization` },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
                { "@type": "ListItem", position: 2, name: "PDF tools", item: absoluteUrl("/tools") },
                { "@type": "ListItem", position: 3, name: tool.name, item: absoluteUrl(`/tools/${tool.slug}`) },
              ],
            },
            {
              "@type": "FAQPage",
              mainEntity: tool.faqs.map((faq) => ({
                "@type": "Question",
                name: faq.q,
                acceptedAnswer: { "@type": "Answer", text: faq.a },
              })),
            },
          ],
        }}
      />
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <nav className="mb-4 text-sm text-stone-500">
          <Link href="/tools" className="hover:text-stone-800">
            PDF tools
          </Link>
          <span className="mx-2 text-stone-300">/</span>
          <span className="text-stone-700">{tool.name}</span>
        </nav>
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-3xl font-bold tracking-tight md:text-5xl">{tool.heading}</h1>
          <p className="mx-auto mb-10 mt-3 max-w-2xl text-lg text-stone-600">{tool.short}</p>
          <ToolApp slug={tool.slug} />
        </div>

        {/* Under the drop box, never above it: the tool stays first on screen
            and the banner sits well clear of the Select button. */}
        <ResponsiveAd className="mx-auto mt-14 max-w-3xl" />

        <section className="mx-auto mt-20 max-w-3xl">
          <h2 className="text-2xl font-semibold tracking-tight">What is {tool.name}?</h2>
          <p className="mt-4 text-lg leading-relaxed text-stone-600">{tool.answer}</p>
        </section>

        <section className="mx-auto mt-12 max-w-3xl">
          <h2 className="text-2xl font-semibold tracking-tight">How to use {tool.name}</h2>
          <ol className="mt-5 space-y-3">
            {tool.steps.map((step, i) => (
              <li key={step} className="flex items-start gap-3 text-stone-600">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-paper">
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto mt-12 max-w-3xl">
          <h2 className="text-2xl font-semibold tracking-tight">{tool.name} questions</h2>
          <div className="mt-5 divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
            {tool.faqs.map((faq) => (
              <div key={faq.q} className="p-5">
                <h3 className="font-semibold text-stone-900">{faq.q}</h3>
                <p className="mt-2 leading-relaxed text-stone-600">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-20">
          <h2 className="mb-6 text-2xl font-semibold tracking-tight">More PDF tools</h2>
          <ToolCards tools={LIVE_TOOLS.filter((t) => t.slug !== tool.slug)} />
        </section>
      </main>
      <section className="mx-auto max-w-4xl px-6 pb-16">
        <AdSlot unit="native" />
      </section>
      <SiteFooter />
    </div>
  );
}
