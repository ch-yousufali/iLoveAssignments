import Link from 'next/link';
import Image from 'next/image';
import { CATEGORY_LABEL, HANDWRITING_FONTS } from '@/lib/fonts';
import Logo from '@/components/site/Logo';
import PdfToolsLink from '@/components/site/PdfToolsLink';
import AdSlot, { ResponsiveAd } from '@/components/ads/AdSlot';
import JsonLd from '@/components/site/JsonLd';
import ToolCards from '@/components/tools/ToolCards';
import { LIVE_TOOLS } from '@/lib/tools';
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME } from '@/lib/site';

const NAV_LINKS = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '/tools', label: 'PDF Tools' },
  { href: '#results', label: 'Results' },
  { href: '#fonts', label: 'Fonts' },
  { href: '#faq', label: 'FAQ' },
  { href: '/blog', label: 'Blog' },
];

const STEPS = [
  {
    title: 'Write your text',
    body: 'Type or paste your content into the editor. It works with plain text, headings, and lists, and keeps your paragraph structure intact.',
  },
  {
    title: 'Choose a style',
    body: 'Pick a handwriting font, paper (ruled, squared, or blank), ink color, page format, and margins. Tune spacing and natural variation until it looks right.',
  },
  {
    title: 'Print or save as PDF',
    body: 'Preview the paginated pages live, then print them directly or save as PDF from your browser in one step.',
  },
];

const FEATURES = [
  {
    title: 'Realistic handwriting',
    body: 'Handwriting fonts with subtle, deterministic variation so pages read naturally rather than mechanically.',
  },
  {
    title: 'Accurate pagination',
    body: 'Text is measured and wrapped against the real page size, so ruled lines stay aligned with every line you write.',
  },
  {
    title: 'Six paper styles',
    body: 'Ruled, ruled with a red margin line, squared, dotted, plain, and a bordered notebook page to match any subject or use case.',
  },
  {
    title: 'Five page sizes',
    body: 'A4 and US Letter in portrait or landscape, plus A5, Legal, and Foolscap, with ruled lines sized to each sheet.',
  },
  {
    title: 'Full typography control',
    body: 'Adjust font size, line spacing, letter spacing, and word spacing for the exact look you need.',
  },
  {
    title: 'Nineteen ink colors',
    body: 'Classic blue, blue-black, black, graphite, red, and fountain or gel-pen shades like sepia, teal, and burgundy.',
  },
];

const FAQS = [
  {
    q: 'What is iLoveAssignments?',
    a: 'iLoveAssignments converts typed or pasted text into handwritten pages. It is designed for class notes, study material, worksheets, letters, and other documents where a handwritten look is useful.',
  },
  {
    q: 'How do I convert text to handwriting?',
    a: 'Click Start writing, paste your text, choose a handwriting font and paper style, adjust the settings, and use Print or Save as PDF to export your pages.',
  },
  {
    q: 'Which fonts are included?',
    a: 'iLoveAssignments includes seventeen handwriting fonts covering clean print, casual, and cursive styles, including four made from the handwriting of our own team.',
  },
  {
    q: 'Can I print on A4 paper?',
    a: 'Yes. A4 and US Letter are supported in portrait and landscape, along with A5, Legal, and Foolscap, with ruled lines sized to align with your text.',
  },
  {
    q: 'Can I hand this in as handwritten work?',
    a: 'Only where your teacher allows printed work. If an assignment must be written by hand, write it by hand: use iLoveAssignments to plan the layout, make revision notes, or print practice sheets instead. Passing generated pages off as your own handwriting can break your school’s academic-integrity rules.',
  },
];

function PaperMock() {
  const font = HANDWRITING_FONTS[0];
  const lines = [
    'Name: Ayesha Khan',
    '',
    'Question 1',
    'Explain the concept of energy',
    'conservation with a suitable example.',
    'Energy can neither be created nor',
    'destroyed; it only changes from one',
    'form to another.',
  ];

  return (
    <div className="relative mx-auto w-full max-w-sm px-2 sm:px-0">
      <div className="rotate-2 rounded-2xl bg-paper p-6 shadow-page">
        <div
          className="overflow-hidden rounded-md p-3 sm:p-5"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, transparent 0, transparent 27px, rgba(148,172,202,0.5) 27px, rgba(148,172,202,0.5) 28px)',
          }}
        >
          {lines.map((line, i) => (
            <div
              key={i}
              style={{
                fontFamily: font.family,
                color: '#1e3a8a',
                fontSize: 'clamp(13px, 4vw, 17px)',
                lineHeight: '28px',
                whiteSpace: 'pre',
                minHeight: line === '' ? 28 : undefined,
              }}
            >
              {line || '\u00a0'}
            </div>
          ))}
        </div>
      </div>
      <div className="absolute -bottom-6 -left-6 -rotate-3 rounded-2xl bg-paper p-4 shadow-page">
        <div
          className="text-sm"
          style={{ fontFamily: HANDWRITING_FONTS[3].family, color: '#1f2430' }}
        >
          Page 1 of 3
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Organization',
              '@id': `${absoluteUrl('/')}#organization`,
              name: SITE_NAME,
              url: absoluteUrl('/'),
              logo: absoluteUrl('/icon.svg'),
            },
            {
              '@type': 'WebSite',
              '@id': `${absoluteUrl('/')}#website`,
              name: SITE_NAME,
              url: absoluteUrl('/'),
              publisher: { '@id': `${absoluteUrl('/')}#organization` },
            },
            {
              '@type': 'WebApplication',
              name: SITE_NAME,
              url: absoluteUrl('/'),
              description: SITE_DESCRIPTION,
              applicationCategory: 'EducationalApplication',
              operatingSystem: 'Any (runs in the browser)',
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            },
            {
              '@type': 'FAQPage',
              mainEntity: FAQS.map((faq) => ({
                '@type': 'Question',
                name: faq.q,
                acceptedAnswer: { '@type': 'Answer', text: faq.a },
              })),
            },
          ],
        }}
      />
      <header className="sticky top-0 z-50 border-b border-stone-200 bg-stone-50/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <Logo className="text-[16px]" />
          </Link>

          <nav className="hidden items-center gap-7 md:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm text-stone-500 transition hover:text-stone-900"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <PdfToolsLink className="md:hidden" />
            <Link
              href="/editor"
              className="whitespace-nowrap rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-paper transition hover:bg-accent-hover sm:px-4"
            >
              <span className="sm:hidden">Write</span>
              <span className="hidden sm:inline">Start writing</span>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-12 px-6 py-16 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:py-28">
          <div>
            <p className="mb-4 inline-block rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-500">
              Text to handwriting
            </p>
            <h1 className="text-4xl font-bold leading-[1.1] tracking-tight md:text-5xl">
              Turn your text into handwritten pages.
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-stone-600">
              Paste your text, choose a handwriting style and paper, then print clean A4 pages or
              save them as PDF.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/editor"
                className="rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-paper transition hover:bg-accent-hover"
              >
                Start writing
              </Link>
              <a
                href="#how-it-works"
                className="rounded-lg border border-stone-300 bg-white px-6 py-3 text-sm font-semibold text-stone-700 transition hover:bg-stone-100"
              >
                See how it works
              </a>
            </div>
          </div>

          <PaperMock />
        </section>

        <section id="how-it-works" className="border-t border-stone-200 bg-white">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="mb-12 max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight">How it works</h2>
              <p className="mt-3 text-stone-600">
                Three steps between a block of text and a set of handwritten pages.
              </p>
            </div>
            <div className="grid gap-8 md:grid-cols-3">
              {STEPS.map((step, i) => (
                <div key={step.title} className="rounded-2xl border border-stone-200 p-6">
                  <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-semibold text-paper">
                    {i + 1}
                  </div>
                  <h3 className="mb-2 text-lg font-semibold">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-stone-600">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-6 py-20">
          <div className="mb-12 max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight">Built for clean, believable pages</h2>
            <p className="mt-3 text-stone-600">
              Everything you need to produce a polished handwritten document.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="rounded-2xl border border-stone-200 bg-white p-6">
                <h3 className="mb-2 font-semibold">{feature.title}</h3>
                <p className="text-sm leading-relaxed text-stone-600">{feature.body}</p>
              </div>
            ))}
          </div>
          {/* Mid-page native ad, same unit as the one at the end of the page. */}
          <AdSlot unit="native" className="mx-auto mt-14 max-w-4xl" />
        </section>

        <section id="pdf-tools" className="border-t border-stone-200 bg-white">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="text-3xl font-bold tracking-tight">Free PDF tools</h2>
                <p className="mt-3 text-stone-600">
                  Merge, split, organize and edit your PDFs, convert Word files, or turn photos of
                  your work into one PDF.
                </p>
              </div>
              <Link href="/tools" className="text-sm font-semibold text-brand-700 hover:text-brand-800">
                All PDF tools →
              </Link>
            </div>
            <ToolCards tools={LIVE_TOOLS} />
          </div>
        </section>

        <section id="results" className="border-t border-stone-200 bg-white">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-20 md:grid-cols-2">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">A real printed result</h2>
              <p className="mt-4 text-stone-600">
                Type your notes, pick a ruled page with a red margin line, then print it. The
                output looks like neat notebook pages: good for revision sheets, worksheets, and
                checking how a long answer will lay out before you write it.
              </p>
              <ul className="mt-6 space-y-2 text-sm text-stone-600">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                  Ruled paper with a red margin line
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                  Neat handwriting in blue ink
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                  Headings, underlined sections, and tables
                </li>
              </ul>
              <Link
                href="/editor"
                className="mt-8 inline-block rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-paper transition hover:bg-accent-hover"
              >
                Create your own
              </Link>
            </div>
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-card">
              <Image
                src="/printed-result.webp"
                width={1448}
                height={1086}
                alt="Printed handwritten assignment on ruled paper"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
          {/* Phones only: a horizontal banner. Hidden (zero width) on desktop,
              so ResponsiveAd never picks a unit there and nothing loads. */}
          <ResponsiveAd className="-mt-6 px-6 pb-14 md:hidden" />
        </section>

        {/* Rendered only when scrolled near, so its 17 font files download then,
            not with the page (content-visibility, see globals.css). */}
        <section id="fonts" className="defer-render border-t border-stone-200 bg-white">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="mb-10 max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight">Handwriting fonts</h2>
              <p className="mt-3 text-stone-600">
                Seventeen handwriting fonts, from our own handwriting to neat print and flowing cursive.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {HANDWRITING_FONTS.map((font) => (
                <div
                  key={font.id}
                  className="min-w-0 rounded-2xl border border-stone-200 p-4 transition hover:border-stone-300 sm:p-5"
                >
                  <div
                    className="truncate text-xl text-stone-900 sm:text-2xl"
                    style={{ fontFamily: font.stack }}
                  >
                    {font.name}
                  </div>
                  <div className="mt-2 text-xs text-stone-400">{CATEGORY_LABEL[font.category]}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-3xl px-6 py-20">
          <h2 className="mb-10 text-3xl font-bold tracking-tight">Frequently asked questions</h2>
          <div className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white px-6">
            {FAQS.map((faq) => (
              <details key={faq.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between text-[15px] font-medium">
                  {faq.q}
                  <span className="ml-4 text-stone-400 transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-stone-600">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="border-t border-stone-200 bg-white">
          <div className="mx-auto max-w-6xl px-6 py-20 text-center">
            <h2 className="text-3xl font-bold tracking-tight">Ready to write?</h2>
            <p className="mx-auto mt-3 max-w-md text-stone-600">
              Start writing and turn your text into handwritten pages in under a minute.
            </p>
            <Link
              href="/editor"
              className="mt-8 inline-block rounded-lg bg-accent px-8 py-3 text-sm font-semibold text-paper transition hover:bg-accent-hover"
            >
              Start writing
            </Link>
          </div>
        </section>
        {/* The only ad on the landing page: at the very end, never above the fold. */}
        <section className="mx-auto max-w-4xl px-6 pb-16">
          <AdSlot unit="native" />
        </section>
      </main>

      <footer className="border-t border-stone-200 bg-stone-50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-10 text-sm text-stone-500 md:flex-row">
          <div className="flex items-center gap-2">
            <Logo className="text-[14px]" />
          </div>
          <div className="flex items-center gap-4">
            <Link href="/tools" className="text-xs text-stone-500 hover:text-stone-800">
              PDF Tools
            </Link>
            <Link href="/blog" className="text-xs text-stone-500 hover:text-stone-800">
              Blog
            </Link>
            <Link href="/about" className="text-xs text-stone-500 hover:text-stone-800">
              About
            </Link>
            <Link href="/contact" className="text-xs text-stone-500 hover:text-stone-800">
              Contact
            </Link>
            <Link href="/terms" className="text-xs text-stone-500 hover:text-stone-800">
              Terms
            </Link>
            <Link href="/privacy" className="text-xs text-stone-500 hover:text-stone-800">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
