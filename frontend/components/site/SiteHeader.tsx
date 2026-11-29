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
    <header className="sticky top-0 z-50 bg-ink text-cream">
      <div className="relative mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <Logo className="text-[16px] !text-cream" />
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-cream/75 transition hover:text-cream"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <PdfToolsLink className="md:hidden" />
          <Link
            href="/editor"
            className="whitespace-nowrap rounded-md bg-cream px-3 py-1.5 text-sm font-bold text-ink transition hover:bg-pop-yellow max-[359px]:hidden sm:px-4"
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
