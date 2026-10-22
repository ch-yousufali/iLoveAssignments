// End-to-end check of "Download PDF": clicks the button in the real editor,
// waits through the countdown, captures the downloaded PDF, and screenshots
// page 1 of the preview at 1:1 for a side-by-side comparison.
// Usage: node test/pdf-export.js <out_dir> [query] [baseUrl]
import { mkdirSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import puppeteer from "puppeteer-core";

const [outArg, query = "font=font-001&paper=ruled", base = "http://localhost:3123"] = process.argv.slice(2);
const out = resolve(outArg);
mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  const cdp = await page.createCDPSession();
  await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: out });

  await page.goto(`${base}/editor?${query}`, { waitUntil: "networkidle0" });
  await page.waitForSelector(".print-area .page");

  // Preview page 1 at its natural size (the preview may be scaled to fit).
  await page.evaluate(() => {
    const scale = document.querySelector(".page-scale");
    if (scale) scale.style.transform = "none";
  });
  const first = await page.$(".print-area .page");
  await first.screenshot({ path: join(out, "preview-page1.png") });
  await page.reload({ waitUntil: "networkidle0" });
  await page.waitForSelector(".print-area .page");

  const started = Date.now();
  const [button] = await page.$$("xpath/.//button[normalize-space()='Download PDF']");
  await button.click();
  await page.waitForSelector("[role=dialog]");
  const title = await page.$eval("#pdf-dialog-title", (el) => el.textContent);
  console.log(`dialog opened: "${title}"`);

  // Wait for the downloaded file (countdown + render).
  let file = null;
  for (let i = 0; i < 60 && !file; i += 1) {
    await new Promise((r) => setTimeout(r, 500));
    file = readdirSync(out).find((f) => f.endsWith(".pdf"));
  }
  if (!file) throw new Error("no PDF downloaded");
  const finalTitle = await page.$eval("#pdf-dialog-title", (el) => el.textContent);
  console.log(`downloaded ${file} (${statSync(join(out, file)).size} bytes) after ${((Date.now() - started) / 1000).toFixed(1)}s; dialog: "${finalTitle}"`);
} finally {
  await browser.close();
}
