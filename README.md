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
| 4. Final preview with in-place editing, polish, deploy | next |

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
- **AI safety:** invented numbers, titles, awards and results get flagged by code (not just by the model); the system prompt contains every rule (STAR, strong action verb, tense, numbers first, no repetition, never invent, flag extrapolation, strict JSON).
- **Approval:** nothing unapproved reaches the resume; Approve / Edit / Reject do exactly that; follow-up answers become facts for the redraft.
- **Privacy:** only id, role title, current/past, description and follow-up answers are sent; no contact info, organization, dates or location; the server logs no resume content.
- **Limits:** per-minute 429 → one retry → "AI is busy"; daily quota → "back tomorrow"; garbled JSON → one retry → friendly error; per-visitor rate limit; origin check; input caps; per-browser daily cap; chapter passcode.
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

This section is filled in at build step 4, with a click-by-click walkthrough. In short: import the GitHub repo into Vercel, add `GEMINI_API_KEY`, and deploy. Check usage in Google AI Studio → your project → Usage / Rate limits.
