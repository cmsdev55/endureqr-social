#!/usr/bin/env node
/**
 * Every morning, opens a GitHub issue assigned to the repo owner with TODAY's Quora task from quora.json: the
 * question link and a ready answer to paste. GitHub emails it (cmsdev55@gmail.com) and pushes it to the GitHub app.
 * Yesterday's reminder is closed automatically. Free: no email service, no secrets.
 * Run daily by .github/workflows/quora-reminder.yml.
 *
 *   node scripts/quora-reminder.mjs --dry-run           # what today's reminder would say
 *   node scripts/quora-reminder.mjs --day 5 --dry-run   # the reminder for day 5
 *
 * Environment: GITHUB_TOKEN + GITHUB_REPOSITORY (given by Actions), REMINDER_ASSIGNEE (optional, default: repo owner).
 */
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { dateFor, dayFor } from "./captions.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const DRY = argv.includes("--dry-run");
const dayArg = argv.includes("--day") ? Number(argv[argv.indexOf("--day") + 1]) : null;

const plan = JSON.parse(await readFile(join(ROOT, "quora.json"), "utf8"));
const day = dayArg || dayFor(plan.start);
const task = plan.days.find((d) => d.day === day);
if (!task) {
  console.log(`Day ${day}: no Quora task in quora.json (plan runs ${plan.start} for ${plan.days.length} days).`);
  process.exit(0);
}
const when = dateFor(plan.start, day);
const title = `Quora Today (${when}): Day ${day}/${plan.days.length}`;
const weekly = plan.weekly[String(day)];

const body = `**1. Sawal kholein:** [${task.question}](${task.url})

**2.** "Answer" dabayein, neeche wala jawab paste karein, aur 2-3 lafz apne andaaz mein badal dein. **3.** Post.

${task.link
    ? "> Is jawab mein EndureQR ka link hai, disclosure ke saath. Link aur disclosure dono rehne dein."
    : "> Is jawab mein koi link nahi hai, jaan boojh kar. Is se profile bharosemand dikhti hai."}

---

${task.answer}

---

${plan.daily}
${weekly ? `\n**${weekly}**\n` : ""}
Sawal delete ho chuka ho, ya us par pehle se bohat achhe jawab hon, to skip kar dein. Post karne ke baad ye issue close kar dein; kal ka reminder ise khud bhi band kar dega.

Profile: ${plan.profile}`;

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
const mine = recent.filter((i) => !i.pull_request && i.title.startsWith("Quora Today"));
for (const old of mine.filter((i) => i.state === "open" && i.title !== title)) {
  await api(`/issues/${old.number}`, { method: "PATCH", body: JSON.stringify({ state: "closed", state_reason: "not_planned" }) });
  console.log(`Closed an earlier reminder #${old.number}`);
}
// GitHub's "you were assigned" email does not include the issue text. A comment's email does, in full,
// so the whole task (thread link + answer) is also posted as a comment: the email then has everything.
const emailText = `**Aaj ka sawal (thread):** ${task.question}
${task.url}

**Ye jawab copy karke wahan paste karein:**

---

${task.answer}

---

${task.link ? "Is jawab mein EndureQR ka link aur disclosure hai; dono rehne dein." : "Is jawab mein koi link nahi hai (jaan boojh kar)."}

${plan.daily}${weekly ? `\n\n**${weekly}**` : ""}`;

let issue = mine.find((i) => i.title === title);
if (issue && issue.comments > 0) {
  console.log(`Already sent: ${title}`);
  process.exit(0);
}
if (!issue) {
  const assignee = process.env.REMINDER_ASSIGNEE || repo.split("/")[0];
  issue = await api(`/issues`, { method: "POST", body: JSON.stringify({ title, body, assignees: [assignee] }) });
  console.log(`Reminder created: ${issue.html_url}`);
}
await api(`/issues/${issue.number}/comments`, { method: "POST", body: JSON.stringify({ body: emailText }) });
console.log(`Full task posted as a comment (emailed): ${issue.html_url}`);
