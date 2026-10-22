import puppeteer from "../fontkit/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js";
const A = process.argv[2];
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
const p = await b.newPage();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const setText = (t) => p.evaluate((t) => {
  const ta = document.querySelector("textarea");
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(ta, t);
  ta.dispatchEvent(new Event("input", { bubbles: true }));
}, t);
const pageCrop = async (name, y, h) => {
  await p.evaluate(() => { const s = document.querySelector(".page-scale"); if (s) s.style.transform = "none"; document.querySelector(".preview-scroll").scrollTop = 0; });
  await wait(300);
  const el = await p.$(".print-area .page");
  await el.screenshot({ path: `${A}/${name}.png` });
};

// 1. Laptop editor, light theme, sharp (2x).
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
await p.goto("http://localhost:3123/editor?font=font-001", { waitUntil: "networkidle0" });
await wait(1200);
await p.screenshot({ path: `${A}/editor.png` });

// 2. Font close-ups: same sentence in three of our fonts.
const essay = "**The Water Cycle**\n\nWater evaporates from oceans and lakes, rises as vapour, cools into clouds and returns to the earth as rain. This endless cycle keeps our rivers flowing and our crops growing.";
for (const f of ["genius-font", "font-001", "font-002"]) {
  await p.goto(`http://localhost:3123/editor?font=${f}`, { waitUntil: "networkidle0" });
  await setText(essay); await wait(900);
  await pageCrop(`font-${f}`, 150, 250);
}

// 3. Table + coloured ink (Genius Font, turquoise).
await p.goto("http://localhost:3123/editor?font=genius-font", { waitUntil: "networkidle0" });
await setText("**Planets at a glance**\n\n| Planet | Distance from Sun | Moons |\n| --- | --- | --- |\n| Mercury | 58 million km | 0 |\n| Earth | 150 million km | 1 |\n| Mars | 228 million km | 2 |\n| Jupiter | 778 million km | 95 |");
await wait(900);
await pageCrop("table", 150, 300);

// 4. Dark theme editor.
await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
await p.evaluate(() => localStorage.removeItem("theme"));
await p.goto("http://localhost:3123/editor?font=genius-font", { waitUntil: "networkidle0" });
await wait(1200);
await p.screenshot({ path: `${A}/editor-dark.png` });

// 5. PDF countdown dialog (light).
await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
await p.goto("http://localhost:3123/editor?font=font-001", { waitUntil: "networkidle0" });
await wait(800);
const [dl] = await p.$$("xpath/.//button[contains(normalize-space(),'Download PDF')]");
await dl.click(); await wait(2200);
const dlg = await p.$("[role=dialog]");
await dlg.screenshot({ path: `${A}/pdf-dialog.png` });

// 6. Phone preview (3x for crispness).
const m = await b.newPage();
await m.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await m.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
await m.goto("http://localhost:3123/editor?font=genius-font", { waitUntil: "networkidle0" });
await wait(800);
await m.screenshot({ path: `${A}/phone-write.png` });
const [tab] = await m.$$("xpath/.//button[@role='tab'][starts-with(normalize-space(),'Preview')]");
await tab.click(); await wait(1200);
await m.screenshot({ path: `${A}/phone-preview.png` });
await b.close();
console.log("captured");
