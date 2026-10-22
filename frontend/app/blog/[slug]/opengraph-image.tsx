import { getPost, getPostSlugs } from '@/lib/blog';
import { ogCard, OG_SIZE } from '@/lib/og';

export const alt = 'iLoveAssignments blog';
export const size = OG_SIZE;
export const contentType = 'image/png';

export function generateStaticParams() {
  return getPostSlugs().map((slug) => ({ slug }));
}

export default function Image({ params }: { params: { slug: string } }) {
  const post = getPost(params.slug);
  return ogCard({ eyebrow: 'iLoveAssignments Blog', title: post?.title ?? 'Assignment tips and guides' });
}
