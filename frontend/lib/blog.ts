/**
 * Blog posts live in content/blog as Markdown files with a small header:
 *
 *   ---
 *   title: How to ...
 *   description: One or two sentences for Google and link previews.
 *   date: 2026-10-21
 *   updated: 2026-11-02   (optional)
 *   tags: [AI, Writing]
 *   featured: true        (optional: listed first)
 *   ---
 *
 * The file name is the URL: content/blog/my-post.md -> /blog/my-post.
 * Posts are read at build time, so the blog pages are static HTML.
 */

import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { Marked } from "marked";

const BLOG_DIR = path.join(process.cwd(), "content", "blog");
const WORDS_PER_MINUTE = 200;

export interface PostMeta {
  slug: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  updated?: string;
  tags: string[];
  featured: boolean;
  readingMinutes: number;
}

export interface Post extends PostMeta {
  html: string;
  headings: { id: string; text: string }[];
}

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** YAML reads unquoted dates as Date objects; keep them as YYYY-MM-DD. */
const toDay = (value: unknown): string | undefined =>
  value instanceof Date ? value.toISOString().slice(0, 10) : typeof value === "string" ? value : undefined;

function readPost(slug: string): { meta: PostMeta; body: string } {
  const raw = fs.readFileSync(path.join(BLOG_DIR, `${slug}.md`), "utf8");
  const { data, content } = matter(raw);
  const words = content.split(/\s+/).filter(Boolean).length;
  return {
    meta: {
      slug,
      title: String(data.title),
      description: String(data.description),
      date: toDay(data.date) ?? "1970-01-01",
      updated: toDay(data.updated),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      featured: data.featured === true,
      readingMinutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
    },
    body: content,
  };
}

export function getPostSlugs(): string[] {
  if (!fs.existsSync(BLOG_DIR)) return [];
  return fs
    .readdirSync(BLOG_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.replace(/\.md$/, ""));
}

/** Featured first, then newest first. */
export function getAllPosts(): PostMeta[] {
  return getPostSlugs()
    .map((slug) => readPost(slug).meta)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || b.date.localeCompare(a.date));
}

export function getPost(slug: string): Post | null {
  if (!getPostSlugs().includes(slug)) return null;
  const { meta, body } = readPost(slug);

  // Section headings get ids, so they can be linked and listed as contents.
  const headings: Post["headings"] = [];
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        const id = slugify(text);
        if (depth === 2) headings.push({ id, text: text.replace(/<[^>]+>/g, "") });
        return `<h${depth} id="${id}">${text}</h${depth}>\n`;
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        const external = /^https?:\/\//.test(href);
        const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : "";
        return `<a href="${href}"${title ? ` title="${title}"` : ""}${attrs}>${text}</a>`;
      },
    },
  });
  const html = marked.parse(body, { async: false }) as string;
  return { ...meta, html, headings };
}

/** Other posts, those sharing tags first. */
export function getRelatedPosts(post: PostMeta, limit = 3): PostMeta[] {
  return getAllPosts()
    .filter((p) => p.slug !== post.slug)
    .map((p) => ({ p, shared: p.tags.filter((t) => post.tags.includes(t)).length }))
    .sort((a, b) => b.shared - a.shared)
    .slice(0, limit)
    .map(({ p }) => p);
}

export function formatDate(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
