import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import JsonLd from '@/components/site/JsonLd';
import AdSlot, { ResponsiveAd } from '@/components/ads/AdSlot';
import { formatDate, getPost, getPostSlugs, getRelatedPosts } from '@/lib/blog';
import { absoluteUrl, SITE_NAME } from '@/lib/site';

interface Props {
  params: { slug: string };
}

export function generateStaticParams() {
  return getPostSlugs().map((slug) => ({ slug }));
}

export function generateMetadata({ params }: Props): Metadata {
  const post = getPost(params.slug);
  if (!post) return {};
  const url = `/blog/${post.slug}`;
  return {
    title: post.title,
    description: post.description,
    keywords: post.tags,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      url,
      title: post.title,
      description: post.description,
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
      tags: post.tags,
    },
    twitter: { card: 'summary_large_image', title: post.title, description: post.description },
  };
}

export default function BlogPostPage({ params }: Props) {
  const post = getPost(params.slug);
  if (!post) notFound();
  const related = getRelatedPosts(post);
  const url = absoluteUrl(`/blog/${post.slug}`);

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'BlogPosting',
              headline: post.title,
              description: post.description,
              datePublished: post.date,
              dateModified: post.updated ?? post.date,
              mainEntityOfPage: url,
              url,
              image: `${url}/opengraph-image`,
              keywords: post.tags.join(', '),
              author: { '@type': 'Organization', name: SITE_NAME, url: absoluteUrl('/') },
              publisher: { '@type': 'Organization', name: SITE_NAME, url: absoluteUrl('/') },
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
                { '@type': 'ListItem', position: 2, name: 'Blog', item: absoluteUrl('/blog') },
                { '@type': 'ListItem', position: 3, name: post.title, item: url },
              ],
            },
          ],
        }}
      />
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 py-12 md:py-16">
        <nav aria-label="Breadcrumb" className="text-sm text-stone-500">
          <Link href="/" className="hover:text-stone-800">
            Home
          </Link>
          <span className="mx-2">/</span>
          <Link href="/blog" className="hover:text-stone-800">
            Blog
          </Link>
        </nav>

        <article>
          <header className="mt-6">
            <div className="flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <span key={tag} className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
                  {tag}
                </span>
              ))}
            </div>
            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight md:text-4xl">{post.title}</h1>
            <p className="mt-4 text-lg leading-relaxed text-stone-600">{post.description}</p>
            <p className="mt-4 text-sm text-stone-400">
              <time dateTime={post.date}>{formatDate(post.date)}</time>
              {post.updated && post.updated !== post.date && (
                <>
                  {' '}
                  · Updated <time dateTime={post.updated}>{formatDate(post.updated)}</time>
                </>
              )}{' '}
              · {post.readingMinutes} min read
            </p>
          </header>

          {post.headings.length > 2 && (
            <nav aria-label="Contents" className="mt-8 rounded-2xl border border-stone-200 bg-white p-5">
              <p className="text-sm font-semibold text-stone-800">In this guide</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-stone-600">
                {post.headings.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`} className="hover:text-brand-700 hover:underline">
                      {h.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}

          <ResponsiveAd className="mt-8" />

          <div className="blog-prose mt-8" dangerouslySetInnerHTML={{ __html: post.html }} />
        </article>

        <aside className="mt-12 rounded-2xl border border-stone-200 bg-white p-6 md:p-8">
          <p className="text-lg font-semibold">Turn your text into neat handwritten pages</p>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            Paste your text, pick a handwriting font and ruled paper, add marker headings and tables, then download a PDF. Free, no sign up.
          </p>
          <Link
            href="/editor"
            className="mt-5 inline-block rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-accent-hover"
          >
            Open the editor
          </Link>
        </aside>

        <AdSlot unit="native" className="mt-12" />

        {related.length > 0 && (
          <section className="mt-12">
            <h2 className="text-xl font-bold tracking-tight">Keep reading</h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-3">
              {related.map((p) => (
                <li key={p.slug}>
                  <Link href={`/blog/${p.slug}`} className="block h-full rounded-xl border border-stone-200 bg-white p-4 text-sm font-medium leading-snug transition hover:border-stone-300 hover:text-brand-700">
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
