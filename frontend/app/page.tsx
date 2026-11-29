import Link from 'next/link';
import Image from 'next/image';
import { CATEGORY_LABEL, HANDWRITING_FONTS } from '@/lib/fonts';
import Logo from '@/components/site/Logo';
import SiteFooter from '@/components/site/SiteFooter';
import Wave from '@/components/site/Wave';
import PdfToolsLink from '@/components/site/PdfToolsLink';
import AdSlot, { ResponsiveAd } from '@/components/ads/AdSlot';
import JsonLd from '@/components/site/JsonLd';
import ToolCards from '@/components/tools/ToolCards';
import { LIVE_TOOLS } from '@/lib/tools';
import { getAllPosts } from '@/lib/blog';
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
    icon: 'pencil',
    title: 'Write your text',
    body: 'Type or paste your content into the editor. It works with plain text, headings, and lists, and keeps your paragraph structure intact.',
  },
  {
    icon: 'palette',
    title: 'Choose a style',
    body: 'Pick a handwriting font, paper (ruled, squared, or blank), ink color, page format, and margins. Tune spacing and natural variation until it looks right.',
  },
  {
    icon: 'printer',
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

function StepIcon({ name }: { name: string }) {
  const common = {
    fill: 'none',
    stroke: 'rgb(var(--ink))',
    strokeWidth: 2.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  return (
    <svg aria-hidden viewBox="0 0 64 64" className="relative h-20 w-20 drop-shadow-[3px_3px_0_rgb(var(--ink))]">
      {name === 'pencil' && (
        <g {...common}>
          <path d="M14 50 L18 38 L44 12 L52 20 L26 46 Z" fill="rgb(var(--pop-yellow))" />
          <path d="M40 16 L48 24" />
          <path d="M14 50 L18 38 L26 46 Z" fill="rgb(var(--cream))" />
          <path d="M14 50 L16 44 L20 48 Z" fill="rgb(var(--ink))" />
        </g>
      )}
      {name === 'palette' && (
        <g {...common}>
          <path
            d="M32 10 C16 10 8 22 10 34 C12 46 22 54 32 54 C38 54 38 48 35 45 C32 42 34 38 39 38 L46 38 C52 38 56 34 56 28 C56 18 46 10 32 10 Z"
            fill="rgb(var(--cream))"
          />
          <circle cx="22" cy="26" r="4" fill="rgb(var(--accent))" />
          <circle cx="32" cy="20" r="4" fill="rgb(var(--pop-yellow))" />
          <circle cx="43" cy="24" r="4" fill="rgb(var(--brand-500))" />
          <circle cx="20" cy="38" r="4" fill="#1e3a8a" />
        </g>
      )}
      {name === 'printer' && (
        <g {...common}>
          <path d="M20 12 H44 V24 H20 Z" fill="rgb(var(--cream))" />
          <path d="M12 24 H52 V44 H12 Z" fill="rgb(var(--accent))" />
          <path d="M20 36 H44 V54 H20 Z" fill="rgb(var(--cream))" />
          <path d="M25 42 H39 M25 48 H35" />
          <circle cx="45" cy="30" r="1.5" fill="rgb(var(--ink))" />
        </g>
      )}
    </svg>
  );
}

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
      {/* Sticker behind the page. */}
      <div
        aria-hidden
        className="absolute -right-3 -top-6 z-10 flex h-20 w-20 rotate-12 items-center justify-center rounded-full border-2 border-ink bg-pop-yellow text-center text-[11px] font-black uppercase leading-tight text-ink shadow-brut sm:-right-8"
      >
        Free
        <br />
        &amp; fast
      </div>
      <div className="rotate-2 rounded-2xl border-2 border-ink bg-paper p-6 shadow-[8px_8px_0_0_rgb(var(--ink))]">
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
              {line || ' '}
            </div>
          ))}
        </div>
      </div>
      <div className="absolute -bottom-6 -left-6 -rotate-3 rounded-xl border-2 border-ink bg-cream p-4 shadow-brut">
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

function SectionHeading({ title, body, center = false }: { title: string; body?: string; center?: boolean }) {
  return (
    <div className={`mb-12 max-w-2xl ${center ? 'mx-auto text-center' : ''}`}>
      <h2 className="text-3xl font-extrabold tracking-tight text-ink md:text-4xl">{title}</h2>
      {body && <p className="mt-3 text-[17px] text-ink/75">{body}</p>}
    </div>
  );
}

export default function HomePage() {
  const posts = getAllPosts().slice(0, 3);
  return (
    <div className="min-h-screen bg-pop-yellow text-ink">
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
      <header className="sticky top-0 z-50 bg-ink text-cream">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <Logo className="text-[16px] !text-cream" />
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-cream/75 transition hover:text-cream"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <PdfToolsLink className="md:hidden" />
            <Link
              href="/editor"
              className="whitespace-nowrap rounded-md bg-cream px-3 py-1.5 text-sm font-bold text-ink transition hover:bg-pop-yellow sm:px-4"
            >
              <span className="sm:hidden">Write</span>
              <span className="hidden sm:inline">Start writing</span>
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* ---------- Hero (pink) ---------- */}
        <section className="bg-pop-pink">
          <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-14 px-6 pb-16 pt-14 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] md:pb-24 md:pt-20">
            <div>
              <div
                aria-hidden
                className="select-none font-black lowercase leading-[0.85] tracking-[-0.06em] text-paper [text-shadow:4px_4px_0_rgb(var(--ink))]"
              >
                <div className="text-[clamp(2.25rem,6vw,4rem)]">i love</div>
                <div className="text-[clamp(3.25rem,9vw,6.5rem)]">assignments</div>
              </div>
              <h1 className="mt-6 text-3xl font-extrabold leading-tight tracking-tight md:text-[2.5rem]">
                Convert text to handwriting, free.
              </h1>
              <p className="mt-4 max-w-md text-lg leading-relaxed text-ink/80">
                Paste your text, choose a handwriting style and paper, then print clean A4 pages or
                save them as PDF.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link href="/editor" className="brut-btn">
                  Start writing
                </Link>
                <a href="#how-it-works" className="brut-btn-light">
                  See how it works
                </a>
              </div>
            </div>

            <PaperMock />
          </div>
          <Wave className="text-pop-yellow" />
        </section>

        {/* ---------- How it works (yellow) ---------- */}
        <section id="how-it-works" className="scroll-mt-16">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <SectionHeading
              center
              title="How it works"
              body="Three steps between a block of text and a set of handwritten pages."
            />
            <div className="grid gap-8 md:grid-cols-3">
              {STEPS.map((step, i) => (
                <div key={step.title} className="brut-card p-4">
                  <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-xl bg-pop-pink">
                    <span aria-hidden className="absolute inset-x-4 top-1/2 h-0.5 bg-ink/70" />
                    <StepIcon name={step.icon} />
                    <span className="absolute left-3 top-3 flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-cream text-xs font-black">
                      {i + 1}
                    </span>
                  </div>
                  <div className="px-2 pb-3 pt-5">
                    <h3 className="mb-2 text-2xl font-extrabold tracking-tight">{step.title}</h3>
                    <p className="text-sm leading-relaxed text-ink/70">{step.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Features (yellow) ---------- */}
        <section id="features" className="scroll-mt-16">
          <div className="mx-auto max-w-6xl px-6 pb-24 pt-4">
            <SectionHeading
              title="Built for clean, believable pages"
              body="Everything you need to produce a polished handwritten document."
            />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature, i) => (
                <div key={feature.title} className="brut-card p-6">
                  <span
                    aria-hidden
                    className={`mb-4 block h-3 w-10 rounded-full border-2 border-ink ${
                      ['bg-pop-pink', 'bg-accent', 'bg-pop-yellow'][i % 3]
                    }`}
                  />
                  <h3 className="mb-2 text-lg font-extrabold">{feature.title}</h3>
                  <p className="text-sm leading-relaxed text-ink/70">{feature.body}</p>
                </div>
              ))}
            </div>
            {/* Mid-page native ad, same unit as the one at the end of the page. */}
            <AdSlot unit="native" className="mx-auto mt-14 max-w-4xl" />
          </div>
          <Wave className="text-cream" />
        </section>

        {/* ---------- PDF tools + results (cream) ---------- */}
        <section id="pdf-tools" className="scroll-mt-16 bg-cream">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">Free PDF tools</h2>
                <p className="mt-3 text-[17px] text-ink/75">
                  Merge, split, organize and edit your PDFs, convert Word files, or turn photos of
                  your work into one PDF.
                </p>
              </div>
              <Link href="/tools" className="brut-btn-light">
                All PDF tools →
              </Link>
            </div>
            <ToolCards tools={LIVE_TOOLS} />
          </div>
        </section>

        <section id="results" className="scroll-mt-16 bg-cream">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-24 pt-8 md:grid-cols-2">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">A real printed result</h2>
              <p className="mt-4 text-[17px] text-ink/75">
                Type your notes, pick a ruled page with a red margin line, then print it. The
                output looks like neat notebook pages: good for revision sheets, worksheets, and
                checking how a long answer will lay out before you write it.
              </p>
              <ul className="mt-6 space-y-3 text-[15px] font-medium">
                {[
                  'Ruled paper with a red margin line',
                  'Neat handwriting in blue ink',
                  'Headings, underlined sections, and tables',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-pop-pink">
                      <svg aria-hidden viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="2.2">
                        <path d="M2 6.5 5 9l5-6" />
                      </svg>
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
              <Link href="/editor" className="brut-btn mt-8">
                Create your own
              </Link>
            </div>
            <div className="overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-[8px_8px_0_0_rgb(var(--ink))]">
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
          <ResponsiveAd className="-mt-10 px-6 pb-14 md:hidden" />
          <Wave className="text-pop-pink" />
        </section>

        {/* ---------- Fonts (pink) ----------
            Rendered only when scrolled near, so its 17 font files download then,
            not with the page (content-visibility, see globals.css). */}
        <section id="fonts" className="defer-render scroll-mt-16 bg-pop-pink">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <SectionHeading
              title="Handwriting fonts"
              body="Seventeen handwriting fonts, from our own handwriting to neat print and flowing cursive."
            />
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {HANDWRITING_FONTS.map((font) => (
                <div
                  key={font.id}
                  className="min-w-0 rounded-xl border-2 border-ink bg-paper p-4 transition hover:-translate-y-0.5 hover:shadow-brut sm:p-5"
                >
                  <div
                    className="truncate text-xl text-ink sm:text-2xl"
                    style={{ fontFamily: font.stack }}
                  >
                    {font.name}
                  </div>
                  <div className="mt-2 text-xs font-semibold uppercase tracking-wide text-ink/50">
                    {CATEGORY_LABEL[font.category]}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <Wave className="text-pop-yellow" />
        </section>

        {/* ---------- Guides (yellow): links into the blog ---------- */}
        <section id="guides" className="scroll-mt-16 mx-auto max-w-6xl px-6 pt-20">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">Assignment guides</h2>
              <p className="mt-3 text-[17px] text-ink/75">
                Tips on structuring, writing and presenting assignments.
              </p>
            </div>
            <Link href="/blog" className="brut-btn-light">
              All guides →
            </Link>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {posts.map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                className="brut-card block p-6 transition hover:-translate-y-0.5"
              >
                <h3 className="text-lg font-extrabold leading-snug">{post.title}</h3>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink/70">{post.description}</p>
                <span className="mt-4 inline-block text-sm font-bold text-brand-700">Read guide →</span>
              </Link>
            ))}
          </div>
        </section>

        {/* ---------- FAQ + call to action (yellow) ---------- */}
        <section id="faq" className="scroll-mt-16 mx-auto max-w-3xl px-6 py-20">
          <SectionHeading center title="Frequently asked questions" />
          <div className="space-y-4">
            {FAQS.map((faq) => (
              <details key={faq.q} className="group brut-card px-6 py-5 [box-shadow:0_4px_0_0_rgb(var(--ink))]">
                <summary className="flex cursor-pointer list-none items-center justify-between text-base font-bold">
                  {faq.q}
                  <span className="ml-4 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-pop-pink text-lg leading-none transition group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink/75">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="px-6 pb-20">
          <div className="brut-card mx-auto max-w-4xl bg-pop-pink px-6 py-14 text-center [box-shadow:8px_8px_0_0_rgb(var(--ink))]">
            <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl">Ready to write?</h2>
            <p className="mx-auto mt-4 max-w-md text-[17px] text-ink/80">
              Start writing and turn your text into handwritten pages in under a minute.
            </p>
            <Link href="/editor" className="brut-btn mt-8 px-8">
              Start writing
            </Link>
          </div>
        </section>
        {/* The only ad on the landing page: at the very end, never above the fold. */}
        <section className="mx-auto max-w-4xl px-6 pb-16">
          <AdSlot unit="native" />
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
