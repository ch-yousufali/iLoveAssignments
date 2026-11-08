import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: true },
};

const LINKS = [
  { href: '/editor', label: 'Text to handwriting editor', body: 'Turn typed text into handwritten pages.' },
  { href: '/tools', label: 'PDF tools', body: 'Merge, split, compress and convert PDFs.' },
  { href: '/blog', label: 'Blog', body: 'Assignment structure, presentation and study guides.' },
];

export default function NotFound() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 py-20">
        <p className="text-sm font-semibold text-brand-700">404</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">We could not find that page</h1>
        <p className="mt-3 text-stone-600">The link may be old or mistyped. Here is where you can go instead:</p>
        <ul className="mt-8 grid gap-3 sm:grid-cols-3">
          {LINKS.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="block h-full rounded-2xl border border-stone-200 bg-white p-5 transition hover:border-stone-300"
              >
                <span className="font-semibold">{link.label}</span>
                <span className="mt-1 block text-sm text-stone-500">{link.body}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/" className="mt-10 inline-block text-sm font-semibold text-brand-700 hover:text-brand-800">
          ← Back to the home page
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
