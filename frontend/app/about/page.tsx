import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';

export const metadata: Metadata = {
  title: 'About',
  alternates: { canonical: '/about' },
  description:
    'What iLoveAssignments is, how we turned our own handwriting into fonts, why everything runs in your browser, and how we expect the tools to be used.',
};

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
      <span>{children}</span>
    </li>
  );
}

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold tracking-tight">About us</h1>
        <p className="mt-4 text-lg text-stone-600">
          iLoveAssignments turns typed or pasted text into neat handwritten-style pages you can print or
          save as PDF, and gives students a set of free PDF tools for getting their work into one tidy
          file.
        </p>

        <div className="mt-10 space-y-10 leading-relaxed text-stone-600">
          <section>
            <h2 className="text-xl font-semibold tracking-tight text-stone-900">Why we built it</h2>
            <p className="mt-3">
              Students spend a lot of time on presentation: copying notes neatly, laying out tables,
              working out how many pages an answer will take, and stitching scans and cover pages into a
              single PDF before a deadline. We wanted one place that does that work well, for free, without
              an account, and without sending anyone&apos;s files to a server.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold tracking-tight text-stone-900">Fonts made from our own handwriting</h2>
            <p className="mt-3">
              Most handwriting generators reuse the same few free fonts. Alongside thirteen well-known open
              licence fonts, iLoveAssignments includes four fonts drawn from real handwriting by our own
              team: Font 001, Font 002, Genius Font, and Font 004. To make them we:
            </p>
            <ul className="mt-3 space-y-2">
              <Bullet>
                filled in printed glyph sheets by hand, and photographed pages of ordinary notebook
                writing;
              </Bullet>
              <Bullet>
                straightened each photo, evened out the lighting, and separated pen ink from the printed
                ruled lines;
              </Bullet>
              <Bullet>
                cut out every letter, traced it into a smooth outline, and placed it on a shared baseline
                so it sits correctly on ruled paper;
              </Bullet>
              <Bullet>
                kept several versions of common letters, so the editor can rotate between them and a page
                does not repeat the exact same &ldquo;e&rdquo; on every line.
              </Bullet>
            </ul>
            <p className="mt-3">
              Font 004 also covers the maths and science symbols students need, such as Greek letters,
              arrows, and operators, which most handwriting fonts leave out.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold tracking-tight text-stone-900">Pages that look like real paper</h2>
            <p className="mt-3">
              The editor measures every line of text against the real page size, so wrapped lines land on
              the ruled lines instead of drifting across them, and page breaks match what you print. You
              can choose from six paper styles, five page sizes, nineteen ink colours, marker headings,
              tables, and graphs, and adjust spacing until the page looks right.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold tracking-tight text-stone-900">Your work stays on your device</h2>
            <p className="mt-3">
              The handwriting editor and all of our{' '}
              <Link href="/tools" className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800">
                PDF tools
              </Link>{' '}
              run inside your browser. Your text and files are never uploaded to us. Our{' '}
              <Link href="/privacy" className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800">
                Privacy Policy
              </Link>{' '}
              explains the little information we do collect.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold tracking-tight text-stone-900">How we expect it to be used</h2>
            <p className="mt-3">
              iLoveAssignments is a presentation tool, not a way to avoid doing the work. It is good for
              revision notes, worksheets, practice pages, letters, and planning how a long answer will lay
              out. If your teacher requires an assignment to be written by hand, write it by hand. Our guide
              on{' '}
              <Link
                href="/blog/how-to-write-assignments-with-ai"
                className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
              >
                using AI for assignments honestly
              </Link>{' '}
              sets out the same approach.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold tracking-tight text-stone-900">Get in touch</h2>
            <p className="mt-3">
              Found a bug, want a new paper style, or have a question? Send us a message on the{' '}
              <Link href="/contact" className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800">
                contact page
              </Link>
              . We read every message and much of the editor has been shaped by feedback.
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
