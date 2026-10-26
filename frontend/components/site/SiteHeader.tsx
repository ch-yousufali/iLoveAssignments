import Link from 'next/link';
import Logo from './Logo';
import MobileMenu from './MobileMenu';
import PdfToolsLink from './PdfToolsLink';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/tools', label: 'PDF Tools' },
  { href: '/blog', label: 'Blog' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
  { href: '/terms', label: 'Terms' },
];

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-stone-200 bg-stone-50/90 backdrop-blur">
      <div className="relative mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <Logo className="text-[16px]" />
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-stone-500 transition hover:text-stone-900"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <PdfToolsLink className="md:hidden" />
          <Link
            href="/editor"
            className="whitespace-nowrap rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-paper transition hover:bg-accent-hover max-[359px]:hidden sm:px-4"
          >
            <span className="sm:hidden">Write</span>
            <span className="hidden sm:inline">Start writing</span>
          </Link>
          <MobileMenu links={LINKS} />
        </div>
      </div>
    </header>
  );
}
