import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import AdSlot from "@/components/ads/AdSlot";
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
              name: tool.heading,
              url: absoluteUrl(`/tools/${tool.slug}`),
              description: tool.description,
              applicationCategory: "UtilitiesApplication",
              operatingSystem: "Any (runs in the browser)",
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            },
            {
              "@type": "HowTo",
              name: `How to use ${tool.name}`,
              step: tool.steps.map((text, i) => ({ "@type": "HowToStep", position: i + 1, text })),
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
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{tool.heading}</h1>
        <p className="mb-8 mt-2 max-w-2xl text-stone-600">{tool.short} Free, and your files stay on your device.</p>

        <ToolApp slug={tool.slug} />

        <section className="mt-16 grid gap-8 md:grid-cols-2">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">How to use {tool.name}</h2>
            <ol className="mt-4 space-y-3">
              {tool.steps.map((step, i) => (
                <li key={step} className="flex items-start gap-3 text-stone-600">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-paper">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Private by design</h2>
            <p className="mt-4 leading-relaxed text-stone-600">
              Your files are opened and saved by your own browser. Nothing is uploaded to a server,
              so your assignments and documents stay on your device. There is no sign up and no
              watermark.
            </p>
          </div>
        </section>

        <section className="mt-16">
          <h2 className="mb-6 text-xl font-semibold tracking-tight">More PDF tools</h2>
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
