import Link from 'next/link';

/** Phone header shortcut to the PDF tools; wider screens have them in the nav row. */
export default function PdfToolsLink({ className = '' }: { className?: string }) {
  return (
    <Link
      href="/tools"
      className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-2.5 text-[13px] font-medium text-stone-700 transition hover:border-stone-300 hover:text-stone-900 ${className}`}
    >
      <svg aria-hidden className="max-[379px]:hidden" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5" />
      </svg>
      PDF Tools
    </Link>
  );
}
