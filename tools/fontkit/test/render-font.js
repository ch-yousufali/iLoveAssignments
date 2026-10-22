// Renders sample text in a built font on ruled paper, cycling alternates
// the way the editor will, so a font can be judged by eye.
// Usage: node test/render-font.js <font.woff2> <out.png> [text]
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const [fontPath, out, text] = process.argv.slice(2);
const woff2 = resolve(fontPath);
const { variants } = JSON.parse(readFileSync(woff2.replace(/\.woff2$/, ".json"), "utf8"));
const sample = text ?? [
  "The Echoing Green by William Blake is part of his songs",
  "of innocence where the poet celebrates the joy and",
  "vitality of nature, youth and spring. Birds sing at",
  "the rising sun, creating an atmosphere of happiness.",
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz",
  "0123456789 . , ; : ! ? ' \" - ( ) / & + =",
].join("\n");

// Same per-character cycling the app uses: every k-th repeat takes an alternate.
const seen = {};
const shaped = [...sample].map((c) => {
  const alts = variants[c];
  if (!alts) return c;
  const k = (seen[c] = (seen[c] ?? -1) + 1) % (alts.length + 1);
  return k ? alts[k - 1] : c;
}).join("");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:F;src:url(file://${woff2})}
body{margin:0;padding:22px 36px;width:1100px;background:#fff;color:#1e3a8a;font:40px/52px F,monospace;white-space:pre;
background-image:repeating-linear-gradient(transparent 0 51px,#a9bedd 51px 52px);background-position:0 9px}
</style><body>${esc(shaped)}`;
const htmlPath = resolve(out.replace(/\.png$/, ".html"));
writeFileSync(htmlPath, html);
execFileSync("google-chrome", ["--headless", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--virtual-time-budget=3000", `--screenshot=${resolve(out)}`, "--window-size=1180,360", `file://${htmlPath}`], { stdio: "ignore" });
console.log(`wrote ${out}`);
