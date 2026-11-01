import { ogCard, OG_SIZE } from '@/lib/og';

// The blog index sets its own openGraph, which drops the site-wide image.
// Posts have their own card in [slug]/opengraph-image.tsx.
export const alt = 'iLoveAssignments blog: assignment tips and guides';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogCard({ eyebrow: 'iLoveAssignments Blog', title: 'Assignment tips and guides' });
}
