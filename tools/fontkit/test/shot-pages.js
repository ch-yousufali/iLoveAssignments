// Screenshots every preview page of /editor?<query> at 1:1.
// Usage: node test/shot-pages.js <out_prefix> [query] [baseUrl]
import puppeteer from "puppeteer-core";
const [prefix, query = "", base = "http://localhost:3123"] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${base}/editor?${query}`, { waitUntil: "networkidle0" });
  await page.waitForSelector(".print-area .page");
  await page.evaluate(() => { const s = document.querySelector(".page-scale"); if (s) s.style.transform = "none"; });
  const pages = await page.$$(".print-area .page");
  for (const [i, el] of pages.entries()) await el.screenshot({ path: `${prefix}-${i + 1}.png` });
  console.log(`${pages.length} page(s)`);
} finally {
  await browser.close();
}
