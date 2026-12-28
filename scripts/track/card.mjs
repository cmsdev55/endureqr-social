// Renders the printed face of the table tent (600x900 PNG) with a real QR code
import { createRequire } from "node:module"; import fs from "node:fs";
const f64 = (n) => `data:font/woff2;base64,${fs.readFileSync(`${new URL("../../../stayqr/src/fonts/", import.meta.url).pathname}${n}`).toString("base64")}`;
import { qrSvg } from "../studio.mjs";
const { chromium } = createRequire(new URL("../../../stayqr/package.json", import.meta.url))("playwright");
const [out, url, top, bottom] = process.argv.slice(2);
const html = `<style>@font-face{font-family:C;src:url(${f64("ClashDisplay-600.woff2")});unicode-range:U+0021-10FFFF}@font-face{font-family:M;src:url(${f64("JetBrainsMono-Variable.woff2")})}
body{margin:0;width:600px;height:900px;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;color:#141413;font-family:C,sans-serif}
h1{margin:0;font-size:74px;line-height:.98;text-align:center;letter-spacing:-.02em;word-spacing:.08em}p{margin:0;font-family:M;font-size:26px;letter-spacing:.08em;text-align:center;line-height:1.35}</style>
<h1>${top.replace(/\n/g, "<br>")}</h1><div style="width:400px;height:400px">${qrSvg(url, 400, { radius: false })}</div><p>${bottom.replace(/\n/g, "<br>")}</p>`;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 600, height: 900 } });
await p.goto("about:blank"); await p.setContent(html); await p.waitForTimeout(400);
await p.screenshot({ path: out }); await b.close();
