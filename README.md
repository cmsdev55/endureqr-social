# EndureQR social

Daily Instagram + Facebook posts for [endureqr.com](https://endureqr.com), posted automatically by GitHub Actions
through Meta's free Graph API. Images and reels in `media/` are served by GitHub Pages so Instagram can fetch them.
X, Quora and Reddit are posted by hand from one daily reminder (a GitHub issue, emailed to you).

**Series 2: 1–30 January 2027.** Day 1 is `start` in `posts.json`.

| File | What it is |
|---|---|
| `posts.json` | 30 days of posts: slides or reel, captions, X text, hashtags, the page each one links to |
| `community.json` | 30 days of Quora questions (with answers) and Reddit threads to look for (with replies) |
| `media/` | Rendered images (1080×1350) and reels (1080×1920 MP4 with original music). Series 2 files start with `s2-` |
| `assets/` | Inputs for the renderer: Flow photos and videos, screen recordings of the site, screenshots |
| `scripts/studio.mjs` | Slide designs (6 themes: paper, lime, dark, indigo, sand, photo) |
| `scripts/render-s2.mjs` | Builds `media/` from `posts.json` (`npm install`, then `npm run render`, or `node scripts/render-s2.mjs 4 5` for some days) |
| `scripts/post.mjs` | Posts one day to Instagram + Facebook (`npm run dry-run` to preview) |
| `scripts/daily-reminder.mjs` | Writes the daily X + Quora + Reddit reminder (`npm run remind` to preview) |
| `.github/workflows/social-post.yml` | Runs `post.mjs` every day (3 triggers, because GitHub starts runs late) |
| `.github/workflows/daily-reminder.yml` | Runs `daily-reminder.mjs` every morning |
| `archive/` | Series 1 (November 2026) posts, Quora list and reels list |
| `SETUP.md` | One-time Meta + GitHub setup |
| `STRATEGY.md` | Growth, backlinks and AdSense plan |

**Next month:** write a new `posts.json` (new `series`, e.g. `"s3"`, and `start`) and a new `community.json`,
render, push. Old media files stay, because each series has its own prefix.
