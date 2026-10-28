/**
 * Ad placements: the single source of truth. Each unit is a small page in
 * public/ads/ that runs inside a sandboxed iframe (see AdSlot), so ad
 * scripts can never read the user's text or touch the editor.
 *
 * Placement policy: few ads, never at the top of a page or over the writing
 * area. Set `enabled: false` to switch every ad off at once.
 */

export interface AdUnitConfig {
  src: string;
  /** Fixed banner size in px; omit for responsive units (native). */
  width?: number;
  height?: number;
  /** Responsive units: starting height until the frame reports its own. */
  minHeight?: number;
}

const units = {
  leaderboard: { src: "/ads/banner-728x90.html", width: 728, height: 90 },
  banner: { src: "/ads/banner-468x60.html", width: 468, height: 60 },
  mobileBanner: { src: "/ads/banner-320x50.html", width: 320, height: 50 },
  skyscraper: { src: "/ads/sky-160x600.html", width: 160, height: 600 },
  /** Responsive native banner: end of the landing page. */
  native: { src: "/ads/native.html", minHeight: 120 },
  /**
   * 300x250 rectangle: PDF wait screen. Banner only: the popunder and
   * social-bar scripts sat in this frame too, and inside a 300x250 sandbox
   * they overlaid or replaced the banner, so the screen showed no ad.
   */
  pdfWait: { src: "/ads/pdf-wait.html", width: 300, height: 250 },
} satisfies Record<string, AdUnitConfig>;

export type AdUnit = keyof typeof units;

export const ADS = {
  // Off while AdSense reviews the site (Adsterra served adult ads).
  enabled: false,
  /** Seconds the "Your PDF is getting ready" screen shows its ad. */
  pdfWaitSeconds: 10,
  /** The network's direct link: a plain link (no script), shown on the PDF wait screen. */
  directLink: "https://uplcm.com/4/9738950",
  units: units as Record<AdUnit, AdUnitConfig>,
  /** Banner sizes tried largest-first where the width varies (end of preview). */
  responsiveBanner: ["leaderboard", "banner", "mobileBanner"] as AdUnit[],
};
