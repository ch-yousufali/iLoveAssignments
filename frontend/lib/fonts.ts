import localFont from "next/font/local";
import font001Meta from "./team-fonts/font-001.json";
import font002Meta from "./team-fonts/font-002.json";
import geniusMeta from "./team-fonts/genius-font.json";
import font004Meta from "./team-fonts/font-004.json";

// UI font (variable) applied globally.
export const inter = localFont({
  src: "../public/fonts/inter.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

export type HandwritingCategory = "ours" | "print" | "casual" | "script";

export const CATEGORY_LABEL: Record<HandwritingCategory, string> = {
  ours: "Our handwriting",
  print: "Print",
  casual: "Casual",
  script: "Cursive",
};

export interface HandwritingFont {
  id: string;
  name: string;
  category: HandwritingCategory;
  variable: string;
  /** Primary font family name only (used for canvas measurement). */
  family: string;
  /** Full CSS stack: handwriting font + math-capable fallback (for DOM rendering). */
  stack: string;
  /** font-size = lineHeight * sizeRatio, tuned so glyphs fit the ruling gap. */
  sizeRatio: number;
  /** Optional manual baseline nudge in px (0 = rely on measured ascent). */
  baselineOffset: number;
  note: string;
  /**
   * Alternate glyphs per character (Private Use Area code points), from our
   * own fonts built in tools/fontkit. Repeats of a letter cycle through them
   * so the same letter is never stamped identically.
   */
  alternates?: Record<string, string[]>;
}

const MATH_FALLBACK = '"Noto Sans Math", sans-serif';

function primaryFamily(font: { style: { fontFamily: string } }): string {
  return font.style.fontFamily.split(",")[0].trim().replace(/['"]/g, "");
}

// Handwriting fonts are not preloaded: every page includes this file, and
// preloading all of them made each page download about 500KB of fonts it
// never shows. The browser fetches one only when text uses it (the editor
// waits for the selected font, see EditorWorkspace).
const kalam = localFont({ src: "../public/fonts/kalam.woff2", weight: "400", variable: "--font-kalam", display: "swap", preload: false });
const patrickHand = localFont({ src: "../public/fonts/patrick-hand.woff2", weight: "400", variable: "--font-patrick-hand", display: "swap", preload: false });
const architectsDaughter = localFont({ src: "../public/fonts/architects-daughter.woff2", weight: "400", variable: "--font-architects-daughter", display: "swap", preload: false });
const handlee = localFont({ src: "../public/fonts/handlee.woff2", weight: "400", variable: "--font-handlee", display: "swap", preload: false });
const caveat = localFont({ src: "../public/fonts/caveat.woff2", weight: "400", variable: "--font-caveat", display: "swap", preload: false });
const indieFlower = localFont({ src: "../public/fonts/indie-flower.woff2", weight: "400", variable: "--font-indie-flower", display: "swap", preload: false });
const shadowsIntoLight = localFont({ src: "../public/fonts/shadows-into-light.woff2", weight: "400", variable: "--font-shadows-into-light", display: "swap", preload: false });
const gloriaHallelujah = localFont({ src: "../public/fonts/gloria-hallelujah.woff2", weight: "400", variable: "--font-gloria-hallelujah", display: "swap", preload: false });
const gochiHand = localFont({ src: "../public/fonts/gochi-hand.woff2", weight: "400", variable: "--font-gochi-hand", display: "swap", preload: false });
const dancingScript = localFont({ src: "../public/fonts/dancing-script.woff2", weight: "400", variable: "--font-dancing-script", display: "swap", preload: false });
const homemadeApple = localFont({ src: "../public/fonts/homemade-apple.woff2", weight: "400", variable: "--font-homemade-apple", display: "swap", preload: false });
const zeyada = localFont({ src: "../public/fonts/zeyada.woff2", weight: "400", variable: "--font-zeyada", display: "swap", preload: false });
const font001 = localFont({ src: "../public/fonts/team/font-001.woff2", weight: "400", variable: "--font-team-001", display: "swap", preload: false });
const font002 = localFont({ src: "../public/fonts/team/font-002.woff2", weight: "400", variable: "--font-team-002", display: "swap", preload: false });
const font004 = localFont({ src: "../public/fonts/team/font-004.woff2", weight: "400", variable: "--font-team-004", display: "swap", preload: false });
const geniusFont = localFont({ src: "../public/fonts/team/genius-font.woff2", weight: "400", variable: "--font-genius", display: "swap", preload: false });
const nanumPenScript = localFont({ src: "../public/fonts/nanum-pen-script.woff2", weight: "400", variable: "--font-nanum-pen-script", display: "swap", preload: false });

interface FontDef {
  id: string;
  name: string;
  category: HandwritingCategory;
  variable: string;
  family: string;
  sizeRatio: number;
  baselineOffset: number;
  note: string;
  alternates?: Record<string, string[]>;
  /** Family used for characters this font lacks, before the math fallback. */
  fallback?: string;
}

function font({ fallback, ...def }: FontDef): HandwritingFont {
  return {
    ...def,
    stack: [def.family, fallback, MATH_FALLBACK].filter(Boolean).join(", "),
  };
}

export const HANDWRITING_FONTS: HandwritingFont[] = [
  // Built from our own team's handwriting (tools/fontkit). Characters a
  // writer never wrote in the source photos fall back to Kalam, a close print style.
  font({ id: "font-001", name: "Font 001", category: "ours", variable: font001.variable, family: primaryFamily(font001), sizeRatio: 0.78, baselineOffset: 0, note: "Our own handwriting, with natural letter variants.", alternates: font001Meta.variants, fallback: primaryFamily(kalam) }),
  font({ id: "font-002", name: "Font 002", category: "ours", variable: font002.variable, family: primaryFamily(font002), sizeRatio: 0.78, baselineOffset: 0, note: "Our own semi-cursive handwriting.", alternates: font002Meta.variants, fallback: primaryFamily(kalam) }),
  font({ id: "genius-font", name: "Genius Font", category: "ours", variable: geniusFont.variable, family: primaryFamily(geniusFont), sizeRatio: 0.78, baselineOffset: 0, note: "Our own neat semi-cursive handwriting.", alternates: geniusMeta.variants, fallback: primaryFamily(kalam) }),
  font({ id: "font-004", name: "Font 004", category: "ours", variable: font004.variable, family: primaryFamily(font004), sizeRatio: 0.78, baselineOffset: 0, note: "Our own neat print, with every maths and science symbol.", alternates: font004Meta.variants, fallback: primaryFamily(kalam) }),
  font({ id: "kalam", name: "Kalam", category: "print", variable: kalam.variable, family: primaryFamily(kalam), sizeRatio: 0.7, baselineOffset: 0, note: "Neat and even, ideal for assignments." }),
  font({ id: "patrick-hand", name: "Patrick Hand", category: "print", variable: patrickHand.variable, family: primaryFamily(patrickHand), sizeRatio: 0.68, baselineOffset: 0, note: "Clean print with a natural slant." }),
  font({ id: "architects-daughter", name: "Architects Daughter", category: "print", variable: architectsDaughter.variable, family: primaryFamily(architectsDaughter), sizeRatio: 0.7, baselineOffset: 0, note: "Precise architectural handwriting." }),
  font({ id: "handlee", name: "Handlee", category: "print", variable: handlee.variable, family: primaryFamily(handlee), sizeRatio: 0.72, baselineOffset: 0, note: "Rounded, friendly print." }),
  font({ id: "caveat", name: "Caveat", category: "casual", variable: caveat.variable, family: primaryFamily(caveat), sizeRatio: 0.78, baselineOffset: 0, note: "Relaxed and informal." }),
  font({ id: "indie-flower", name: "Indie Flower", category: "casual", variable: indieFlower.variable, family: primaryFamily(indieFlower), sizeRatio: 0.72, baselineOffset: 0, note: "Friendly rounded letters." }),
  font({ id: "shadows-into-light", name: "Shadows Into Light", category: "casual", variable: shadowsIntoLight.variable, family: primaryFamily(shadowsIntoLight), sizeRatio: 0.66, baselineOffset: 0, note: "Light and readable." }),
  font({ id: "gloria-hallelujah", name: "Gloria Hallelujah", category: "casual", variable: gloriaHallelujah.variable, family: primaryFamily(gloriaHallelujah), sizeRatio: 0.7, baselineOffset: 0, note: "Playful marker style." }),
  font({ id: "gochi-hand", name: "Gochi Hand", category: "casual", variable: gochiHand.variable, family: primaryFamily(gochiHand), sizeRatio: 0.7, baselineOffset: 0, note: "Warm handwritten print." }),
  font({ id: "nanum-pen-script", name: "Nanum Pen Script", category: "casual", variable: nanumPenScript.variable, family: primaryFamily(nanumPenScript), sizeRatio: 0.7, baselineOffset: 0, note: "Korean pen script." }),
  font({ id: "dancing-script", name: "Dancing Script", category: "script", variable: dancingScript.variable, family: primaryFamily(dancingScript), sizeRatio: 0.62, baselineOffset: 0, note: "Elegant flowing cursive." }),
  font({ id: "homemade-apple", name: "Homemade Apple", category: "script", variable: homemadeApple.variable, family: primaryFamily(homemadeApple), sizeRatio: 0.6, baselineOffset: 0, note: "True cursive with flourishes." }),
  font({ id: "zeyada", name: "Zeyada", category: "script", variable: zeyada.variable, family: primaryFamily(zeyada), sizeRatio: 0.58, baselineOffset: 0, note: "Thin, expressive cursive." }),
];

// Combines every font's CSS variable so next/font injects the @font-face rules.
export const handwritingFontVariables = HANDWRITING_FONTS.map((f) => f.variable).join(" ");

export function getHandwritingFont(id: string): HandwritingFont {
  return HANDWRITING_FONTS.find((f) => f.id === id) ?? HANDWRITING_FONTS[0];
}
