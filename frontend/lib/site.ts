/**
 * Site-wide facts used by metadata, the sitemap and structured data.
 * Set NEXT_PUBLIC_SITE_URL to the live domain (e.g. in Vercel's project
 * settings); every absolute URL, canonical link and sitemap entry uses it.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://iloveassignments.com").replace(/\/$/, "");

export const SITE_NAME = "iLoveAssignments";

export const SITE_TAGLINE = "Free Text to Handwriting Converter";

export const SITE_DESCRIPTION =
  "Turn typed or pasted text into realistic handwritten pages for free. Pick a handwriting font, ruled paper, ink and marker headings, then download a PDF or print. No sign up.";

export const absoluteUrl = (path: string): string => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

/**
 * Google Analytics 4 Measurement ID (public, like every site's). Only
 * production builds send data, so local work is never counted.
 */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "G-5HBY7QE5BN";

/** Google AdSense publisher ID; must match the line in public/ads.txt. */
export const ADSENSE_CLIENT = "ca-pub-2912813284111748";
