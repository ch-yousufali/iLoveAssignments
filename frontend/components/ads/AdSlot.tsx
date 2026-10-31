"use client";

import { useEffect, useRef, useState } from "react";
import { ADS, type AdUnit } from "@/lib/ads";

/**
 * Renders one ad unit in a sandboxed iframe. The sandbox needs
 * `allow-same-origin`: with an opaque origin the Adsterra loader runs but
 * never draws its banner, so every slot stayed blank (the PDF wait screen
 * included). Top navigation stays blocked, so an ad cannot redirect the
 * page; popups are allowed so a click on the ad can open the advertiser. Fixed banners keep their exact size and
 * shrink as a whole when the space is narrower (a 300x250 on a small
 * phone); responsive units grow to the height their page reports (_frame.js).
 */
export default function AdSlot({
  unit,
  className = "",
  eager = false,
}: {
  unit: AdUnit;
  className?: string;
  /** Load right away (a dialog that is already on screen); default lazy. */
  eager?: boolean;
}) {
  const config = ADS.units[unit];
  const frameRef = useRef<HTMLIFrameElement>(null);
  const boxRef = useRef<HTMLElement>(null);
  const [reported, setReported] = useState<number | null>(null);
  const [scale, setScale] = useState(1);

  // Fixed banners: scale down to fit, never up.
  useEffect(() => {
    const el = boxRef.current;
    if (!el || !config.width) return;
    const width = config.width;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth) setScale(Math.min(1, el.clientWidth / width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [config.width]);

  useEffect(() => {
    if (config.height) return; // fixed size: nothing to learn
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow) return;
      const data = e.data as { type?: string; height?: number };
      if (data?.type === "ad-height" && typeof data.height === "number") {
        setReported(Math.min(data.height, 600));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [config.height]);

  if (!ADS.enabled) return null;

  const height = config.height ?? Math.max(config.minHeight ?? 90, reported ?? 0);

  return (
    <aside ref={boxRef} aria-label="Advertisement" className={`print-hide ${className}`}>
      <p className="mb-1.5 text-center text-[10px] font-medium uppercase tracking-[0.16em] text-stone-400">
        Advertisement
      </p>
      {/* Holds the space the (possibly scaled) frame takes on screen. */}
      <div
        className="mx-auto overflow-hidden"
        style={config.width ? { width: config.width * scale, height: height * scale } : undefined}
      >
        <iframe
          ref={frameRef}
          src={config.src}
          title="Advertisement"
          loading={eager ? "eager" : "lazy"}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="strict-origin-when-cross-origin"
          scrolling="no"
          className="block border-0 bg-transparent"
          style={{
            width: config.width ?? "100%",
            height,
            ...(scale < 1 && { transform: `scale(${scale})`, transformOrigin: "top left" }),
          }}
        />
      </div>
    </aside>
  );
}

/**
 * Shows the largest banner from `ADS.responsiveBanner` that fits the space
 * it is given. Measured once, so only one ad ever loads per slot
 * (hidden alternatives would still load and count impressions).
 */
export function ResponsiveAd({ className = "" }: { className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [unit, setUnit] = useState<AdUnit | null>(null);

  // Picks once, the first time the slot has a width (it may start inside a
  // hidden pane, e.g. the phone Preview tab).
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const available = el.clientWidth;
      if (available === 0) return;
      const fit = ADS.responsiveBanner.find((u) => (ADS.units[u].width ?? 0) <= available);
      setUnit(fit ?? null);
      observer.disconnect();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={boxRef} className={`w-full ${className}`}>
      {unit && <AdSlot unit={unit} />}
    </div>
  );
}
