// Deterministic checks run on every AI bullet (SPEC.md §6.4). The model is asked to flag its own
// additions, but we never rely on that alone: this code flags any number or claim that isn't in
// what the member wrote, plus style-rule breaks (weak opener, repeated verb, first person, length).

const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, hundred: 100, thousand: 1000, dozen: 12, dozens: 12, hundreds: 100, thousands: 1000,
  half: 0.5, double: 2, doubled: 2, triple: 3, tripled: 3,
};
const NUMBER_RE = /(\$?\d[\d,]*(?:\.\d+)?\s*(?:k\b|m\b|%|\+)?)|\b([a-z]+)\b/gi;

/** All numbers mentioned in a text, as { raw, value }. "1,200" -> 1200, "$4k" -> 4000, "twelve" -> 12. */
export function extractNumbers(text) {
  const out = [];
  for (const m of (text ?? '').matchAll(NUMBER_RE)) {
    if (m[1]) {
      const raw = m[1].trim();
      let value = Number(raw.replace(/[$,%+\s]|k$|m$/gi, ''));
      if (/k$/i.test(raw)) value *= 1000;
      if (/m$/i.test(raw)) value *= 1_000_000;
      if (!Number.isNaN(value)) out.push({ raw, value });
    } else if (m[2] && NUMBER_WORDS[m[2].toLowerCase()] !== undefined) {
      out.push({ raw: m[2], value: NUMBER_WORDS[m[2].toLowerCase()] });
    }
  }
  return out;
}

// Words that claim a role, award, or result. Flagged unless the member's text contains one of the roots.
const CLAIMS = [
  { re: /\b(led|leads?|leading(?!\s+(up|to)\b)|leader(ship)?)\b/i, roots: ['lead', 'led', 'leader', 'ran ', 'run ', 'head', 'charge', 'captain', 'president', 'chair'] },
  { re: /\b(spearhead(ed|s|ing)?)\b/i, roots: ['spearhead', 'lead', 'led', 'started', 'founded', 'launched', 'created', 'initiated'] },
  { re: /\b(manag(e|ed|es|ing|er))\b/i, roots: ['manag', 'ran ', 'run ', 'oversaw', 'oversee', 'supervis', 'in charge'] },
  { re: /\b(supervis(e|ed|es|ing|or))\b/i, roots: ['supervis', 'manag', 'oversaw', 'oversee'] },
  { re: /\b(direct(ed|s|ing|or))\b/i, roots: ['direct'] },
  { re: /\b(found(ed|er|ing))\b/i, roots: ['found', 'started', 'created my own', 'my own', 'launched'] },
  { re: /\b(president|vice president|captain|chair(man|woman|person)?|head of|director|officer|treasurer|secretary)\b/i, roots: ['president', 'captain', 'chair', 'head', 'director', 'officer', 'treasurer', 'secretary'] },
  { re: /\b(award(ed|s)?|won|winner|winning|honou?r(ed|s)?|recogni[sz]ed|selected as|named)\b/i, roots: ['award', 'won', 'win', 'honor', 'honour', 'recogni', 'selected', 'named', 'chosen'] },
  { re: /\b(increas(e|ed|es|ing)|boost(ed)?|grew|grow(n|th)?|expand(ed)?|doubl(e|ed)|tripl(e|ed))\b/i, roots: ['increas', 'boost', 'grew', 'grow', 'expand', 'doubl', 'tripl', 'more ', 'bigger', 'up from'] },
  { re: /\b(reduc(e|ed|es|ing)|cut|decreas(e|ed)|sav(e|ed|ing)s?|lower(ed)?)\b/i, roots: ['reduc', 'cut', 'decreas', 'save', 'saving', 'lower', 'less', 'fewer'] },
  { re: /\b(record|top|first|best|ranked|highest|largest)\b/i, roots: ['record', 'top', 'first', 'best', 'rank', 'highest', 'largest'] },
  { re: /\b(improv(e|ed|es|ing|ement))\b/i, roots: ['improv', 'better', 'faster', 'easier', 'streamlin', 'fix'] },
];

// Padding words that make a claim sound bigger than what was said ("custom programs", "successfully launched").
// Flagged when the member didn't use the word (or its stem) themselves.
const EMBELLISH = ['custom', 'customized', 'tailored', 'personalized', 'comprehensive', 'innovative', 'strategic', 'strategically',
  'successfully', 'significantly', 'substantially', 'dramatically', 'effectively', 'efficiently', 'extensive', 'extensively',
  'high-impact', 'high-quality', 'critical', 'key', 'robust', 'dynamic', 'cutting-edge', 'award-winning', 'expert', 'advanced',
  'complex', 'large-scale', 'multiple', 'numerous', 'various', 'diverse', 'data-driven', 'measurable'];
const stem = (w) => w.replace(/-/g, ' ').replace(/(ally|ly|ized|ised|ed|ive)$/, '');

export const WEAK_OPENERS = ['helped', 'help', 'helping', 'worked', 'working', 'assisted', 'assist', 'assisting', 'responsible', 'participated', 'participating', 'was', 'did', 'tasked', 'involved', 'tried'];
export const FIRST_PERSON = /\b(i|i'm|i've|my|me|we|our|us)\b/i;
export const MAX_BULLET_CHARS = 220;

const firstWord = (t) => (t.trim().match(/^[A-Za-z][A-Za-z'-]*/)?.[0] ?? '').toLowerCase();

/**
 * Checks one bullet against the member's own words.
 * source: description + role + follow-up answers (everything the member actually said).
 * Returns { flagged: string[], style: string[] }: flagged = factual additions, style = rule breaks.
 */
export function checkBullet(text, source) {
  const src = ` ${(source ?? '').toLowerCase()} `;
  const srcNumbers = new Set(extractNumbers(source).map((n) => n.value));
  const flagged = [];
  const style = [];

  for (const n of extractNumbers(text)) {
    if (!srcNumbers.has(n.value)) flagged.push(`added '${n.raw}', a number that isn't in what you wrote; remove it or confirm it's true`);
  }
  for (const c of CLAIMS) {
    const m = text.match(c.re);
    if (m && !c.roots.some((r) => src.includes(r))) flagged.push(`added '${m[0]}', which goes beyond what you wrote; ok?`);
  }
  const words = text.toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) ?? [];
  for (const w of new Set(words)) {
    if (EMBELLISH.includes(w) && !src.includes(stem(w))) flagged.push(`added '${w}', a describing word you didn't use; keep it only if it's true`);
  }

  const w = firstWord(text);
  if (!w || WEAK_OPENERS.includes(w)) style.push(`starts with '${w || text.trim().split(/\s/)[0]}'; try a stronger action verb`);
  else if (text.trim()[0] !== text.trim()[0].toUpperCase()) style.push('should start with a capitalized action verb');
  if (FIRST_PERSON.test(text)) style.push('uses first person (I/my/we); resumes leave those out');
  if (text.length > MAX_BULLET_CHARS) style.push(`is ${text.length} characters, which may run past two lines`);
  return { flagged, style };
}

/** Checks all bullets of one entry, adding the "same verb twice" rule. */
export function checkEntryBullets(bullets, source) {
  const seen = new Map();
  return bullets.map((b) => {
    const r = checkBullet(b.text, source);
    const w = firstWord(b.text);
    if (w && seen.has(w)) r.style.push(`repeats the verb '${w}' from another bullet`);
    if (w) seen.set(w, true);
    // Merge the model's own note with code findings, skipping code notes about a word the model already named.
    const modelNote = b.flagged && b.flagNote ? b.flagNote : '';
    const named = (note) => (note.match(/'([^']+)'/)?.[1] ?? '').toLowerCase();
    const extra = r.flagged.filter((n) => !named(n) || !modelNote.toLowerCase().includes(`'${named(n)}'`));
    const unique = [...new Set([...(modelNote ? [modelNote] : []), ...extra])];
    return {
      text: b.text.trim(),
      flagged: unique.length > 0,
      flagNote: unique.join(' · '),
      styleNotes: r.style,
    };
  });
}

/**
 * Tailoring check: a job-posting keyword in a bullet must come from what the member wrote. If a bullet uses a
 * keyword none of whose words appear (as a stem) in their description, it's flagged so they confirm it's true.
 */
export function flagTargetKeywords(bullets, source, keywords) {
  if (!keywords?.length) return bullets;
  const root = (w) => w.toLowerCase().replace(/(ations?|ing|ed|es|s|er|ment)$/, '').slice(0, 6);
  const srcRoots = new Set((source ?? '').toLowerCase().match(/[a-z0-9+#]+/g)?.map(root) ?? []);
  return bullets.map((b) => {
    const text = b.text.toLowerCase();
    const added = keywords.filter((k) => {
      const kw = k.toLowerCase();
      if (!new RegExp(`(^|[^a-z0-9])${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(text)) return false;
      const parts = kw.match(/[a-z0-9+#]+/g) ?? [];
      return !parts.some((p) => p.length > 2 && srcRoots.has(root(p)));
    });
    if (!added.length) return b;
    const notes = added.map((k) => `added '${k}' from the job posting; keep it only if you really did this`);
    const fresh = notes.filter((n) => !b.flagNote.toLowerCase().includes(`'${n.match(/'([^']+)'/)[1].toLowerCase()}'`));
    return { ...b, flagged: true, flagNote: [b.flagNote, ...fresh].filter(Boolean).join(' · ') };
  });
}
