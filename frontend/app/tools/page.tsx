import type { Metadata } from "next";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import AdSlot from "@/components/ads/AdSlot";
import ToolCards from "@/components/tools/ToolCards";

export const metadata: Metadata = {
  title: "Free PDF Tools",
  alternates: { canonical: "/tools" },
  description:
    "Free PDF tools for students: merge PDF, split PDF, organize and rotate pages, and turn images into PDF. Everything runs in your browser, nothing is uploaded.",
};

export default function ToolsPage() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-10 max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Free PDF tools</h1>
          <p className="mt-3 text-lg text-stone-600">
            Merge, split and organize PDFs, or turn photos into a PDF. Free, no sign up, and your
            files never leave your device.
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
