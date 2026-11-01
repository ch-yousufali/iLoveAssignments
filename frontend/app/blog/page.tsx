import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import JsonLd from '@/components/site/JsonLd';
import AdSlot from '@/components/ads/AdSlot';
import { formatDate, getAllPosts } from '@/lib/blog';
import { absoluteUrl, SITE_NAME } from '@/lib/site';

const DESCRIPTION =
  'Guides for students: writing assignments with AI the right way, presentation tips teachers notice, handwriting fonts, and how to turn text into neat handwritten pages.';

export const metadata: Metadata = {
  title: 'Blog: Assignment Writing Tips and Guides',
  description: DESCRIPTION,
  alternates: { canonical: '/blog' },
  openGraph: { title: `Blog | ${SITE_NAME}`, description: DESCRIPTION, url: '/blog', type: 'website' },
};

export default function BlogIndexPage() {
  const posts = getAllPosts();
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Blog',
          name: `${SITE_NAME} Blog`,
          description: DESCRIPTION,
          url: absoluteUrl('/blog'),
          blogPost: posts.map((p) => ({
            '@type': 'BlogPosting',
            headline: p.title,
            url: absoluteUrl(`/blog/${p.slug}`),
            datePublished: p.date,
          })),
        }}
      />
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-6 py-16">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Assignment tips and guides</h1>
        <p className="mt-4 max-w-2xl text-lg text-stone-600">{DESCRIPTION}</p>

        <ul className="mt-12 grid gap-5 sm:grid-cols-2">
          {posts.map((post) => (
            <li key={post.slug}>
              <Link
                href={`/blog/${post.slug}`}
                className="group flex h-full flex-col rounded-2xl border border-stone-200 bg-white p-6 transition hover:border-stone-300 hover:shadow-card"
              >
                {post.tags[0] && (
                  <span className="mb-3 self-start rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">{post.tags[0]}</span>
                )}
                <h2 className="text-lg font-semibold leading-snug group-hover:text-brand-700">{post.title}</h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-stone-600">{post.description}</p>
                <p className="mt-4 text-xs text-stone-400">
                  <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.readingMinutes} min read
                </p>
              </Link>
            </li>
          ))}
        </ul>
        <AdSlot unit="native" className="mt-14" />
      </main>
      <SiteFooter />
    </div>
  );
}
