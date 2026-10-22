import type { ToolIconName } from "@/lib/tools";

const PATHS: Record<ToolIconName, React.ReactNode> = {
  merge: (
    <>
      <rect x="3" y="3" width="8" height="11" rx="1.5" />
      <rect x="13" y="10" width="8" height="11" rx="1.5" />
      <path d="M11 8.5h3.5a2 2 0 0 1 2 2V10" />
    </>
  ),
  split: (
    <>
      <rect x="3" y="4" width="7" height="16" rx="1.5" />
      <rect x="14" y="4" width="7" height="16" rx="1.5" />
      <path d="M12 2v20" strokeDasharray="2 2" />
    </>
  ),
  organize: (
    <>
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
      <path d="M14 17.25h6M17.5 14.5l2.75 2.75L17.5 20" />
    </>
  ),
  images: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="9.5" r="1.75" />
      <path d="m21 16-5-5-9 9" />
    </>
  ),
  edit: (
    <>
      <path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8" />
      <path d="m10 15 .6-2.6L18 5l2 2-7.4 7.4z" />
    </>
  ),
  word: (
    <>
      <path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z" />
      <path d="M14 3v5h5M8.5 12l1.25 5 1.75-4 1.75 4 1.25-5" />
    </>
  ),
};

export default function ToolIcon({ name, className = "" }: { name: ToolIconName; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}>
      {PATHS[name]}
    </svg>
  );
}
