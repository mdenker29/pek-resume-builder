# PEK Resume Builder

A free website that walks a Phi Epsilon Kappa member from zero to a finished, one-page resume PDF.
Pick one of three templates, fill in your info, then download a blank template, or build it out: add your experience, write bullets yourself or have AI draft them (you approve, edit or reject every one), add skills, and download the full resume.

- **Stack:** React + Vite frontend. One Vercel serverless function, `api/draft.js`, holds the Gemini key and calls Gemini (Flash-Lite, free tier).
- **Cost:** $0. Vercel Hobby plan + Gemini API free tier with **no billing linked**.
- **Privacy:** no accounts, no database. Work is saved in the visitor's browser (localStorage) only.
- **Full design:** see [`SPEC.md`](SPEC.md).

## Status

| Build step | State |
|---|---|
| 1. Template picker, info form, 3 templates, blank-template PDF | ✅ done |
| 2. Entries, manual bullets, full PDF, one-page warning | ✅ done |
| 3. `/api/draft`, AI review/approval, flags, follow-ups, limits | ✅ done |
| 4. Final preview with in-place editing, accessibility, deploy | ✅ done, live on Vercel with real Gemini |

## What members can do

- **Resume score (0–100)** in the sidebar, with the single most useful next fix. It's plain rules, no AI: completeness, plus bullet quality (weak openers, "I/my", long bullets, missing numbers, entries with only one bullet). "How to improve" in the live preview lists the top fixes, each linking to the right step.
- **Top bar on every step:** save status, **Undo / Redo** (also Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z; inside a text field those keys keep the field's own undo), Compare templates, Preview, and **Download PDF**.
- **New resume** (top bar): start a fresh resume, kept as its own version so the current one is never lost (optionally keeping your contact info, education and template), or reset the open resume, with Undo right after.
- **More menu:** save a **backup file** (`First_Last_Resume_backup.json`) to keep a copy or move to another computer, load one back in, or **Start over**. Loading or starting over asks first and can be undone.
- **Experience:** Expand all / Collapse all, **Duplicate** an entry, delete with an **Undo** button in the notification, and bullet boxes that grow as you type.
- **Review:** **Approve all unflagged** in one click. Flagged suggestions still need you to read the note.
- **Match a job** (sidebar → Tools): paste a job posting and see a 0–100 match, the posting's key terms sorted into *on your resume*, *in your notes but not on the page*, and *missing*, plus your positions ranked by how well they fit. One click adds a missing tool or certification to Skills (only if you have it). **Tailor bullets for this job** redrafts a position using the posting's wording where your notes support it; the suggestions arrive in Review marked "Tailored for …", where **Swap** puts a new bullet in place of an old one. Matching is plain rules in the browser: the posting is never uploaded, and the AI only gets the keywords.
- **Tailored versions** (sidebar → Version, or Tools → Versions): keep separate copies of your resume for different kinds of jobs ("PT clinics", "Research labs"). Each version has its own positions, bullets, skills, template and target job; editing one never changes another. Create (from any version), open, rename, duplicate, delete, and copy positions from one version into another. "Make a version for this job" on Match a job names it after the posting. Up to 12 versions, all in this browser.
- **Import a resume** (home page, template picker, or More menu): drop in a PDF or Word (.docx) file, or paste the text. It's read in the browser, never uploaded or sent to the AI. Members pick which positions to bring in, then replace their resume (one Undo brings the old one back) or add the positions to it. Handles one- and two-column layouts, bullets with or without bullet characters, "Role | Org" or "Org, Role" heads, dates like "May 2025 – Present", "Jun – Aug 2026", "05/2025" or "2022 – 2026", and locations anywhere on the line. Scanned image PDFs have no text to read, so those members paste the text instead.
- **Replace a position:** the Replace button on an experience card clears it for a different position in the same spot (with Undo).
- **Final page:** click any text to edit it in place (see Tests).
- A sticky **Back / Continue** bar at the bottom of each step.

## Run it locally

Needs Node 20+.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173.

`npm run dev` also serves `/api/draft`. With no `GEMINI_API_KEY` in `.env.local`, it uses a **built-in mock model**, so you can try the whole AI review flow without a key. To use real Gemini locally, put `GEMINI_API_KEY=...` in `.env.local` (git-ignored) and restart.

## Tests

```bash
npm test
```
Unit tests (Vitest), including:
- **AI safety:** invented numbers, titles, awards and results get flagged by code (not just by the model), and so do padding words the member never used ("custom", "successfully", "comprehensive"…); the system prompt contains every rule (STAR, strong action verb, tense, numbers first, no repetition, never invent, flag extrapolation, strict JSON).
- **Approval:** nothing unapproved reaches the resume; Approve / Edit / Reject do exactly that; follow-up answers become facts for the redraft.
- **Privacy:** only id, role title, current/past, description and follow-up answers are sent (plus job-posting keywords when tailoring); no contact info, organization, dates or location; the server logs no resume content.
- **Limits:** per-minute 429 → one retry → "AI is busy"; daily quota → "back tomorrow"; garbled JSON → one retry → friendly error; per-visitor rate limit; origin check; input caps; per-browser daily cap; chapter passcode.
- **In-place editing:** on the final preview you click any text and edit it there. Editing an approved AI bullet marks it as yours. Enter starts a new bullet, an emptied bullet is deleted, bad phone, email or GPA values are rejected with a message, and the print copy has no editable fields.
- **Dashboard:** undo/redo (a typing burst is one step, each click is its own step), backup file round-trip and rejection of other files, the resume score and its tips, Approve all unflagged, Duplicate, and delete with Undo.
- **Match and versions:** key terms found in a posting (and filler skipped), the on-page / notes-only / missing split, relevance ranking, honest tips, keyword limits on the API, code-flagging of a posting keyword the member never mentioned, Swap, and versions staying separate through switching and reload (undo never jumps between versions).
- **Import:** fictional resumes in seven layouts (classic, "Role | Org", dates on the left, numeric dates, indent-only bullets, two columns, a Word file with list bullets) plus pasted text go through the same reader the Import screen uses, with exact checks on name, contact, school, degree, major, minor, GPA, dates, positions and bullet counts. The fixtures are in `tests/fixtures/import` and are rebuilt with `node scripts/make-import-fixtures.mjs` and `python3 scripts/make-import-fixtures-docx.py`. Everyone in them is made up.
- Plus dates, form validation, saving and reload, all three templates, entries and bullets, the one-page warning, toggles, and the secret scanner.

```bash
npm run test:pdf
```
Prints every template to PDF in real Chromium and checks: exactly one US Letter page, real extractable text (readable by applicant tracking systems), embedded fonts, and no screen-only placeholder text leaking into the blank PDF.
It needs Playwright on your machine: `npm i -D playwright && npx playwright install chromium`.

```bash
npm run check-bundle
```
Builds the site and scans the output for anything key-shaped. This proves the API key can never reach the browser.

Accessibility was checked with axe-core on every screen and on the preview dialog, at laptop and phone sizes: 0 violations (WCAG 2.1 AA and best practices).

## Secrets (the Gemini API key)

- The key lives **only** in Vercel → Project → Settings → Environment Variables as `GEMINI_API_KEY`, and optionally in a local `.env.local` for testing.
- `.env.local` and every other `.env*` file is git-ignored. `.env.example` shows the variable names with no values.
- A **pre-commit hook** (`scripts/check-secrets.js`, installed automatically by `npm install`) blocks any commit containing a Google API key or similar token. Run it by hand with `npm run check-secrets`.
- Never name the variable `VITE_…`: Vite would ship it to the browser. A unit test checks this.

## How AI drafting works

- **One request per "Draft my bullets" click**, covering every entry that has a description. "Redo this entry" and answering a follow-up question redraft one entry. Typing, reordering, switching templates and exporting never call the AI. Expect 3–6 calls per finished resume.
- `api/draft.js` validates the input, calls Gemini with structured JSON output, validates the JSON (retrying once), then runs `api/_lib/checkBullet.js` over every bullet. That code flags any number or claim (led, founded, award, increased…) that isn't in what the member wrote, and notes style problems (weak opener, repeated verb, first person, too long).
- Drafts are stored separately from the resume (`resume.drafts`). Templates only print `entry.bullets`, which only Approve or Edit can add to.
- **Limits** (all free-tier safe): 5 calls/min and 25/day per visitor, a best-effort site-wide cap (`SITE_DAILY_CAP`, default 400), 20/day per browser, 1,200 characters per description, 15 entries per request, and requests only from your own site. Gemini's own 429 is the hard stop. With no billing linked, it can never charge.

| Variable | Where | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Vercel env vars (and `.env.local` for local testing) | The Gemini key. Never in the repo, never sent to the browser. |
| `GEMINI_MODEL` | optional | Defaults to `gemini-3.5-flash-lite`. |
| `ALLOWED_ORIGINS` | optional | Extra sites allowed to call `/api/draft`. Your Vercel URLs are allowed automatically. |
| `CHAPTER_PASSCODE` | optional | If set, AI drafting asks for this passcode. |
| `SITE_DAILY_CAP` | optional | Best-effort site-wide daily cap (default 400). |

## How the templates work

The three templates share one React component (`src/templates/Resume.jsx`). Each one's look comes from:
- `src/templates/configs.js`: section names, contact-line order and separators, date style, which skills lines appear
- `src/templates/a.css`, `b.css`, `c.css`: fonts, sizes, colors, rules and spacing, measured from the original PDFs in points

To tweak a template, edit its CSS file, then run `npm run test:pdf` and open `test-output/sample-*.pdf`.
The original template PDFs are kept out of git on purpose (they contain real people's contact info). Locally they go in `reference/`, and `npm run test:pdf -- --compare` renders the rebuilt versions next to them.

## Deploying (Vercel) and checking AI usage

**Live site:** https://pek-resume-builder-six.vercel.app (unlisted; share the link with the chapter). Every push to `main` redeploys it.

Free on Vercel's Hobby plan. About 5 minutes. You paste the key yourself; it never goes in the repo.

1. Go to **vercel.com** → **Sign up / Log in** → **Continue with GitHub**, using the `mdenker29` account.
2. Click **Add New… → Project**. Find **pek-resume-builder** and click **Import**. If it isn't listed, click **Adjust GitHub App Permissions** and give Vercel access to that repo.
3. On the configure screen, leave everything as detected: Framework **Vite**, build command `npm run build`, output `dist`. The `api/` folder becomes the `/api/draft` function automatically.
4. Open **Environment Variables** and add:
   - `GEMINI_API_KEY` = your key from AI Studio. Leave all three environments checked.
   - Optional: `CHAPTER_PASSCODE` = a word to share with the chapter. AI drafting then asks for it once per browser.
5. Click **Deploy**. When it finishes, click the preview image to open the site. The URL looks like `pek-resume-builder-xxxx.vercel.app`. That's the unlisted link to share.
6. **Test it:** fill in a short resume, add one entry with a description, then click **Draft my bullets**. Real Gemini bullets should appear on the review screen within a few seconds.

**Changing settings later:** go to Vercel → the project → **Settings → Environments → Production → Environment Variables** (newer Vercel menus; older ones have **Settings → Environment Variables**), edit the value, then **Deployments → ⋯ → Redeploy**. Variables only apply to new deployments.
**Updates:** every push to `main` on GitHub redeploys automatically.

**Is it working?** In Vercel, open the project → **Logs**. Each AI call logs one line, such as `[draft] status=200 code= entries=3 ms=1800 mode=gemini`. No resume text is ever logged. If you see `code=not_configured`, the key is missing; add it and redeploy.

**Checking AI usage:** go to **aistudio.google.com** → **Dashboard → Usage** (or **Rate limits**) for the project that owns the key. It shows requests per minute and per day against the free limits.
- Keep **billing off** on that Google Cloud project. With no billing linked, Google can only return "quota exceeded"; it can never charge. The site turns that into "AI drafting is back tomorrow".
- If the daily limit shown there isn't about 500, set `SITE_DAILY_CAP` to roughly 80% of it.

**Search engines:** `robots.txt` and a `noindex` tag keep the site out of search results. Only people with the link can find it.
