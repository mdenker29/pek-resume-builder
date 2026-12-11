# PEK Resume Builder

A free website that walks a Phi Epsilon Kappa member from zero to a finished, one-page resume PDF.
Pick one of three templates, fill in your info, then download a blank template, or build it out with your experience, bullets and skills and download the full resume. (AI bullet drafting with approval is coming in build step 3.)

- **Stack:** React + Vite frontend. One Vercel serverless function (`/api/draft`, coming in step 3) will hold the Gemini key.
- **Cost:** $0. Vercel Hobby plan + Gemini API free tier with **no billing linked**.
- **Privacy:** no accounts, no database. Work is saved in the visitor's browser (localStorage) only.
- **Full design:** see [`SPEC.md`](SPEC.md).

## Status

| Build step | State |
|---|---|
| 1. Template picker, info form, 3 templates, blank-template PDF | ✅ done |
| 2. Entries, manual bullets, full PDF, one-page warning | ✅ done |
| 3. `/api/draft`, AI review/approval, flags, follow-ups, limits | next |
| 4. Final preview with in-place editing, skills, polish, deploy | planned |

## Run it locally

Needs Node 20+.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173.

## Tests

```bash
npm test
```
Unit tests (Vitest): date formatting, form validation, saving and reload, all three templates, entries and bullets (add, reorder, delete, validation), section grouping, the one-page warning, the interests and minor toggles, and the secret scanner.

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

## How the templates work

The three templates share one React component (`src/templates/Resume.jsx`). Each one's look comes from:
- `src/templates/configs.js`: section names, contact-line order and separators, date style, which skills lines appear
- `src/templates/a.css`, `b.css`, `c.css`: fonts, sizes, colors, rules and spacing, measured from the original PDFs in points

To tweak a template, edit its CSS file, then run `npm run test:pdf` and open `test-output/sample-*.pdf`.
The original template PDFs are kept out of git on purpose (they contain real people's contact info). Locally they go in `reference/`, and `npm run test:pdf -- --compare` renders the rebuilt versions next to them.

## Deploying (Vercel) and checking AI usage

This section is filled in at build step 4, with a click-by-click walkthrough. In short: import the GitHub repo into Vercel, add `GEMINI_API_KEY`, and deploy. Check usage in Google AI Studio → your project → Usage / Rate limits.
