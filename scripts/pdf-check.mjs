#!/usr/bin/env node
// Prints every template to PDF with real Chromium (the same engine as Chrome's "Save as PDF") and checks:
//   - exactly 1 page, US Letter
//   - the text is real, extractable text (what applicant tracking systems read), not an image
//   - fonts are embedded
// Usage: npm run test:pdf            (sample placeholder content, full + blank modes)
//        npm run test:pdf -- --compare  (also renders the git-ignored originals in reference/ side by side)
import { createServer } from 'vite';
import { createRequire } from 'node:module';

// Playwright is loaded with require() so a globally installed copy works too.
// On your own computer: npm i -D playwright && npx playwright install chromium
let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch {
  console.error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
  process.exit(1);
}
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { sampleResume } from '../src/state/defaults.js';

const OUT = 'test-output';
mkdirSync(OUT, { recursive: true });
const compare = process.argv.includes('--compare');

const server = await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, '');
const browser = await chromium.launch();
let failures = 0;

async function renderPdf(resume, tpl, mode, file) {
  const page = await browser.newPage();
  // Seed storage before the app boots (otherwise the app's own save could overwrite it).
  await page.addInitScript((r) => localStorage.setItem('pek-resume', r), JSON.stringify(resume));
  await page.goto(`${base}/dev/render?tpl=${tpl}&mode=${mode}`);
  await page.waitForSelector('#print-root .resume', { state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  writeFileSync(file, pdf);
  await page.close();
  return pdf;
}

async function inspect(pdfBytes) {
  const doc = await getDocument({ data: new Uint8Array(pdfBytes), useSystemFonts: false, verbosity: 0 }).promise;
  const p1 = await doc.getPage(1);
  const [, , w, h] = p1.view;
  const text = (await p1.getTextContent()).items.map((i) => i.str).join('').replace(/\s+/g, '');
  const raw = Buffer.from(pdfBytes).toString('latin1');
  return { pages: doc.numPages, w: Math.round(w), h: Math.round(h), text, embedded: /\/FontFile2|\/FontFile3|\/FontFile\b/.test(raw) };
}

function check(label, info, mustContain) {
  const problems = [];
  if (info.pages !== 1) problems.push(`${info.pages} pages (expected 1)`);
  if (info.w !== 612 || info.h !== 792) problems.push(`page is ${info.w}x${info.h}pt (expected Letter 612x792)`);
  if (!info.embedded) problems.push('fonts not embedded');
  for (const s of mustContain) if (!info.text.toLowerCase().includes(s.replace(/\s+/g, '').toLowerCase())) problems.push(`text "${s}" not extractable`);
  if (problems.length) { failures++; console.error(`✖ ${label}: ${problems.join('; ')}`); }
  else console.log(`✓ ${label}: 1 Letter page, text extractable, fonts embedded`);
}

const sample = sampleResume();
for (const tpl of ['A', 'B', 'C']) {
  for (const mode of ['full', 'blank']) {
    const file = `${OUT}/sample-${tpl}-${mode}.pdf`;
    const info = await inspect(await renderPdf(sample, tpl, mode, file));
    const must = ['Your Name', 'name@school.edu', 'University Name'];
    if (mode === 'full') must.push('Action verb + what you did');
    check(`Template ${tpl} (${mode})`, info, must);
    if (mode === 'blank' && info.text.includes('addyourentrieshere')) { failures++; console.error(`✖ Template ${tpl} (blank): screen-only placeholder leaked into PDF`); }
  }
}

if (compare) {
  if (!existsSync('reference/fixtures.mjs')) {
    console.error('--compare needs reference/fixtures.mjs and the original PDFs in reference/ (git-ignored, local only).');
  } else {
    const fx = await import('../reference/fixtures.mjs');
    for (const tpl of ['A', 'B', 'C']) {
      const file = `reference/ours-${tpl}.pdf`; // keep in reference/: contains real names
      const info = await inspect(await renderPdf(fx[tpl], tpl, 'full', file));
      check(`Template ${tpl} vs original content`, info, [fx[tpl].contact.email]);
    }
    console.log('Rebuilt originals written to reference/ours-*.pdf (compare with reference/*.pdf).');
  }
}

await browser.close();
await server.close();
if (failures) { console.error(`\n${failures} PDF check(s) failed.`); process.exit(1); }
console.log('\nAll PDF checks passed.');
