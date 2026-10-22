// Screenshots a tall HTML page and splits it into viewable chunks.
// Usage: node test/shoot.js <page.html> <out-prefix> [width] [chunkHeight] [chunks]
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import Jimp from "jimp";
const [page, prefix, w = "1500", ch = "1800", n = "3"] = process.argv.slice(2);
const full = resolve(`${prefix}-full.png`);
execFileSync("google-chrome", ["--headless", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--virtual-time-budget=3000", `--screenshot=${full}`, `--window-size=${w},${Number(ch) * Number(n)}`, `file://${resolve(page)}`], { stdio: "ignore" });
const img = await Jimp.read(full);
for (let i = 0; i < Number(n); i += 1) {
  await img.clone().crop(0, i * Number(ch), Number(w), Number(ch)).writeAsync(resolve(`${prefix}-${i + 1}.png`));
}
console.log("ok");
