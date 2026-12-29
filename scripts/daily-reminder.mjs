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
 *   node scripts/daily-reminder.mjs --resend            # send today's again (Actions "Run workflow" with Resend ticked)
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
const day = dayArg ?? dayFor(start);
const when = dateFor(start, day);
const post = file.posts.find((p) => p.day === day);
const special = specials.find((s) => s.date === when && s.x); // one-off posts (specials.json) on their date
// Quora + Reddit drafts: community.json for series days; a special can carry its own ("quora"/"reddit") for days outside the series
const extra = community.days.find((d) => d.day === day) || (special?.quora || special?.reddit ? special : null);
if (!post && !extra && !special) {
  console.log(day < 1 ? `Day ${day}: the series starts on ${start}. No reminder yet.` : `Day ${day}: nothing in posts.json or community.json. Add the next month to keep going.`);
  process.exit(0);
}

const TITLE = "📣 Today";
const what = [(post?.x || special) && "X", extra?.quora && "Quora", extra?.reddit && "Reddit"].filter(Boolean);
const title = `${TITLE} (${when}): ${post ? `day ${day}` : special.name}: post on ${what.length > 1 ? `${what.slice(0, -1).join(", ")} and ${what.at(-1)}` : what[0]}`;
// Text to copy goes in as plain paragraphs, not a code box: copied from the email, a code box comes out in an odd
// monospace format. Markdown characters are escaped so "1." and "- " lines stay text instead of becoming lists.
const quote = (t) =>
  t
    .replace(/[\\`*_<>\[\]#|~]/g, (c) => "\\" + c)
    .replace(/^(\s*)(\d+)\./gm, "$1$2\\.")
    .replace(/^(\s*)([-+])(?=\s)/gm, "$1\\$2")
    .replace(/^/, "✂️ ━━━━━ *copy from here* ━━━━━\n\n")
    .concat("\n\n✂️ ━━━━━ *copy up to here* ━━━━━");
const parts = [];

const xPost = post?.x ? { x: post.x, media: mediaFor(post, file.series) } : special ? { x: special.x, media: { images: special.images.map((f) => `${MEDIA}/${f}`) } } : null;
if (xPost) {
  if (xLength(xPost.x) > 280) throw new Error(`Day ${day} X text is ${xLength(xPost.x)} characters; X allows 280`);
  const media = xPost.media;
  const n = Math.min(media.images?.length || 0, 4);
  const attach = media.video
    ? `**Then attach the video:** [⬇️ Download the video](${media.video}) (save it, then add it in X with the 🖼️ button)${media.cover ? `\n\n<img src="${media.cover}" width="150">` : ""}`
    : `**Then attach ${n} image${n > 1 ? "s" : ""}** (save each, then add them in X with the 🖼️ button):

${media.images.slice(0, 4).map((u, i) => `[⬇️ Image ${i + 1}](${u})`).join(" · ")}

${media.images.slice(0, 4).map((u) => `<img src="${u}" width="150">`).join(" ")}`;
  parts.push(`## 1. X (Twitter)

### 👉 [Post on X: opens with the text filled in](https://x.com/intent/post?text=${encodeURIComponent(xPost.x)})

(On your phone it opens the X app.) Or copy it (${xLength(xPost.x)}/280):

${quote(xPost.x)}

${attach}

Post it, or tap 🕒 in X to schedule it for the evening (Instagram and Facebook go out by themselves).`);
}

if (extra?.quora) {
  const q = extra.quora;
  parts.push(`## 2. Quora

### 👉 [Open the Quora question](${q.url})

**${q.question}**

Tap **Answer**, paste this and change anything you'd say differently:

${quote(q.answer)}
${q.link ? "\nThis one has a link to EndureQR with the \"I make EndureQR\" line. Keep that line: Quora removes answers that hide who wrote them." : "\nNo link in this one on purpose: helpful answers without links build the profile, so the answers with links get trusted."}`);
}

if (extra?.reddit) {
  const r = extra.reddit;
  const linkText = (t) => t.replace(/[\[\]]/g, "");
  const what = r.type === "post"
    ? `### 👉 [Make a new post in ${r.subreddit}](${r.submit || `https://www.reddit.com/${r.subreddit}/submit`})

First read the subreddit's rules (sidebar) and check posts like this are allowed.

**Title:**

${quote(r.title)}

**Text:**`
    : r.thread
      ? `### 👉 [Open the thread: ${linkText(r.thread.title)}](${r.thread.url})

In ${r.subreddit}${r.thread.posted ? `, posted ${r.thread.posted}` : ""}. Read the post, then reply to it in the comment box under it with this (change anything that doesn't fit what they asked):`
      : `### 👉 [Find a thread in ${r.subreddit}](${r.find})

**Look for:** ${r.look_for}

**Reply with** (adapt it to what they asked):`;
  parts.push(`## 3. Reddit

${what}

${quote(r.body)}
${r.thread && r.find ? `\nIf the thread is locked or deleted, [find another one here](${r.find}).\n` : ""}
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
// GitHub's "you were assigned" email leaves the issue text out; a comment's email has all of it (links, images).
// So the whole reminder is also posted as a comment, and the email is the reminder.
let issue = mine.find((i) => i.title === title);
// --resend: post today's reminder again (a new comment, so a new email). Must run in Actions: GitHub never emails
// you about your own comments, so a comment posted with the owner's token sends no email.
if (issue?.comments > 0 && !argv.includes("--resend")) {
  console.log(`Already sent: ${title}`);
  process.exit(0);
}
if (!issue) {
  const assignee = process.env.REMINDER_ASSIGNEE || repo.split("/")[0];
  issue = await api(`/issues`, { method: "POST", body: JSON.stringify({ title, body, assignees: [assignee] }) });
}
await api(`/issues/${issue.number}/comments`, { method: "POST", body: JSON.stringify({ body }) });
console.log(`Reminder sent: ${issue.html_url}`);
