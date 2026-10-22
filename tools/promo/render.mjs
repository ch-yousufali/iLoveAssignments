// Steps the promo timeline frame by frame and encodes an H.264 MP4.
import { spawn } from "node:child_process";
import puppeteer from "../fontkit/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js";
const [html, out, fps = "30", dur = "30"] = process.argv.slice(2);
const FPS = Number(fps), N = Math.round(Number(dur) * FPS);
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--allow-file-access-from-files"] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await p.goto(`file://${html}`, { waitUntil: "networkidle0" });
await p.evaluate(() => document.fonts.ready);
const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "slow", "-crf", "18", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
for (let i = 0; i < N; i += 1) {
  await p.evaluate((t) => window.renderAt(t), i / FPS);
  const buf = await p.screenshot({ type: "jpeg", quality: 95 });
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
  if (i % 150 === 0) console.log(`frame ${i}/${N}`);
}
ff.stdin.end();
await new Promise((r) => ff.on("close", r));
await b.close();
console.log("done");
