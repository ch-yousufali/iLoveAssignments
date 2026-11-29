import Link from 'next/link';
import Logo from './Logo';

const LINKS = [
  { href: '/tools', label: 'PDF Tools' },
  { href: '/blog', label: 'Blog' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
];

export default function SiteFooter() {
  return (
    <footer className="bg-ink text-cream">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-10 text-sm md:flex-row">
        <Logo className="text-[15px] !text-cream" />
        <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-xs text-cream/70 transition hover:text-cream">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
