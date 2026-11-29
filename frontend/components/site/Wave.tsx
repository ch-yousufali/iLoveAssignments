/**
 * Wavy edge between two colored sections, with an ink outline along the
 * crest. `className` sets the color of the section below (text-* class).
 */
export default function Wave({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`relative -mb-px leading-[0] ${className}`}>
      <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="block h-8 w-full sm:h-12">
        <path
          d="M0 30 C 60 0, 120 0, 180 30 S 300 60, 360 30 S 480 0, 540 30 S 660 60, 720 30 S 840 0, 900 30 S 1020 60, 1080 30 S 1200 0, 1260 30 S 1380 60, 1440 30 V60 H0 Z"
          fill="currentColor"
        />
        <path
          d="M0 30 C 60 0, 120 0, 180 30 S 300 60, 360 30 S 480 0, 540 30 S 660 60, 720 30 S 840 0, 900 30 S 1020 60, 1080 30 S 1200 0, 1260 30 S 1380 60, 1440 30"
          fill="none"
          stroke="rgb(var(--ink))"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
