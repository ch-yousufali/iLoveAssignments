import { getAllPosts } from '@/lib/blog';
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, absoluteUrl } from '@/lib/site';
import { LIVE_TOOLS } from '@/lib/tools';

/**
 * /llms.txt: a plain Markdown summary of the site for language models
 * (https://llmstxt.org). Built from the same tool and blog data as the
 * sitemap, so new pages appear here automatically.
 */
export const dynamic = 'force-static';

export function GET() {
  const posts = getAllPosts();
  const body = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_TAGLINE}. ${SITE_DESCRIPTION}`,
    '',
    `${SITE_NAME} is a free website for students. Everything runs in the browser: there is no sign up, and files are not uploaded to a server.`,
    '',
    '## Main tool',
    '',
    `- [Text to handwriting editor](${absoluteUrl('/editor')}): Type or paste text and turn it into realistic handwritten pages with ruled paper, ink colours, marker headings and tables, then download a PDF or print.`,
    '',
    '## Free PDF tools',
    '',
    ...LIVE_TOOLS.map((t) => `- [${t.name}](${absoluteUrl(`/tools/${t.slug}`)}): ${t.description}`),
    '',
    '## Guides',
    '',
    ...posts.map((p) => `- [${p.title}](${absoluteUrl(`/blog/${p.slug}`)}): ${p.description}`),
    '',
    '## Optional',
    '',
    `- [About](${absoluteUrl('/about')})`,
    `- [Contact](${absoluteUrl('/contact')})`,
    `- [Terms](${absoluteUrl('/terms')})`,
    `- [Privacy Policy](${absoluteUrl('/privacy')})`,
    '',
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
