import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';

/**
 * AI search and assistant crawlers, named so it is explicit they are welcome
 * (the `*` rule already allows them; naming them guards against a future
 * blanket block and documents the intent).
 */
const AI_CRAWLERS = [
  'GPTBot', // OpenAI training
  'OAI-SearchBot', // ChatGPT search
  'ChatGPT-User', // ChatGPT browsing on a user's behalf
  'ClaudeBot', // Anthropic training
  'Claude-SearchBot', // Claude search
  'Claude-User', // Claude browsing on a user's behalf
  'PerplexityBot', // Perplexity search
  'Perplexity-User',
  'Google-Extended', // Gemini / Vertex AI
  'Applebot-Extended', // Apple Intelligence
  'CCBot', // Common Crawl (used by many models)
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/' },
      { userAgent: AI_CRAWLERS, allow: '/' },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
