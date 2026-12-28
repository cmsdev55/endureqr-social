#!/usr/bin/env node
/** Renders slides from a JSON file to PNGs for a quick look: node scripts/preview.mjs slides.json outdir [W H] */
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { slideHtml } from "./studio.mjs";
const [file, out, W = 1080, H = 1350] = process.argv.slice(2);
const slides = JSON.parse(await readFile(file, "utf8"));
await mkdir(out, { recursive: true });
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +W, height: +H } });
for (const [i, s] of slides.entries()) {
  await p.setContent(await slideHtml(s, { W: +W, H: +H, index: s.index || 1, total: s.total || 1, tag: s.tag }));
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(100);
  await p.screenshot({ path: `${out}/${String(i + 1).padStart(2, "0")}.png` });
}
await b.close(); console.log("ok", slides.length);
