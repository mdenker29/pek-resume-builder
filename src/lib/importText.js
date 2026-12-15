// Reads a resume file in the browser (nothing is uploaded) and returns lines for parseResume.js:
// { text, cols: [left, right?], x, bullet }. PDF uses pdf.js text positions; Word uses mammoth's HTML.
const BULLET_START = /^\s*[•●▪◦‣∙·○■□➢►*–-]\s+/;

/** Groups positioned text pieces into lines; a wide horizontal gap starts a new column (right-aligned dates). */
export function piecesToLines(pieces) {
  const out = [];
  const pages = [...new Set(pieces.map((p) => p.page))].sort((a, b) => a - b);
  for (const page of pages) {
    const onPage = pieces.filter((p) => p.page === page);
    const gx = findGutter(onPage);
    if (gx == null) { out.push(...rowsToLines(onPage)); continue; }
    // Two-column layout: full-width pieces (a name banner) first, then the column that starts higher, then the other
    const crosses = (p) => p.str.trim() && p.x < gx && p.x + p.w > gx;
    const full = onPage.filter(crosses);
    const left = onPage.filter((p) => !crosses(p) && p.x + p.w / 2 < gx);
    const right = onPage.filter((p) => !crosses(p) && p.x + p.w / 2 >= gx);
    // The column with the contact details (or the biggest text, the name) is read first, so the name comes out on top
    const hasEmail = (arr) => arr.some((p) => /@\w/.test(p.str));
    const biggest = (arr) => Math.max(0, ...arr.filter((p) => p.str.trim()).map((p) => p.h));
    const rightFirst = hasEmail(right) !== hasEmail(left) ? hasEmail(right) : biggest(right) > biggest(left) + 0.5;
    const cols = rightFirst ? [right, left] : [left, right];
    out.push(...rowsToLines(full), ...rowsToLines(cols[0]), ...rowsToLines(cols[1]));
  }
  return out;
}

/**
 * Finds the x of the gap between two columns of a sidebar-style resume, or null for a normal one-column page.
 * A gutter is a vertical strip, at least 8pt wide, that almost no text crosses, with real text on both sides
 * (many rows on each side, not just a right-aligned date column).
 */
function findGutter(pieces) {
  const text = pieces.filter((p) => p.str.trim() && p.w > 0);
  if (text.length < 12) return null;
  const minX = Math.min(...text.map((p) => p.x));
  const maxX = Math.max(...text.map((p) => p.x + p.w));
  const width = maxX - minX;
  const free = [];
  for (let x = minX + width * 0.2; x <= minX + width * 0.8; x += 2) {
    free.push({ x, n: text.filter((p) => p.x < x && p.x + p.w > x).length });
  }
  // Longest run of x positions crossed by at most 2 pieces (a centered name or a long title may cross)
  let best = null, run = [];
  for (const f of [...free, { x: Infinity, n: Infinity }]) {
    if (f.n <= 2) { run.push(f); continue; }
    if (run.length && (!best || run.length > best.length)) best = run;
    run = [];
  }
  if (!best || (best.length - 1) * 2 < 8) return null;
  const gx = best[Math.floor(best.length / 2)].x;
  const rowsOn = (side) => new Set(text.filter(side).map((p) => Math.round(p.y / 3))).size;
  const leftRows = rowsOn((p) => p.x + p.w <= gx);
  const rightRows = rowsOn((p) => p.x >= gx);
  // Each side needs several rows of words, and the right side must hold more than dates and places
  const rightWords = text.filter((p) => p.x >= gx).map((p) => p.str).join(' ');
  const datey = (rightWords.match(/\b(19|20)\d{2}\b|present/gi) ?? []).length;
  if (leftRows < 5 || rightRows < 5 || datey > rightRows * 0.6) return null;
  // A right-aligned column (rows ending flush at the margin) is dates and places, not a second column of content
  const ends = new Map();
  for (const p of text.filter((q) => q.x >= gx)) { const k = Math.round(p.y / 3); ends.set(k, Math.max(ends.get(k) ?? 0, p.x + p.w)); }
  const flush = [...ends.values()].filter((e) => e >= maxX - 4).length;
  if (flush > ends.size * 0.6) return null;
  return gx;
}

function rowsToLines(pieces) {
  const rows = [];
  for (const p of pieces.filter((x) => x.str.trim() || x.str === ' ')) {
    const row = rows.find((r) => r.page === p.page && Math.abs(r.y - p.y) < Math.max(2, p.h * 0.45));
    if (row) row.items.push(p); else rows.push({ page: p.page, y: p.y, items: [p] });
  }
  rows.sort((a, b) => a.page - b.page || b.y - a.y);
  return rows.map((r) => {
    const items = r.items.sort((a, b) => a.x - b.x);
    const cols = [''];
    let lastEnd = null;
    for (const it of items) {
      if (!it.str.trim()) {
        // Word exports a tab stop (right-aligned dates, locations) as one wide blank piece: that's a column break
        if (it.w > Math.max(18, it.h * 2.2) && cols[cols.length - 1]) cols.push('');
        else if (lastEnd != null && cols[cols.length - 1] && !cols[cols.length - 1].endsWith(' ')) cols[cols.length - 1] += ' ';
        lastEnd = it.x + it.w;
        continue;
      }
      const gap = lastEnd == null ? 0 : it.x - lastEnd;
      if (lastEnd != null && gap > Math.max(18, it.h * 2.2)) cols.push('');
      const i = cols.length - 1;
      const needsSpace = cols[i] && lastEnd != null && gap > it.h * 0.15 && !cols[i].endsWith(' ') && !it.str.startsWith(' ');
      // Letter-spaced words ("E D U C A T I O N") arrive as one piece per word: close up the letters
      const str = /^(\S ){1,}\S$/.test(it.str.trim()) ? it.str.trim().replace(/ /g, '') : it.str;
      cols[i] += (needsSpace ? ' ' : '') + str;
      lastEnd = it.x + it.w;
    }
    const trimmed = cols.map((c) => c.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const first = items.find((it) => it.str.trim());
    let x = first?.x ?? 0;
    const text = trimmed.join('\t');
    const bullet = BULLET_START.test(text) || /^[•●▪◦‣∙○■]$/.test(first?.str.trim() ?? '');
    // Indentation of the text after a bullet glyph, so wrapped bullet lines line up with it
    if (bullet && items.length > 1 && /^[•●▪◦‣∙○■–-]$/.test(first.str.trim())) x = items[items.indexOf(first) + 1]?.x ?? x;
    return { text, cols: trimmed.length ? trimmed : [''], x, bullet };
  }).filter((l) => l.text);
}

export async function linesFromPdf(arrayBuffer) {
  const pdfjs = await import('pdfjs-dist/build/pdf.mjs');
  if (typeof window !== 'undefined' && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(arrayBuffer), isEvalSupported: false }).promise;
  const pieces = [];
  for (let n = 1; n <= Math.min(doc.numPages, 3); n++) {
    const page = await doc.getPage(n);
    const tc = await page.getTextContent();
    for (const it of tc.items) {
      if (typeof it.str !== 'string') continue;
      const h = Math.abs(it.transform[3]) || it.height || 10;
      pieces.push({ page: n, str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h });
    }
  }
  return piecesToLines(pieces);
}

/** Word: paragraphs become lines, list items become bullets, tabs split columns. */
export function linesFromHtml(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out = [];
  const visit = (el) => {
    for (const node of el.children) {
      const tag = node.tagName.toLowerCase();
      if (tag === 'ul' || tag === 'ol' || tag === 'table' || tag === 'tbody' || tag === 'thead' || tag === 'div') { visit(node); continue; }
      if (tag === 'tr') {
        const cols = [...node.children].map((td) => td.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
        if (cols.length) out.push({ text: cols.join('\t'), cols, x: 0, bullet: false });
        continue;
      }
      const raw = node.textContent ?? '';
      const cols = raw.split('\t').map((c) => c.replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (!cols.length) continue;
      const text = cols.join('\t');
      out.push({ text, cols, x: tag === 'li' ? 20 : 0, bullet: tag === 'li' || BULLET_START.test(text) });
    }
  };
  visit(doc.body);
  return out;
}

export async function linesFromDocx(arrayBuffer) {
  const mammoth = (await import('mammoth/mammoth.browser.js')).default ?? (await import('mammoth/mammoth.browser.js'));
  const { value } = await mammoth.convertToHtml({ arrayBuffer }, { ignoreEmptyParagraphs: true });
  // mammoth drops tab characters in HTML; get them from the raw text and match paragraphs in order
  const raw = await mammoth.extractRawText({ arrayBuffer });
  const rawParas = raw.value.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  const lines = linesFromHtml(value);
  let k = 0;
  for (const l of lines) {
    const flat = l.text.replace(/\s+/g, '');
    for (let j = k; j < Math.min(rawParas.length, k + 6); j++) {
      if (rawParas[j].replace(/\s+/g, '') === flat && rawParas[j].includes('\t')) {
        l.cols = rawParas[j].split('\t').map((c) => c.replace(/\s+/g, ' ').trim()).filter(Boolean);
        l.text = l.cols.join('\t');
        k = j + 1;
        break;
      }
    }
  }
  return lines;
}

/** Pasted plain text: tabs or runs of 3+ spaces split columns; bullet glyphs mark bullets. */
export function linesFromText(text) {
  return text.split(/\r?\n/).map((raw) => {
    const cols = raw.split(/\t| {3,}/).map((c) => c.trim()).filter(Boolean);
    const lead = raw.match(/^\s*/)[0].length;
    return { text: cols.join('\t'), cols, x: lead * 4, bullet: BULLET_START.test(raw) };
  }).filter((l) => l.cols.length);
}

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export async function linesFromFile(file) {
  if (file.size > MAX_FILE_BYTES) throw new Error('That file is over 5 MB. Export a smaller PDF, or paste the text instead.');
  const name = file.name.toLowerCase();
  const buf = await file.arrayBuffer();
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return linesFromPdf(buf);
  if (name.endsWith('.docx')) return linesFromDocx(buf);
  if (name.endsWith('.txt')) return linesFromText(new TextDecoder().decode(buf));
  if (name.endsWith('.doc')) throw new Error('Old .doc files can’t be read. In Word, use File → Save As → .docx or PDF, then try again.');
  throw new Error('Use a PDF or a Word (.docx) file, or paste the text instead.');
}
