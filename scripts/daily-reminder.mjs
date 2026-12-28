#!/usr/bin/env node
/**
 * Every morning, opens ONE GitHub issue assigned to the repo owner with everything to post by hand today:
 *   1. X: today's post from posts.json (one-click "open X with this text" link + the images or video)
 *   2. Quora: a question to answer (community.json), with a drafted answer
 *   3. Reddit: where to look and a drafted comment or post (community.json)
 * GitHub emails it and pushes it to the GitHub mobile app. Yesterday's reminder is closed automatically.
 * Free: no X API, no email service. Run daily by .github/workflows/daily-reminder.yml.
 *
 *   node scripts/daily-reminder.mjs --dry-run           # what today's reminder would say
 *   node scripts/daily-reminder.mjs --day 5 --dry-run   # the reminder for day 5
 *
 * Day 1 is "start" in posts.json (community.json uses the same days). One-off posts in specials.json add their X
 * text on their date, even before the series starts.
 * Environment: GITHUB_TOKEN + GITHUB_REPOSITORY (given by Actions), REMINDER_ASSIGNEE (optional, default: repo owner).
 */
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { MEDIA, dateFor, dayFor, mediaFor } from "./captions.mjs";
import { xLength } from "./x.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const DRY = argv.includes("--dry-run");
const dayArg = argv.includes("--day") ? Number(argv[argv.indexOf("--day") + 1]) : null;

const file = JSON.parse(await readFile(join(ROOT, "posts.json"), "utf8"));
const community = JSON.parse(await readFile(join(ROOT, "community.json"), "utf8").catch(() => '{"days":[]}'));
const start = file.start || process.env.SOCIAL_START_DATE;
if (!start) throw new Error('posts.json needs a "start" date');
const { specials = [] } = JSON.parse(await readFile(join(ROOT, "specials.json"), "utf8").catch(() => "{}"));
const day = dayArg || dayFor(start);
const when = dateFor(start, day);
const post = file.posts.find((p) => p.day === day);
const extra = community.days.find((d) => d.day === day);
const special = specials.find((s) => s.date === when && s.x); // one-off posts (specials.json) on their date
if (!post && !extra && !special) {
  console.log(day < 1 ? `Day ${day}: the series starts on ${start}. No reminder yet.` : `Day ${day}: nothing in posts.json or community.json. Add the next month to keep going.`);
  process.exit(0);
}

const TITLE = "📣 Today";
const title = post || extra ? `${TITLE} (${when}): day ${day}: post on X, Quora and Reddit` : `${TITLE} (${when}): ${special.name} for X`;
const quote = (t) => "```\n" + t + "\n```";
const parts = [];

const xPost = post?.x ? { x: post.x, media: mediaFor(post, file.series) } : special ? { x: special.x, media: { images: special.images.map((f) => `${MEDIA}/${f}`) } } : null;
if (xPost) {
  if (xLength(xPost.x) > 280) throw new Error(`Day ${day} X text is ${xLength(xPost.x)} characters; X allows 280`);
  const media = xPost.media;
  const n = Math.min(media.images?.length || 0, 4);
  const attach = media.video
    ? `Attach the video (open, save, then add it in X with the 🖼️ button): ${media.video}`
    : `Attach ${n} image${n > 1 ? "s" : ""} (X allows 4; open, save, then add in X with the 🖼️ button):

${media.images.slice(0, 4).map((u, i) => `[Image ${i + 1}](${u})`).join(" · ")}

${media.images.slice(0, 4).map((u) => `<img src="${u}" width="150">`).join(" ")}`;
  parts.push(`## 1. X (Twitter)

**[Open X with the text already filled in](https://x.com/intent/post?text=${encodeURIComponent(xPost.x)})** (on your phone it opens the X app). Or copy it (${xLength(xPost.x)}/280):

${quote(xPost.x)}

${attach}

Post it, or tap 🕒 in X to schedule it for the evening (Instagram and Facebook go out by themselves).`);
}

if (extra?.quora) {
  const q = extra.quora;
  parts.push(`## 2. Quora

**Question:** [${q.question}](${q.url})

Open it, tap **Answer**, paste this and change anything you'd say differently:

${quote(q.answer)}
${q.link ? "\nThis one has a link to EndureQR with the \"I make EndureQR\" line. Keep that line: Quora removes answers that hide who wrote them." : "\nNo link in this one on purpose: helpful answers without links build the profile, so the answers with links get trusted."}`);
}

if (extra?.reddit) {
  const r = extra.reddit;
  const what = r.type === "post"
    ? `**Make a new post** in ${r.subreddit}. First read the subreddit's rules (sidebar) and check posts like this are allowed.

**Title:**
${quote(r.title)}

**Text:**`
    : `**Find a thread:** [search ${r.subreddit}](${r.find})

**Look for:** ${r.look_for}

**Reply with** (adapt it to what they asked):`;
  parts.push(`## 3. Reddit

${what}

${quote(r.body)}

⚠️ Write it in your own words before posting. Many subreddits remove posts that read like AI, and a removed post hurts the account more than skipping a day.${/endureqr/i.test(r.body) ? " This one mentions EndureQR: keep the \"I make it\" part, Reddit bans hidden self-promotion." : ""}`);
}

const body = `${parts.join("\n\n---\n\n")}

---

Close this issue when you're done. Tomorrow's reminder closes it for you anyway.`;
console.log(`${title}\n\n${body}\n`);
if (DRY) process.exit(0);

const repo = process.env.GITHUB_REPOSITORY;
const token = process.env.GITHUB_TOKEN;
if (!repo || !token) throw new Error("GITHUB_REPOSITORY and GITHUB_TOKEN are required (they're set automatically in Actions)");
const api = (path, init = {}) =>
  fetch(`https://api.github.com/repos/${repo}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
  }).then(async (r) => {
    const json = await r.json();
    if (!r.ok) throw new Error(`${path}: ${r.status} ${json.message}`);
    return json;
  });

const recent = await api(`/issues?state=all&per_page=50`);
const mine = recent.filter((i) => !i.pull_request && i.title.startsWith(TITLE));
for (const old of mine.filter((i) => i.state === "open" && i.title !== title)) {
  await api(`/issues/${old.number}`, { method: "PATCH", body: JSON.stringify({ state: "closed", state_reason: "not_planned" }) });
  console.log(`Closed an earlier reminder #${old.number}`);
}
if (mine.some((i) => i.title === title)) {
  console.log(`Already sent: ${title}`);
  process.exit(0);
}
const assignee = process.env.REMINDER_ASSIGNEE || repo.split("/")[0];
const issue = await api(`/issues`, { method: "POST", body: JSON.stringify({ title, body, assignees: [assignee] }) });
console.log(`Reminder created: ${issue.html_url}`);
