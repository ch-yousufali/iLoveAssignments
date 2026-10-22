import { ImageResponse } from "next/og";
import { SITE_URL } from "./site";

export const OG_SIZE = { width: 1200, height: 630 };

/**
 * Link-preview card (WhatsApp, Facebook, X, Google Discover): a sheet of
 * ruled paper with the title, in the site's colors.
 */
export function ogCard({ eyebrow, title }: { eyebrow: string; title: string }) {
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#faf7f5", padding: 56 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            height: "100%",
            background: "#ffffff",
            borderRadius: 24,
            padding: "48px 64px",
            boxShadow: "0 12px 40px rgba(31,26,26,0.12)",
            borderLeft: "6px solid #d1646a",
            position: "relative",
          }}
        >
          {/* Ruled lines (the image renderer has no repeating gradients). */}
          {Array.from({ length: 9 }, (_, i) => (
            <div
              key={i}
              style={{ position: "absolute", left: 0, right: 0, top: 56 * (i + 1), height: 1, background: "rgba(120,150,190,0.35)" }}
            />
          ))}
          <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: "#d93a40" }}>{eyebrow}</div>
          <div style={{ display: "flex", fontSize: title.length > 60 ? 54 : 66, fontWeight: 700, lineHeight: 1.15, color: "#1f1a1a" }}>{title}</div>
          <div style={{ display: "flex", alignItems: "center", fontSize: 30, fontWeight: 700, color: "#1f1a1a" }}>
            <span>i</span>
            {/* Drawn, not the ♥ character: a glyph missing from the bundled
                font makes the renderer fetch one online during the build. */}
            <svg width="30" height="30" viewBox="0 0 24 24" fill="#e5484d" style={{ margin: "0 4px" }}>
              <path d="M12 20.6c-.3 0-.6-.1-.8-.3C7.3 17 3 13.3 3 8.8 3 6.1 5.1 4 7.7 4c1.7 0 3.3.9 4.3 2.3C13 4.9 14.6 4 16.3 4 18.9 4 21 6.1 21 8.8c0 4.5-4.3 8.2-8.2 11.5-.2.2-.5.3-.8.3Z" />
            </svg>
            <span>Assignments</span>
            <span style={{ marginLeft: 16, fontSize: 24, fontWeight: 400, color: "#7f7571" }}>{new URL(SITE_URL).host}</span>
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
