/** Original heart mark, drawn for this site (not taken from any brand). */
export function Heart({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 20.6c-.3 0-.6-.1-.8-.3C7.3 17 3 13.3 3 8.8 3 6.1 5.1 4 7.7 4c1.7 0 3.3.9 4.3 2.3C13 4.9 14.6 4 16.3 4 18.9 4 21 6.1 21 8.8c0 4.5-4.3 8.2-8.2 11.5-.2.2-.5.3-.8.3Z" />
    </svg>
  );
}

/** Wordmark: "i ♥ Assignments", the heart standing in for "Love". */
export default function Logo({ className = "" }: { className?: string }) {
  return (
    <span
      aria-label="iLoveAssignments"
      className={`logo inline-flex items-center font-semibold tracking-tight text-stone-900 ${className}`}
    >
      <span aria-hidden>i</span>
      <Heart className="heart-mark mx-[0.12em] h-[1.05em] w-[1.05em] text-brand-600" />
      <span aria-hidden>Assignments</span>
    </span>
  );
}
