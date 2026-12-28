/**
 * EndureQR studio: turns one slide description into a self-contained HTML page (fonts inlined), in one of several
 * looks, so the feed doesn't look like one template repeated. Used by render-s2.mjs for feed images, reel cards and
 * reel caption overlays.
 *
 * Themes: paper (warm editorial), lime (bold brand colour), dark (the site's look), indigo (quotes and proof),
 * photo (a real or Flow photo full-bleed), sand (product shots in a phone).
 */
import { readFile } from "node:fs/promises";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import qrcode from "qrcode-generator";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FONTS = process.env.FONTS_DIR || join(ROOT, "../stayqr/src/fonts");
const b64 = async (f) => (await readFile(f)).toString("base64");
const [clash5, clash6, inter, mono] = await Promise.all(["ClashDisplay-500.woff2", "ClashDisplay-600.woff2", "Inter-Variable.woff2", "JetBrainsMono-Variable.woff2"].map((f) => b64(join(FONTS, f))));

export const THEMES = {
  paper: { bg: "#F1ECE2", ink: "#141413", muted: "#5E5B53", rule: "rgba(20,20,19,.14)", accent: "#141413", mark: "#C9FF55", chipBg: "#141413", chipInk: "#F1ECE2", card: "rgba(255,255,255,.55)", cardLine: "rgba(20,20,19,.10)", markInk: "#141413" },
  lime: { bg: "#B6FF3B", ink: "#0A0D02", muted: "#33410F", rule: "rgba(10,13,2,.18)", accent: "#0A0D02", mark: "#0A0D02", chipBg: "#0A0D02", chipInk: "#B6FF3B", card: "rgba(10,13,2,.06)", cardLine: "rgba(10,13,2,.14)", markInk: "#B6FF3B" },
  dark: { bg: "#08090C", ink: "#F2F4F7", muted: "#9AA3B2", rule: "rgba(255,255,255,.10)", accent: "#B6FF3B", mark: "#B6FF3B", chipBg: "rgba(182,255,59,.12)", chipInk: "#B6FF3B", card: "rgba(255,255,255,.04)", cardLine: "rgba(255,255,255,.09)", markInk: "#0A0D02" },
  indigo: { bg: "#151A3D", ink: "#F3F4FF", muted: "#AEB4E8", rule: "rgba(255,255,255,.14)", accent: "#B6FF3B", mark: "#B6FF3B", chipBg: "rgba(255,255,255,.10)", chipInk: "#F3F4FF", card: "rgba(255,255,255,.06)", cardLine: "rgba(255,255,255,.12)", markInk: "#0A0D02" },
  sand: { bg: "#E6E1D6", ink: "#151513", muted: "#5F5C55", rule: "rgba(21,21,19,.14)", accent: "#151513", mark: "#C9FF55", chipBg: "#151513", chipInk: "#E6E1D6", card: "rgba(255,255,255,.6)", cardLine: "rgba(21,21,19,.10)", markInk: "#151513" },
  photo: { bg: "#000", ink: "#FFFFFF", muted: "rgba(255,255,255,.82)", rule: "rgba(255,255,255,.25)", accent: "#B6FF3B", mark: "#B6FF3B", chipBg: "rgba(0,0,0,.45)", chipInk: "#FFFFFF", card: "rgba(10,10,10,.55)", cardLine: "rgba(255,255,255,.18)", markInk: "#0A0D02" },
};

export const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** **word** → highlighted (marker on light themes, colour on dark ones) */
const rich = (s = "", t) => esc(s).replace(/\*\*(.+?)\*\*/g, `<span class="hl">$1</span>`).replace(/\n/g, "<br>");

/** A real, scannable QR code (dark on white, quiet zone) as SVG. */
export function qrSvg(text, size, { fg = "#0B0D12", bg = "#FFFFFF", radius = true } = {}) {
  const qr = qrcode(0, "M"); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), q = 4, cell = size / (n + q * 2);
  let m = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) m += `M${((c + q) * cell).toFixed(2)} ${((r + q) * cell).toFixed(2)}h${(cell + 0.35).toFixed(2)}v${(cell + 0.35).toFixed(2)}h-${(cell + 0.35).toFixed(2)}z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" rx="${radius ? cell * 2 : 0}" fill="${bg}"/><path fill="${fg}" d="${m}"/></svg>`;
}

const markSvg = (ink, lime = "#B6FF3B", s = 40) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="7" fill="none" stroke="${ink}" stroke-width="4"/><rect x="10.5" y="10.5" width="11" height="11" rx="3.2" fill="${lime}"/></svg>`;

const mime = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
export const dataUri = async (file) => `data:${mime[extname(file).toLowerCase()] || "image/jpeg"};base64,${await b64(file)}`;

/** 3×3 homography that maps the unit square onto quad [[x,y]×4] (tl,tr,br,bl), as a CSS matrix3d for a size×size box. */
function quadMatrix(bw, bh, quad) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = quad;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
  // unit square → quad, after scaling the w×h box to the unit square
  return `matrix3d(${a / bw},${d / bw},0,${g / bw},${b / bh},${e / bh},0,${h / bh},0,0,1,0,${c},${f},0,1)`;
}

function css(t, W, H) {
  const tall = H > 1500;
  return `
  @font-face{font-family:"Clash Display";font-weight:500;src:url(data:font/woff2;base64,${clash5}) format("woff2");unicode-range:U+0021-10FFFF}
  @font-face{font-family:"Clash Display";font-weight:600;src:url(data:font/woff2;base64,${clash6}) format("woff2");unicode-range:U+0021-10FFFF}
  @font-face{font-family:"Inter";font-weight:100 900;src:url(data:font/woff2;base64,${inter}) format("woff2")}
  @font-face{font-family:"JetBrains Mono";font-weight:100 900;src:url(data:font/woff2;base64,${mono}) format("woff2")}
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:${W}px;height:${H}px;background:${t.bg};color:${t.ink};font-family:Inter,sans-serif;overflow:hidden;-webkit-font-smoothing:antialiased}
  .f{position:absolute;inset:0;padding:${tall ? "200px 84px 220px" : "150px 80px 130px"};display:flex;flex-direction:column}
  .head{position:absolute;left:80px;right:80px;top:${tall ? 120 : 62}px;display:flex;align-items:center;justify-content:space-between;z-index:5}
  .brand{display:flex;align-items:center;gap:14px;font-family:"Clash Display";font-weight:600;font-size:32px;letter-spacing:-.02em}
  .tag{font-family:"JetBrains Mono";font-size:22px;letter-spacing:.12em;text-transform:uppercase;color:${t.muted}}
  .foot{position:absolute;left:80px;right:80px;bottom:${tall ? 130 : 56}px;display:flex;align-items:center;justify-content:space-between;font-family:"JetBrains Mono";font-size:24px;letter-spacing:.04em;color:${t.muted};z-index:5}
  .dots{display:flex;gap:10px;align-items:center}.dots i{display:block;width:12px;height:12px;border-radius:99px;background:${t.rule}}.dots i.on{width:40px;background:${t.ink}}
  .chip{align-self:flex-start;display:inline-flex;align-items:center;gap:12px;font-family:"JetBrains Mono";font-weight:500;font-size:24px;letter-spacing:.1em;text-transform:uppercase;padding:12px 22px;border-radius:999px;background:${t.chipBg};color:${t.chipInk}}
  h1{font-family:"Clash Display";font-weight:600;font-size:${tall ? 132 : 118}px;line-height:.94;letter-spacing:-.045em}
  h2{font-family:"Clash Display";font-weight:600;font-size:${tall ? 96 : 84}px;line-height:.98;letter-spacing:-.04em}
  h1,h2,h3{word-spacing:.08em}
  h3{font-family:"Clash Display";font-weight:600;font-size:52px;line-height:1.05;letter-spacing:-.03em}
  .hl{${["paper", "sand"].includes(t.name) ? `background:linear-gradient(transparent 52%,${t.mark} 52%, ${t.mark} 92%,transparent 92%);padding:0 .06em;margin:0 -.06em` : t.name === "lime" ? `text-decoration:underline;text-decoration-thickness:.09em;text-underline-offset:.12em` : `color:${t.mark}`}}
  p{font-size:40px;line-height:1.42;color:${t.muted}}
  .sub{font-size:40px;line-height:1.38;color:${t.muted};max-width:860px}
  .mono{font-family:"JetBrains Mono"}
  .grow{flex:1}
  .rule{height:2px;background:${t.rule};width:100%}
  .card{background:${t.card};border:1.5px solid ${t.cardLine};border-radius:28px}
  `;
}

const dots = (i, n) => (n > 1 ? `<div class="dots">${Array.from({ length: n }, (_, k) => `<i class="${k === i - 1 ? "on" : ""}"></i>`).join("")}</div>` : "");

/** Build the HTML for one slide. ctx: { W, H, index, total, tag } */
export async function slideHtml(s, ctx) {
  const t = { ...THEMES[s.theme || "paper"], name: s.theme || "paper" };
  const { W, H, index = 1, total = 1 } = ctx;
  const tall = H > 1500;
  const head = s.noHead ? "" : `<div class="head"><div class="brand">${markSvg(t.name === "lime" ? "#0A0D02" : t.ink, t.name === "lime" ? "#F6FFE6" : "#B6FF3B", 38)}EndureQR</div><div class="tag">${esc(s.tag || ctx.tag || "")}</div></div>`;
  const foot = s.noFoot ? "" : `<div class="foot"><span>endureqr.com</span>${index === 1 && total > 1 ? `<span style="color:${t.ink}">Swipe →</span>` : dots(index, total)}</div>`;
  let body = "", extra = "";
  const chip = s.eyebrow ? `<div class="chip">${esc(s.eyebrow)}</div>` : "";
  switch (s.kind) {
    case "cover": {
      const vis = s.qr ? `<div style="position:absolute;right:80px;bottom:${tall ? 300 : 200}px;transform:rotate(-6deg);border-radius:28px;box-shadow:0 30px 80px rgba(0,0,0,.25)">${qrSvg(s.qr, tall ? 380 : 330)}</div>` : "";
      const big = s.bigNum ? `<div style="position:absolute;right:50px;bottom:${tall ? 200 : 100}px;font-family:'Clash Display';font-weight:600;font-size:${tall ? 620 : 520}px;line-height:.8;letter-spacing:-.06em;color:transparent;-webkit-text-stroke:3px ${t.rule}">${esc(s.bigNum)}</div>` : "";
      body = `${big}<div style="display:flex;flex-direction:column;gap:38px;margin-top:${tall ? 90 : 60}px;position:relative">${chip}<h1 style="max-width:${s.qr ? 920 : 940}px">${rich(s.title, t)}</h1>${s.sub ? `<div class="sub">${rich(s.sub, t)}</div>` : ""}</div>${vis}`;
      break;
    }
    case "point":
      body = `<div class="grow"></div><div style="display:flex;flex-direction:column;gap:32px">
        <div class="mono" style="font-size:30px;letter-spacing:.1em;color:${t.muted}">${esc(s.num || "")}${s.label ? ` — ${esc(s.label).toUpperCase()}` : ""}</div>
        <div class="rule"></div><h2>${rich(s.title, t)}</h2><p>${rich(s.body, t)}</p></div><div class="grow" style="flex:.6"></div>`;
      break;
    case "list":
      body = `<div style="display:flex;flex-direction:column;gap:26px;margin-top:${tall ? 80 : 50}px">${chip}<h2>${rich(s.title, t)}</h2></div><div class="grow" style="flex:.35"></div>
        <div style="display:flex;flex-direction:column">${s.items.map((it, i) => `<div style="display:flex;gap:30px;align-items:baseline;padding:${s.items.length > 5 ? 22 : 28}px 0;border-top:2px solid ${t.rule}"><span class="mono" style="font-size:28px;color:${t.muted};min-width:52px">${String(i + 1).padStart(2, "0")}</span><span style="font-size:${s.items.length > 5 ? 38 : 42}px;line-height:1.3">${rich(it, t)}</span></div>`).join("")}</div><div class="grow"></div>`;
      break;
    case "checklist":
      body = `<div style="display:flex;flex-direction:column;gap:26px;margin-top:${tall ? 80 : 50}px">${chip}<h2>${rich(s.title, t)}</h2></div><div class="grow" style="flex:.4"></div>
        <div style="display:flex;flex-direction:column;gap:18px">${s.items.map((it) => `<div class="card" style="display:flex;gap:26px;align-items:center;padding:24px 28px"><span style="flex:none;width:50px;height:50px;border-radius:14px;border:3px solid ${t.ink};display:grid;place-items:center;font-size:30px;font-weight:700">✓</span><span style="font-size:38px;line-height:1.3">${rich(it, t)}</span></div>`).join("")}</div><div class="grow"></div>`;
      break;
    case "stat":
      body = `<div class="grow"></div>${chip}<div style="font-family:'Clash Display';font-weight:600;font-size:${s.bigSize || (tall ? 330 : 290)}px;line-height:.86;letter-spacing:-.055em;margin:34px 0 24px;color:${t.name === "dark" || t.name === "indigo" ? t.mark : t.ink}">${esc(s.big)}</div>
        <div class="mono" style="font-size:32px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:34px">${esc(s.label)}</div><div class="rule" style="margin-bottom:34px"></div><p style="max-width:900px">${rich(s.body, t)}</p><div class="grow"></div>`;
      break;
    case "compare":
      body = `<div style="display:flex;flex-direction:column;gap:26px;margin-top:${tall ? 80 : 40}px">${chip}<h2>${rich(s.title, t)}</h2></div><div class="grow" style="flex:.3"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:22px">${[s.left, s.right].map((col, i) => `<div class="card" style="padding:34px 32px;${i ? `background:${t.name === "paper" || t.name === "sand" ? "#141413" : t.mark};color:${t.name === "paper" || t.name === "sand" ? "#F1ECE2" : t.markInk};border:0` : ""}">
          <div class="mono" style="font-size:24px;letter-spacing:.1em;text-transform:uppercase;opacity:.75;margin-bottom:26px">${esc(col.label)}</div>
          ${col.items.map((it) => `<div style="font-size:34px;line-height:1.3;padding:16px 0;border-top:1.5px solid ${i ? "rgba(128,128,128,.35)" : t.rule}">${esc(it)}</div>`).join("")}</div>`).join("")}</div><div class="grow"></div>`;
      break;
    case "table":
      body = `<div style="display:flex;flex-direction:column;gap:26px;margin-top:${tall ? 80 : 40}px">${chip}<h2 style="font-size:72px">${rich(s.title, t)}</h2></div><div class="grow" style="flex:.3"></div>
        <table style="width:100%;border-collapse:collapse;font-size:32px">${s.head ? `<tr>${s.head.map((h, i) => `<th class="mono" style="text-align:${i ? "right" : "left"};font-weight:500;font-size:24px;letter-spacing:.08em;text-transform:uppercase;color:${t.muted};padding:0 0 18px">${esc(h)}</th>`).join("")}</tr>` : ""}
        ${s.rows.map((r) => `<tr>${r.map((c, i) => `<td style="border-top:2px solid ${t.rule};padding:22px 0;text-align:${i ? "right" : "left"};${i === r.length - 1 ? "font-weight:700" : ""};line-height:1.25">${rich(c, t)}</td>`).join("")}</tr>`).join("")}</table>
        ${s.note ? `<p style="font-size:28px;margin-top:28px">${rich(s.note, t)}</p>` : ""}<div class="grow"></div>`;
      break;
    case "quote":
      body = `<div class="grow"></div><div style="font-family:'Clash Display';font-weight:600;font-size:220px;line-height:.6;color:${t.mark};height:110px">“</div>
        <div style="font-family:'Clash Display';font-weight:500;word-spacing:.08em;font-size:${s.quote.length > 150 ? 54 : s.quote.length > 100 ? 62 : 72}px;line-height:1.14;letter-spacing:-.025em;margin-top:20px">${rich(s.quote, t)}</div>
        <div style="display:flex;align-items:center;gap:22px;margin-top:56px"><div style="width:72px;height:72px;border-radius:99px;background:${t.card};border:1.5px solid ${t.cardLine};display:grid;place-items:center;font-family:'Clash Display';font-weight:600;font-size:32px">${esc((s.name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join(""))}</div>
        <div><div style="font-size:36px;font-weight:600">${esc(s.name)}</div><div class="mono" style="font-size:24px;letter-spacing:.06em;color:${t.muted};margin-top:6px">${esc(s.source || "")}</div></div></div><div class="grow"></div>`;
      break;
    case "quotes":
      body = `<div style="display:flex;flex-direction:column;gap:26px;margin-top:${tall ? 80 : 40}px">${chip}<h2 style="font-size:76px">${rich(s.title, t)}</h2></div><div class="grow" style="flex:.3"></div>
        <div style="display:flex;flex-direction:column;gap:20px">${s.items.map((q) => `<div class="card" style="padding:28px 32px"><div style="font-size:33px;line-height:1.35">“${esc(q.quote)}”</div><div class="mono" style="font-size:22px;letter-spacing:.06em;color:${t.muted};margin-top:14px">— ${esc(q.name)}</div></div>`).join("")}</div><div class="grow"></div>`;
      break;
    case "steps":
      body = `<div style="display:flex;flex-direction:column;gap:26px;margin-top:${tall ? 80 : 40}px">${chip}<h2>${rich(s.title, t)}</h2></div><div class="grow" style="flex:.35"></div>
        <div style="display:flex;flex-direction:column;gap:0">${s.items.map((it, i) => `<div style="display:flex;gap:30px;padding:26px 0;border-top:2px solid ${t.rule}"><div style="flex:none;width:76px;height:76px;border-radius:99px;background:${t.name === "dark" || t.name === "indigo" ? t.mark : t.ink};color:${t.name === "dark" || t.name === "indigo" ? t.markInk : t.bg};display:grid;place-items:center;font-family:'Clash Display';font-weight:600;font-size:38px">${i + 1}</div><div><div style="font-size:40px;font-weight:600;line-height:1.2">${rich(it.h, t)}</div>${it.p ? `<div style="font-size:32px;line-height:1.35;color:${t.muted};margin-top:8px">${rich(it.p, t)}</div>` : ""}</div></div>`).join("")}</div><div class="grow"></div>`;
      break;
    case "device": {
      const shot = await dataUri(join(ROOT, s.img));
      const pw = s.phoneW || (s.side ? (tall ? 580 : 520) : (tall ? 640 : 560)), ph = Math.round(pw * 2.06);
      body = `<div style="display:flex;flex-direction:column;gap:24px;margin-top:${tall ? 80 : 30}px;position:relative;z-index:3;max-width:${s.side ? 450 : 940}px">${chip}<h2 style="font-size:${s.side ? 66 : 84}px">${rich(s.title, t)}</h2>${s.sub ? `<p style="font-size:34px">${rich(s.sub, t)}</p>` : ""}</div>
        <div style="position:absolute;${s.side ? `right:46px;top:${tall ? 260 : 190}px` : `left:50%;margin-left:-${pw / 2}px;bottom:-${Math.round(ph * (tall ? 0.16 : 0.34))}px`};width:${pw}px;height:${ph}px;border-radius:${pw * 0.15}px;background:#0B0B0C;padding:${pw * 0.035}px;box-shadow:0 50px 120px rgba(0,0,0,.35),inset 0 0 0 3px #2A2B2E;transform:${s.side ? "rotate(4deg)" : "none"}">
          <div style="width:100%;height:100%;border-radius:${pw * 0.12}px;overflow:hidden;background:#000 url(${shot}) top center/cover no-repeat"></div>
          <div style="position:absolute;left:50%;top:${pw * 0.06}px;width:${pw * 0.3}px;height:${pw * 0.075}px;margin-left:-${pw * 0.15}px;border-radius:99px;background:#0B0B0C"></div></div>`;
      break;
    }
    case "photo": {
      const img = await dataUri(join(ROOT, s.img));
      // s.quad: the sign's 4 corners (tl,tr,br,bl) as fractions of the slide; s.print: what is printed on it
      const pw = 600, ph = Math.round(600 * (s.printRatio || 1.3));
      const pr = s.print || {};
      const printed = !s.quad ? "" : pr.img
        ? `<div style="position:absolute;left:0;top:0;width:${pw}px;height:${ph}px;transform-origin:0 0;transform:${quadMatrix(pw, ph, s.quad.map(([x, y]) => [x * W, y * H]))};border-radius:${pr.radius || 0}px;overflow:hidden;background:url(${await dataUri(join(ROOT, pr.img))}) top center/cover;filter:${s.printFilter || "none"}"></div>`
        : `<div style="position:absolute;left:0;top:0;width:${pw}px;height:${ph}px;transform-origin:0 0;transform:${quadMatrix(pw, ph, s.quad.map(([x, y]) => [x * W, y * H]))};filter:${s.printFilter || "brightness(.95) contrast(.97) saturate(.9)"};display:flex;flex-direction:${pr.row ? "row" : "column"};align-items:center;justify-content:center;gap:${pr.row ? 34 : 26}px;color:${pr.ink || "#141413"};text-align:${pr.row ? "left" : "center"};padding:${pr.pad || 0}px">
          ${pr.row ? `<div style="width:${pr.qrSize || 380}px;height:${pr.qrSize || 380}px;flex:none">${qrSvg(s.qr, pr.qrSize || 380, { radius: false, bg: pr.paper || "#FFFFFF" }).replace("<svg ", '<svg style="display:block" ')}</div><div style="display:flex;flex-direction:column;gap:16px">` : ""}
          ${pr.top ? `<div style="font-family:'Clash Display';font-weight:600;font-size:${pr.topSize || 66}px;line-height:1;letter-spacing:-.02em;white-space:pre-line">${esc(pr.top)}</div>` : ""}
          ${pr.row ? "" : `<div style="width:${pr.qrSize || 380}px;height:${pr.qrSize || 380}px">${qrSvg(s.qr, pr.qrSize || 380, { radius: false, bg: pr.paper || "#FFFFFF" }).replace("<svg ", '<svg style="display:block" ')}</div>`}
          ${pr.bottom ? `<div style="font-family:'JetBrains Mono';font-size:${pr.bottomSize || 30}px;letter-spacing:.06em;line-height:1.3;white-space:pre-line">${esc(pr.bottom)}</div>` : ""}
          ${pr.row ? "</div>" : ""}</div>`;
      const qr = printed;
      const pos = s.textPos || "bottom";
      body = `<div style="position:absolute;inset:0;background:url(${img}) ${s.focus || "center"}/cover no-repeat"></div>${qr}
        <div style="position:absolute;inset:0;background:${pos === "top" ? "linear-gradient(rgba(0,0,0,.72),rgba(0,0,0,.25) 45%,transparent 62%),linear-gradient(transparent 86%,rgba(0,0,0,.45))" : "linear-gradient(rgba(0,0,0,.5),transparent 14%),linear-gradient(transparent 38%,rgba(0,0,0,.35) 55%,rgba(0,0,0,.86))"}"></div>
        <div style="position:absolute;left:80px;right:80px;${pos === "top" ? `top:${tall ? 230 : 160}px` : `bottom:${tall ? 230 : 140}px`};display:flex;flex-direction:column;gap:28px">${chip}<h1 style="font-size:${s.size || (tall ? 112 : 100)}px;text-shadow:0 4px 30px rgba(0,0,0,.35)">${rich(s.title, t)}</h1>${s.sub ? `<div class="sub" style="color:rgba(255,255,255,.88)">${rich(s.sub, t)}</div>` : ""}</div>`;
      break;
    }
    case "sheet": { // a printable (A4 sheet or card) shown as paper
      const img = await dataUri(join(ROOT, s.img));
      body = `<div style="display:flex;flex-direction:column;gap:24px;margin-top:${tall ? 80 : 30}px;position:relative;z-index:3">${chip}<h2 style="font-size:78px">${rich(s.title, t)}</h2>${s.sub ? `<p style="font-size:34px;max-width:860px">${rich(s.sub, t)}</p>` : ""}</div>
        <div class="grow"></div><div style="display:flex;justify-content:center;margin-bottom:${tall ? 40 : 10}px"><img src="${img}" style="max-width:${s.maxW || 760}px;max-height:${s.maxH || (tall ? 1150 : 760)}px;border-radius:6px;box-shadow:0 2px 0 rgba(0,0,0,.04),0 30px 70px rgba(0,0,0,.22);transform:rotate(${s.rotate ?? -2}deg)"></div><div class="grow" style="flex:.3"></div>`;
      break;
    }
    case "cta":
      body = `<div class="grow"></div><div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:34px">${chip ? chip.replace("align-self:flex-start", "") : ""}<h2 style="max-width:900px">${rich(s.title, t)}</h2>${s.body ? `<p style="max-width:820px">${rich(s.body, t)}</p>` : ""}
        <div style="margin-top:14px;padding:18px;border-radius:36px;background:#fff;box-shadow:0 30px 80px rgba(0,0,0,.18)">${qrSvg(s.url, tall ? 380 : 330)}</div>
        <div class="mono" style="font-size:30px;letter-spacing:.02em">${esc(s.url.replace(/^https:\/\//, ""))}</div></div><div class="grow"></div>`;
      break;
    case "card": // reel title / end card (tall)
      body = `<div class="grow"></div>${chip}<h1 style="margin-top:36px;font-size:${s.size || 140}px">${rich(s.title, t)}</h1>${s.sub ? `<div class="sub" style="margin-top:34px">${rich(s.sub, t)}</div>` : ""}<div class="grow"></div>`;
      break;
    case "caption": { // transparent overlay for reels: a lower-third or top banner
      const top = s.at === "top";
      return `<!doctype html><html><head><meta charset="utf-8"><style>${css(t, W, H)} html,body{background:transparent}</style></head><body>
        <div style="position:absolute;left:60px;right:60px;${top ? "top:150px" : "bottom:230px"};display:flex;justify-content:center">
          <div style="background:${s.bg || "rgba(8,9,12,.86)"};color:${s.fg || "#fff"};border-radius:30px;padding:30px 40px;box-shadow:0 20px 60px rgba(0,0,0,.35);border:1.5px solid rgba(255,255,255,.12);max-width:960px">
            ${s.step ? `<div class="mono" style="font-size:26px;letter-spacing:.12em;color:#B6FF3B;margin-bottom:10px">${esc(s.step)}</div>` : ""}
            <div style="font-family:'Clash Display';font-weight:600;font-size:${s.size || 56}px;line-height:1.08;letter-spacing:-.02em">${rich(s.text, { ...THEMES.dark, name: "dark" })}</div></div></div></body></html>`;
    }
    default:
      throw new Error(`Unknown slide kind: ${s.kind}`);
  }
  const bgImg = s.bgImg ? `<div style="position:absolute;inset:0;background:url(${await dataUri(join(ROOT, s.bgImg))}) center/cover;opacity:${s.bgOpacity ?? 0.18}"></div>` : "";
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css(t, W, H)}</style></head><body>${bgImg}${extra}${head}<div class="f">${body}</div>${foot}</body></html>`;
}
