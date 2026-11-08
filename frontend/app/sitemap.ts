import type { MetadataRoute } from 'next';
import { getAllPosts } from '@/lib/blog';
import { absoluteUrl } from '@/lib/site';
import { LIVE_TOOLS, TOOLS_UPDATED } from '@/lib/tools';

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllPosts();
  const latestPost = posts[0]?.updated ?? posts[0]?.date;
  return [
    { url: absoluteUrl('/'), changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/editor'), changeFrequency: 'weekly', priority: 0.9 },
    { url: absoluteUrl('/tools'), lastModified: TOOLS_UPDATED, changeFrequency: 'monthly', priority: 0.9 },
    ...LIVE_TOOLS.map((tool) => ({
      url: absoluteUrl(`/tools/${tool.slug}`),
      lastModified: TOOLS_UPDATED,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
    { url: absoluteUrl('/blog'), lastModified: latestPost, changeFrequency: 'weekly', priority: 0.8 },
    ...posts.map((post) => ({
      url: absoluteUrl(`/blog/${post.slug}`),
      lastModified: post.updated ?? post.date,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
    { url: absoluteUrl('/about'), changeFrequency: 'yearly', priority: 0.4 },
    { url: absoluteUrl('/contact'), changeFrequency: 'yearly', priority: 0.3 },
    { url: absoluteUrl('/terms'), changeFrequency: 'yearly', priority: 0.2 },
    { url: absoluteUrl('/privacy'), changeFrequency: 'yearly', priority: 0.2 },
  ];
}
