import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';

export const metadata: Metadata = {
  title: 'About',
  alternates: { canonical: '/about' },
  description: 'Learn what iLoveAssignments is, who it is for, and how it works.',
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold tracking-tight">About us</h1>
        <p className="mt-4 text-lg text-stone-600">
          iLoveAssignments turns typed or pasted text into realistic handwritten pages you can
          print or save as PDF.
        </p>

        <div className="mt-10 space-y-10">
          <section>
            <h2 className="text-xl font-semibold tracking-tight">What we do</h2>
            <p className="mt-3 leading-relaxed text-stone-600">
              We make it easy to produce neat, handwritten-looking documents. Type your content,
              choose a handwriting style, paper, ink color, and page format, then preview and print
              the result. Everything runs in your browser, so your text never leaves your device.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold tracking-tight">Who it is for</h2>
            <p className="mt-3 leading-relaxed text-stone-600">
              Students preparing assignments and study notes, teachers creating worksheets, and
              anyone who wants a handwritten look for letters, notes, or printable pages.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold tracking-tight">How it works</h2>
            <ul className="mt-3 space-y-2 text-stone-600">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                Write or paste your text.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                Pick a handwriting font, paper, ink, and page format.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                Preview the paginated pages and print or save as PDF.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold tracking-tight">Privacy</h2>
            <p className="mt-3 leading-relaxed text-stone-600">
              No account is required and nothing is uploaded. Your content is processed entirely in
              your browser.
            </p>
          </section>
        </div>

        <Link
          href="/editor"
          className="mt-12 inline-block rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-paper transition hover:bg-accent-hover"
        >
          Start writing
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
