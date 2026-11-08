import Link from 'next/link';
import Logo from './Logo';

export default function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-stone-50">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-10 text-sm text-stone-500 md:flex-row">
        <div className="flex items-center gap-2">
          <Logo className="text-[14px]" />
        </div>
        <div className="flex items-center gap-4">
          <Link href="/tools" className="text-xs text-stone-500 hover:text-stone-800">
            PDF Tools
          </Link>
          <Link href="/blog" className="text-xs text-stone-500 hover:text-stone-800">
            Blog
          </Link>
          <Link href="/about" className="text-xs text-stone-500 hover:text-stone-800">
            About
          </Link>
          <Link href="/contact" className="text-xs text-stone-500 hover:text-stone-800">
            Contact
          </Link>
          <Link href="/terms" className="text-xs text-stone-500 hover:text-stone-800">
            Terms
          </Link>
          <Link href="/privacy" className="text-xs text-stone-500 hover:text-stone-800">
            Privacy
          </Link>
        </div>
      </div>
    </footer>
  );
}
