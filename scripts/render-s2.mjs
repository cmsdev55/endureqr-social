#!/usr/bin/env node
/**
 * Renders series 2 of posts.json into media/ (served by GitHub Pages for Instagram's API).
 *
 *   node scripts/render-s2.mjs            # every day
 *   node scripts/render-s2.mjs 3 7        # only days 3 and 7
 *
 * Feed posts: 1080×1350 JPEGs from scripts/studio.mjs      → media/s2-dNN-1.jpg …
 * Reels: 1080×1920 = [title card] + clip + captions + end card, original music (scripts/music.mjs)
 *        → media/s2-dNN.mp4 + media/s2-dNN-cover.jpg
 * Clips live in assets/: rec/ = screen recordings of endureqr.com, flow/ = Google Flow footage.
 * Needs ffmpeg/ffprobe on PATH and `npm install`.
 */
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
import { slideHtml } from "./studio.mjs";
import { makeTrack, moodFor } from "./music.mjs";
import { mediaId } from "./captions.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "media");
const { posts, series } = JSON.parse(await readFile(join(ROOT, "posts.json"), "utf8"));
const only = process.argv.slice(2).map(Number).filter(Boolean);
const INTRO = 2.4, OUTRO = 3.2, XF = 0.35; // seconds; XF = crossfade between parts
const run = (args) => execFileSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...args], { stdio: "inherit" });
const dur = (f) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim());

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
async function png(slide, W, H, file, ctx = {}) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.setContent(await slideHtml(slide, { W, H, ...ctx }));
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(80);
  await page.screenshot({ path: file, type: file.endsWith(".jpg") ? "jpeg" : "png", quality: file.endsWith(".jpg") ? 90 : undefined, omitBackground: file.endsWith(".png") });
  await page.close();
}

for (const post of posts.filter((p) => !only.length || only.includes(p.day))) {
  const id = mediaId(post.day, series);
  if (post.format !== "reel") {
    for (const [i, s] of post.slides.entries()) await png(s, 1080, 1350, join(OUT, `${id}-${i + 1}.jpg`), { index: i + 1, total: post.slides.length });
    console.log(`${id}  ${post.format.padEnd(8)}  ${post.slides.length} image(s)`);
    continue;
  }
  const r = post.reel, tmp = join(tmpdir(), `eqr-${id}`);
  await rm(tmp, { recursive: true, force: true }); await mkdir(tmp, { recursive: true });
  const clipFile = join(ROOT, r.clip.file);
  try { await readFile(clipFile); } catch { console.log(`${id}  SKIPPED: ${r.clip.file} is missing`); continue; }
  const clipLen = Math.min(r.clip.max || 16, dur(clipFile) - (r.clip.start || 0));
  const hasIntro = !!r.intro;
  if (hasIntro) await png(r.intro, 1080, 1920, join(tmp, "intro.png"));
  await png(r.outro, 1080, 1920, join(tmp, "outro.png"));
  for (const [i, c] of r.captions.entries()) await png({ kind: "caption", theme: "dark", ...c }, 1080, 1920, join(tmp, `cap${i}.png`));

  // parts: intro (still, slow zoom) → clip (scaled to 1080×1920) → outro (still)
  const inputs = [], chains = [];
  let n = 0;
  if (hasIntro) { inputs.push("-loop", "1", "-framerate", "30", "-t", String(INTRO), "-i", join(tmp, "intro.png")); chains.push(`[${n}:v]scale=1188:2112,zoompan=z='min(1+on/900,1.05)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30,format=yuv420p,setsar=1[p${n}]`); n++; }
  const clipIdx = n;
  inputs.push("-ss", String(r.clip.start || 0), "-t", String(clipLen), "-i", clipFile);
  chains.push(`[${n}:v]scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,fps=30,format=yuv420p,setsar=1[c0]`); n++;
  // captions over the clip
  let last = "c0";
  for (const [i, c] of r.captions.entries()) {
    inputs.push("-loop", "1", "-framerate", "30", "-t", String(c.d), "-i", join(tmp, `cap${i}.png`));
    chains.push(`[${n}:v]format=rgba,fade=in:st=0:d=0.25:alpha=1,fade=out:st=${(c.d - 0.3).toFixed(2)}:d=0.3:alpha=1,setpts=PTS-STARTPTS+${c.t}/TB[k${i}]`);
    chains.push(`[${last}][k${i}]overlay=0:0:eof_action=pass[c${i + 1}]`); last = `c${i + 1}`; n++;
  }
  chains.push(`[${last}]null[p${clipIdx}]`);
  const outIdx = n;
  inputs.push("-loop", "1", "-framerate", "30", "-t", String(OUTRO), "-i", join(tmp, "outro.png"));
  chains.push(`[${n}:v]format=yuv420p,setsar=1,fps=30[p${outIdx}]`); n++;
  // crossfades
  const parts = [...(hasIntro ? [{ i: 0, d: INTRO }] : []), { i: clipIdx, d: clipLen }, { i: outIdx, d: OUTRO }];
  let acc = `p${parts[0].i}`, t = parts[0].d; const transitions = [];
  for (const [k, p] of parts.slice(1).entries()) {
    const off = (t - XF).toFixed(3); transitions.push(Number(off) + XF / 2);
    chains.push(`[${acc}][p${p.i}]xfade=transition=${k === 0 && hasIntro ? "slideup" : "fade"}:duration=${XF}:offset=${off}[x${k}]`);
    acc = `x${k}`; t = t - XF + p.d;
  }
  const silent = join(tmp, "v.mp4");
  run([...inputs, "-filter_complex", chains.join(";"), "-map", `[${acc}]`, "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-r", "30", silent]);
  const seconds = dur(silent);
  const wav = join(tmp, "m.wav");
  await writeFile(wav, makeTrack({ mood: moodFor(r.sound), seconds, seed: post.day + 100, transitions }));
  run(["-i", silent, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", join(OUT, `${id}.mp4`)]);
  // cover: the title card, or for footage-only reels a frame with the first caption
  if (hasIntro) run(["-i", join(tmp, "intro.png"), "-q:v", "3", join(OUT, `${id}-cover.jpg`)]);
  else {
    run(["-ss", "1.2", "-i", clipFile, "-frames:v", "1", "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920", join(tmp, "frame.png")]);
    run(["-i", join(tmp, "frame.png"), "-i", join(tmp, "cap0.png"), "-filter_complex", "overlay=0:0", "-q:v", "3", join(OUT, `${id}-cover.jpg`)]);
  }
  await rm(tmp, { recursive: true, force: true });
  console.log(`${id}  reel      ${seconds.toFixed(1)} s (${r.captions.length} captions)`);
}
await browser.close();
