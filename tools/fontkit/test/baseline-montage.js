// Renders every font in the running editor and stacks the same cropped rows
// into one image, so text-vs-rule alignment can be compared across fonts.
// Usage: node test/baseline-montage.js <out.png> [paper] [baseUrl]
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import Jimp from "jimp";

const [out, paper = "ruled", base = "http://localhost:3123"] = process.argv.slice(2);

// Font ids straight from the app's single source of truth.
const fontsSrc = readFileSync(resolve("../../frontend/lib/fonts.ts"), "utf8");
const ids = [...fontsSrc.matchAll(/font\(\{ id: "([^"]+)"/g)].map((m) => m[1]);

// Crop window inside a 1440x900 editor screenshot: the first text rows of
// the preview page (same rows for every font, since layout is shared).
const CROP = { x: 640, y: 430, w: 640, h: 170 };

const dir = mkdtempSync(join(tmpdir(), "montage-"));
const label = await Jimp.loadFont(Jimp.FONT_SANS_16_BLACK);
const sheet = new Jimp(CROP.w + 170, CROP.h * ids.length, 0xffffffff);
try {
  for (const [i, id] of ids.entries()) {
    const shot = join(dir, `${id}.png`);
    execFileSync("google-chrome", ["--headless", "--disable-gpu", "--hide-scrollbars", "--virtual-time-budget=12000", `--screenshot=${shot}`, "--window-size=1440,900", "--blink-settings=preferredColorScheme=1", `${base}/editor?font=${id}&paper=${paper}`], { stdio: "ignore" });
    const img = (await Jimp.read(shot)).crop(CROP.x, CROP.y, CROP.w, CROP.h);
    sheet.composite(img, 170, i * CROP.h);
    sheet.print(label, 6, i * CROP.h + CROP.h / 2 - 8, id);
    sheet.scan(0, i * CROP.h, sheet.bitmap.width, 1, function (x, y, k) { this.bitmap.data.writeUInt32BE(0xff0000ff, k); });
  }
  await sheet.writeAsync(resolve(out));
  console.log(`wrote ${out} (${ids.length} fonts, paper=${paper})`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
