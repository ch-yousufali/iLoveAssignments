import { ADS } from "@/lib/ads";

/**
 * The network's direct link as a plain "Sponsored:" text link (no script,
 * so nothing runs in the page). Used on the PDF wait screen and above the
 * editor toolbar.
 */
export default function SponsoredLink({ className = "" }: { className?: string }) {
  if (!ADS.enabled || !ADS.directLink) return null;
  return (
    <p className={`print-hide text-center text-xs text-stone-400 ${className}`}>
      Sponsored:{" "}
      <a
        href={ADS.directLink}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className="font-medium text-stone-600 underline underline-offset-2 transition hover:text-stone-900"
      >
        Check out today&apos;s offer
      </a>
    </p>
  );
}
