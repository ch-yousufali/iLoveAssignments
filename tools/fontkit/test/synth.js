// Pipeline self-test: writes every cell with a known handwriting font, then
// renders each sheet as a skewed "phone photo" on a grey table.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { sheetSvg } from "../make-template.js";
import { SHEETS } from "../sheets.js";

const out = resolve("test/out");
mkdirSync(out, { recursive: true });
const font = resolve("../../frontend/public/fonts/caveat.woff2");

for (const sheet of SHEETS) {
  const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:T;src:url(file://${font})}
body{margin:0;background:#6b6258;width:1500px;height:2000px;overflow:hidden}
.p{position:absolute;left:130px;top:110px;width:1240px;background:#fbfaf6;
transform:perspective(2600px) rotateX(5deg) rotateZ(-2.5deg);filter:brightness(.97)}
.p svg{width:1240px;height:1754px;display:block}
.sh{position:absolute;inset:0;background:linear-gradient(110deg,transparent 40%,rgba(0,0,0,.18) 55%,transparent 70%)}
</style><div class="p">${sheetSvg(sheet, "T").replace(/width="210mm" height="297mm"/, "")}<div class="sh"></div></div>`;
  const htmlPath = resolve(out, `sheet${sheet.id}.html`);
  writeFileSync(htmlPath, html);
  execFileSync("google-chrome", ["--headless", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--virtual-time-budget=3000", `--screenshot=${resolve(out, `photo-sheet${sheet.id}.png`)}`, "--window-size=1500,2000", `file://${htmlPath}`], { stdio: "ignore" });
  console.log(`wrote test/out/photo-sheet${sheet.id}.png`);
}
