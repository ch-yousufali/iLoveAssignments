import { getTool, LIVE_TOOLS } from '@/lib/tools';
import { ogCard, OG_SIZE } from '@/lib/og';

// The page sets its own openGraph, which drops the site-wide image, so each
// tool gets its own card for link previews (WhatsApp, Facebook, X...).
export const alt = 'Free PDF tool on iLoveAssignments';
export const size = OG_SIZE;
export const contentType = 'image/png';

export function generateStaticParams() {
  return LIVE_TOOLS.map((tool) => ({ slug: tool.slug }));
}

export default function Image({ params }: { params: { slug: string } }) {
  const tool = getTool(params.slug);
  return ogCard({ eyebrow: 'Free PDF tools', title: tool?.heading ?? 'Free PDF tools for students' });
}
