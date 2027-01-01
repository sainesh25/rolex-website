/**
 * Renders the static-fallback gallery from this project's own 3D watch model.
 *
 *   node scripts/capture-fallback.mjs            # needs a running server
 *   CAPTURE_BASE_URL=http://127.0.0.1:3103 node scripts/capture-fallback.mjs
 *
 * Writes public/images/fallback/{front,three-quarter,rear,dial-macro,movement,exploded,night}.jpg
 * Self-rendered imagery — no third-party assets.
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

const BASE = process.env.CAPTURE_BASE_URL ?? "http://127.0.0.1:3103";
const OUT = path.resolve("public/images/fallback");
mkdirSync(OUT, { recursive: true });

const SHOTS = [
  { id: "front", query: "?mode=inspect&view=front&env=studio" },
  { id: "three-quarter", query: "?mode=inspect&view=three-quarter&env=studio" },
  { id: "rear", query: "?mode=inspect&view=back&env=studio" },
  { id: "dial-macro", query: "?mode=inspect&view=macro&env=daylight" },
  { id: "movement", query: "?mode=inspect&view=movement&env=studio" },
  { id: "exploded", query: "?mode=inspect&view=side&exploded=1&env=studio" },
  { id: "night", query: "?mode=inspect&env=lume&night=1&view=front" },
];

const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
});

for (const shot of SHOTS) {
  const page = await context.newPage();
  await page.goto(BASE + "/" + shot.query, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('main[data-init="INTERACTIVE_READY"]', { timeout: 30000 });
  // Camera preset transition + environment blend settle.
  await page.waitForTimeout(3600);
  await page.addStyleTag({
    content:
      ".configurator,.site-header,.hotspot-layer,.story-overlay,.loader,.story-card{display:none!important}",
  });
  const canvas = page.locator(".scene-layer canvas");
  await canvas.screenshot({
    path: path.join(OUT, `${shot.id}.jpg`),
    type: "jpeg",
    quality: 84,
  });
  console.log("[capture-fallback]", shot.id);
  await page.close();
}

await browser.close();
