// Turns the text of an existing resume into the builder's data model. Plain rules, no AI, runs in the browser.
// Input: lines from importText.js: { text, cols: [left, right?], x, bullet }.
// Output: { resume (contact, education[0], entries, skills, sectionTitles), warnings: string[] }.
// Tested against our own templates and fictional resumes in many layouts (tests/fixtures/import).
import { emptyResume, emptyEntry } from '../state/defaults.js';
import { newId } from '../state/defaults.js';

// ---------- dates ----------
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const SEASONS = { spring: 1, summer: 6, fall: 9, autumn: 9, winter: 12 };
const MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|fall|autumn|winter)\\.?';
const YEAR = '((?:19|20)\\d{2})';
const DASH = '\\s*(?:–|—|-|to|until)\\s*';
const NOW = '(present|current|now|ongoing)';
const NAMED_POINT = `(?:${MONTH_RE},?\\s+)?${YEAR}`;
const RANGE_RE = new RegExp(`${NAMED_POINT}(?:${DASH}(?:${NOW}|${NAMED_POINT}))?`, 'i');
const SAME_YEAR_RE = new RegExp(`${MONTH_RE}${DASH}${MONTH_RE}\\s+${YEAR}`, 'i');
const NUM_POINT = '(0?[1-9]|1[0-2])\\s*/\\s*((?:19|20)?\\d{2})';
const NUM_RANGE_RE = new RegExp(`(?<![\\d/])${NUM_POINT}(?:${DASH}(?:${NOW}|${NUM_POINT}))?(?![\\d/])`, 'i');

const monthOf = (w) => {
  if (!w) return null;
  const k = w.toLowerCase().replace('.', '');
  return SEASONS[k] ?? MONTHS[k.startsWith('sept') ? 'sept' : k.slice(0, 3)] ?? null;
};
const fullYear = (y) => { const n = Number(y); return n < 100 ? 2000 + n : n; };

/** Finds a date or date range. Returns { start: {month, year}, end: 'present' | {month, year} | null, raw } or null. */
export function parseDates(text) {
  const t = text ?? '';
  const future = /\b(starting|incoming|beginning|begins)\b/i.test(t);
  const sy = t.match(SAME_YEAR_RE); // "Jun – Jul 2026"
  if (sy) return { start: { month: monthOf(sy[1]), year: Number(sy[3]) }, end: { month: monthOf(sy[2]), year: Number(sy[3]) }, raw: sy[0] };
  const n = t.match(NUM_RANGE_RE); // "05/2025 – 08/2025", "9/24 - Present"
  if (n && !/GPA/i.test(t)) {
    const start = { month: Number(n[1]), year: fullYear(n[2]) };
    const end = n[3] ? 'present' : n[5] ? { month: Number(n[4]), year: fullYear(n[5]) } : future ? 'present' : null;
    return { start, end, raw: n[0] };
  }
  const m = t.match(RANGE_RE);
  if (!m) return null;
  const start = { month: monthOf(m[1]), year: Number(m[2]) };
  let end = null;
  if (m[3]) end = 'present';
  else if (m[5]) end = { month: monthOf(m[4]), year: Number(m[5]) };
  else if (future) end = 'present'; // "Starting Jan 2027"
  return { start, end, raw: m[0] };
}
const DATE_WORDS = /\b(expected|anticipated|starting|incoming|beginning|begins|graduation|graduating|grad\.?)\b:?/gi;
/** True when the text is only a date (plus words like "Expected"). */
const isDateOnly = (c) => { const d = parseDates(c); return !!d && clean(c.replace(d.raw, '').replace(DATE_WORDS, '')).length < 3; };

// ---------- places ----------
const STATES = ['Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho',
  'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri',
  'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon',
  'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia',
  'Wisconsin', 'Wyoming', 'District of Columbia', 'D\\.C\\.', 'Ontario', 'Quebec', 'British Columbia'];
const CITY_SRC = `([A-Z][A-Za-z.'’ -]{1,30},\\s*(?:[A-Z]{2}|${STATES.join('|')}))(?:\\s+\\d{5})?`;
const CITY_RE = new RegExp(`(?:^|[^A-Za-z])${CITY_SRC}(?![A-Za-z])`);
const CITY_END_RE = new RegExp(`,\\s*${CITY_SRC}\\s*$`); // "Org, Ann Arbor, MI"
const REMOTE_RE = /^(remote|hybrid|virtual|online)$/i;
const isPlace = (c) => REMOTE_RE.test(clean(c)) || (CITY_RE.test(c) && clean(c).length <= 45 && clean(c.replace(CITY_RE, '')).length < 3);

// ---------- contact ----------
const EMAIL_RE = /[\w.+-]+@[\w-]+(\.[\w-]+)+/;
const PHONE_RE = /(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/;
const LINKEDIN_RE = /(https?:\/\/)?(www\.)?linkedin\.com\/[^\s|•·,]+/i;
const URL_RE = /(https?:\/\/)?(www\.)?[a-z0-9-]+\.(com|io|dev|me|net|org|co|site|page)(\/[^\s|•·,]*)?/i;

// ---------- misc ----------
const BULLET_RE = /^\s*[•●▪◦‣∙·○■□➢►✓\-–*]\s*/;
const GPA_RE = /GPA:?\s*([0-4](?:\.\d{1,3})?)(?:\s*(?:\/|out of)\s*([0-9.]+))?/i;
const clean = (s) => (s ?? '').replace(/\s+/g, ' ').replace(/^[\s|•·,;–—-]+|[\s|•·,;–—-]+$/g, '').trim();
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s&/(-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(And|Of|In|For|The)\b/g, (w) => w.toLowerCase()).replace(/^./, (c) => c.toUpperCase());
/** Undoes letter-spaced headings in pasted text ("E D U C A T I O N"). PDFs are handled in importText.js. */
const unspace = (s) => (/^(\S\s){2,}\S(\s{2,}(\S\s)*\S)*$/.test(s.trim()) ? s.trim().split(/\s{2,}/).map((w) => w.replace(/\s/g, '')).join(' ') : s.trim());

// Words that mark a job title vs. an organization, to put "Role | Org" and "Org, Role" the right way round.
const ROLE_WORDS = /\b(intern|internship|assistant|analyst|member|president|vice|manager|coordinator|volunteer|researcher|lead|director|chair|chairperson|treasurer|secretary|engineer|developer|tutor|instructor|trainer|associate|specialist|technician|tech|aide|counselor|captain|officer|fellow|founder|co-founder|designer|representative|supervisor|consultant|scholar|ambassador|mentor|coach|head|editor|writer|organizer|delegate|liaison|advisor|scribe|shadow|observer|cashier|server|lifeguard|receptionist|clerk|barista|host|staff|worker|crew|operator|executive|owner|player|athlete|extern|externship|nurse|scribe|shadowing|trainee|apprentice|teller|ra)\b/i;
const ORG_WORDS = /\b(university|college|school|inc|llc|ltd|corp|corporation|company|hospital|clinic|health|healthcare|medical|center|centre|club|lab|laboratory|department|dept|association|society|foundation|group|institute|team|council|committee|fraternity|sorority|chapter|church|county|bank|partners|consulting|systems|technologies|labs|academy|camp|organization|agency|office|museum|library|athletics|recreation|ymca|store|restaurant|cafe)\b/i;
const ORG_ACRONYM = /&|\b[A-Z]{3,}\b/;
const roleScore = (s) => (ROLE_WORDS.test(s) ? 1 : 0) - (ORG_WORDS.test(s) || ORG_ACRONYM.test(s) ? 1 : 0);

// ---------- headings ----------
const SECTION_RULES = [
  [/EDUCATION|ACADEMIC/, 'Education'],
  [/^(AWARDS|HONORS)( (AND|&) (AWARDS|HONORS))?$/, 'Awards'],
  [/SKILL|ADDITIONAL|INTERESTS|LANGUAGES|CERTIFICATIONS|TECHNICAL/, 'Skills'],
  [/LEADERSHIP/, 'Leadership'],
  [/RESEARCH/, 'Research'],
  [/VOLUNTEER|SERVICE|COMMUNITY/, 'Volunteering'],
  [/ACTIVIT|INVOLVEMENT|EXTRACURRICULAR|CAMPUS|ORGANIZATIONS/, 'Activities'],
  [/EXPERIENCE|EMPLOYMENT|WORK|INTERNSHIP|CLINICAL/, 'Experience'],
  [/SUMMARY|OBJECTIVE|PROFILE|ABOUT ME/, 'Summary'],
  [/^REFERENCES/, 'References'],
];

const HEADING_VOCAB = new Set(('education academic experience experiences work professional relevant related leadership research volunteer volunteering community service '
  + 'activities involvement campus extracurricular extracurriculars organizations skills skill interests additional information technical languages certifications '
  + 'awards honors and & projects summary profile objective references clinical employment internships internship other selected teaching athletics').split(' '));

/** If the line is a section heading, returns { key, title }; else null. */
export function headingOf(line) {
  if (line.bullet || (line.cols?.length ?? 1) > 1) return null;
  const t = unspace(line.text).replace(/[:\s]+$/, '');
  if (!t || t.length > 45 || /[@\d|:]/.test(t) || /[.,;]$/.test(t)) return null; // "Skills: Excel" is a line, not a heading
  const letters = t.replace(/[^A-Za-z]/g, '');
  const upper = letters.length > 2 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.85;
  const U = t.toUpperCase();
  const words = t.split(/\s+/).length;
  const rule = SECTION_RULES.find(([re]) => re.test(U));
  // A heading in normal case must be made only of heading words, so a role like "Front Desk Volunteer" isn't one
  const headingWords = t.toLowerCase().split(/[\s/]+/).every((w) => HEADING_VOCAB.has(w));
  if (rule && (upper || (words <= 4 && headingWords))) return { key: rule[1], title: titleCase(t) };
  if (upper && words <= 4) return { key: 'custom', title: titleCase(t) };
  return null;
}

// ---------- contact ----------
function parseContact(lines, contact) {
  const all = lines.map((l) => l.cols.join(' | ')).join(' | ');
  const email = all.match(EMAIL_RE)?.[0] ?? '';
  const phone = all.match(PHONE_RE)?.[0] ?? '';
  const li = all.match(LINKEDIN_RE)?.[0] ?? '';
  const rest = all.replace(email || '\u0000', ' ').replace(phone || '\u0000', ' ').replace(li || '\u0000', ' ');
  const website = (rest.match(URL_RE)?.[0] ?? '').replace(/^https?:\/\//, '');
  let city = '', street = '';
  for (const p of rest.split(/\s*[|•·◦]\s*/).map(clean).filter(Boolean)) {
    const c = p.match(CITY_RE);
    if (c && !city) {
      city = c[1];
      const before = clean(p.slice(0, p.indexOf(c[1])));
      if (/^\d+\s+\w+/.test(before)) street = before; // "123 Elm St, Ann Arbor, MI 48104"
    } else if (!street && /^\d+\s+[A-Za-z]/.test(p)) street = p;
  }
  Object.assign(contact, { email, phone, linkedin: li.replace(/^https?:\/\/(www\.)?/, ''), website: website.includes('@') ? '' : website, cityState: city, street });
}

// ---------- splitting a section into entries ----------
/**
 * Splits an experience-type section into blocks: { head: line[], bullets: string[] }.
 * Bullets are lines with a bullet glyph or, when the resume's list formatting leaves no glyph in the text,
 * lines indented past the entry headers. Wrapped bullet lines are joined to the bullet above.
 */
function blocks(lines) {
  const out = [];
  const baseX = Math.min(...lines.map((l) => l.x ?? 0));
  const hasGlyphs = lines.some((l) => l.bullet);
  const hasIndent = lines.some((l) => (l.x ?? 0) > baseX + 6 && l.cols.length === 1);
  let cur = null;
  let last = null; // 'head' | 'bullet'
  const newBlock = () => { cur = { head: [], bullets: [] }; out.push(cur); };
  for (const l of lines) {
    const t = clean(l.text);
    const indented = (l.x ?? 0) > baseX + 6;
    const plain = l.cols.length === 1 && !parseDates(l.text) && !isPlace(l.text);
    const cont = /^[a-z(,&]/.test(t); // a lowercase start continues the line above
    let kind;
    if (l.bullet) kind = 'bullet';
    else if (hasGlyphs) kind = last === 'bullet' && indented && plain ? 'wrap' : 'head';
    else if (hasIndent) kind = indented && plain ? (last === 'bullet' && cont ? 'wrap' : 'bullet') : 'head';
    else {
      // Everything flush left, no glyphs: lines with dates, places or two columns start an entry;
      // a short line right under one is its second header line; other text is bullets.
      const short = t.length < 60 && !/[.;]$/.test(t);
      if (!plain) kind = 'head';
      else if (last === 'head' && cur.head.length < 2 && short && !cur.bullets.length) kind = 'head';
      else kind = last === 'bullet' && cont ? 'wrap' : 'bullet';
    }
    if (kind === 'bullet') {
      if (!cur) newBlock();
      cur.bullets.push(clean(l.text.replace(BULLET_RE, '')));
    } else if (kind === 'wrap') {
      cur.bullets[cur.bullets.length - 1] += ` ${t}`;
      continue;
    } else {
      if (!cur || last === 'bullet') newBlock();
      cur.head.push(l);
    }
    last = kind;
  }
  return out;
}

/** Splits "A | B", "A — B", "A, B" or "Role at Org" into [organization, role], or null if it isn't two things. */
function splitRoleOrg(s) {
  const at = s.match(/^(.+?)\s+at\s+(.+)$/);
  if (at && ROLE_WORDS.test(at[1])) return [clean(at[2]), clean(at[1])];
  for (const sep of [/\s+[|–—]\s+/, /\s+-\s+/, /,\s+/]) {
    const parts = s.split(sep).map(clean);
    if (parts.length !== 2 || parts.some((p) => p.length < 2)) continue;
    const [a, b] = parts;
    if (sep.source.startsWith(',') && roleScore(a) === roleScore(b)) continue; // a comma alone isn't enough
    return roleScore(a) > roleScore(b) ? [b, a] : [a, b];
  }
  return null;
}

function parseEntryHead(head) {
  let dates = null, location = '';
  const texts = [];
  for (const l of head) {
    for (const raw of l.cols) {
      let c = raw;
      const d = parseDates(c);
      if (d) {
        if (!dates) dates = d;
        c = c.replace(d.raw, ' ').replace(DATE_WORDS, ' ');
        if (clean(c).length < 3) continue;
      }
      if (!location && isPlace(c)) { location = clean(c); continue; }
      const m = c.match(CITY_END_RE); // "Ford Motor Company, Dearborn, MI"
      if (m && !location && clean(c.slice(0, m.index)).length > 1) { location = m[1]; c = c.slice(0, m.index); }
      // A location in the middle, "Org | Ann Arbor, MI | Role"
      const pieces = clean(c).split(/\s+\|\s+/);
      if (pieces.length > 2 || (pieces.length === 2 && pieces.some(isPlace))) {
        for (const p of pieces) { if (!location && isPlace(p)) location = clean(p); else if (clean(p)) texts.push(clean(p)); }
        continue;
      }
      if (clean(c)) texts.push(clean(c));
    }
  }
  let organization = '', role = '';
  if (texts.length === 1) {
    const split = splitRoleOrg(texts[0]);
    if (split) [organization, role] = split; else organization = texts[0];
  } else if (texts.length >= 2) {
    [organization, role] = texts;
    if (roleScore(organization) > roleScore(role)) [organization, role] = [role, organization]; // role written first
  }
  return { organization, role, location, dates };
}

// ---------- education ----------
const DEGREE_RE = /(?:^|[\s,(|])(Bachelor(?:'s|s)?(?:\s+of\s+(?:Science|Arts|Business Administration|Fine Arts|Engineering|Applied Science|Music|Social Work|Science in Nursing))?|Master(?:'s|s)?(?:\s+of\s+(?:Science|Arts|Business Administration|Public Health|Education|Engineering))?|Associate(?:'s)?(?:\s+of\s+(?:Science|Arts|Applied Science))?|Doctor of [A-Z][a-z]+|B\.\s?S\.\s?E\.?|B\.\s?S\.\s?N\.?|B\.\s?S\.?|B\.\s?A\.?|B\.\s?B\.\s?A\.?|B\.\s?F\.\s?A\.?|M\.\s?S\.?|M\.\s?A\.?|M\.\s?B\.\s?A\.?|A\.\s?A\.?|A\.\s?S\.?|BSE|BSN|BBA|BFA|MBA|MPH|BS|BA|MS|MA|PhD|Ph\.D\.)(?=[\s,.:;)|]|$)/;

/** "B.S. in Kinesiology, Minor in Nutrition" -> { degree, major, minor }. */
export function parseDegree(text) {
  let t = ` ${text ?? ''} `.replace(GPA_RE, ' ');
  const d0 = parseDates(t);
  if (d0) t = t.replace(d0.raw, ' ');
  t = t.replace(DATE_WORDS, ' ');
  const out = {};
  const minor = t.match(/[,;|]?\s*\bminors?\b(?:\s+in|:)?\s+([^|;\n]+?)\s*(?=[|;\n]|\s{2,}|$)/i);
  if (minor) { out.minor = clean(minor[1]); t = t.replace(minor[0], ' '); }
  const majorLabel = t.match(/\b(?:majors?|concentration|field of study):\s*(.+)/i);
  if (majorLabel) t = ` ${majorLabel[1]} `;
  const d = t.match(DEGREE_RE);
  if (d) {
    out.degree = clean(d[1]);
    const after = clean(t.slice(d.index + d[0].length).replace(/^[\s.,:]*(?:degree\s+)?(?:in|of)?\s+/i, ' '));
    const major = clean(after.split(/\s*[|;]\s*|\s{2,}/)[0]);
    if (major) out.major = major.replace(/\s(?:B\.\s?[SA]\.?|BS|BA|BSE)\s+(?:in\s+)?/g, ' '); // "Math & B.S. Physics" -> "Math & Physics"
    else {
      const before = clean(t.slice(0, d.index)); // "Kinesiology, B.S."
      if (before && !/universit|college|institute|school/i.test(before)) out.major = before;
    }
  } else if (majorLabel) out.major = clean(t);
  return out;
}

function parseEducation(lines, edu, warnings) {
  const cols = lines.flatMap((l) => l.cols.flatMap((c) => c.split(/\s+\|\s+/))).map((c) => c.replace(BULLET_RE, '')).filter((c) => clean(c));
  const text = lines.map((l) => l.cols.join('  ')).join('\n');
  // School: the first piece that names a school, else the first piece that isn't a date, place, GPA or degree
  const isSchool = (c) => /universit|college|institute|school|academy|polytechnic/i.test(c) && !/^(relevant|coursework|honors)/i.test(clean(c));
  const meta = (c) => isDateOnly(c) || isPlace(c) || GPA_RE.test(c) || DEGREE_RE.test(` ${c}`) || /:/.test(c);
  let school = cols.find((c) => isSchool(c) && !isDateOnly(c)) ?? cols.find((c) => !meta(c)) ?? '';
  const schoolIdx = cols.indexOf(school);
  let rest = '';
  const d = parseDates(school);
  if (d) school = school.replace(d.raw, ' ').replace(DATE_WORDS, ' ');
  const dash = school.split(/\s+[–—]\s+/);
  if (dash.length > 1 && isSchool(dash[0])) { school = dash[0]; rest = dash.slice(1).join(', '); }
  const comma = school.match(/^(.*?(?:universit|college|institute|school|academy)[^,]*?(?:,\s*[A-Z][a-z]+ [A-Z][a-z]+)?),\s*(.+)$/i);
  if (comma && DEGREE_RE.test(` ${comma[2]}`)) { school = comma[1]; rest = comma[2]; }
  const loc = school.match(CITY_END_RE);
  if (loc) { edu.location = loc[1]; school = school.slice(0, loc.index); }
  edu.school = clean(school);
  if (!edu.location) { const place = cols.find(isPlace); if (place) edu.location = clean(place); }

  // Degree / major / minor: from the text after the school name, then any piece that names a degree, major or minor
  const sources = [rest, ...cols.filter((c, i) => i !== schoolIdx && (DEGREE_RE.test(` ${c}`) || /\b(majors?|minors?|concentration)\b/i.test(c)))];
  for (const src of sources) {
    const p = parseDegree(src);
    if (p.degree && !edu.degree) edu.degree = p.degree;
    if (p.major && !edu.major) edu.major = p.major;
    if (p.minor && !edu.minor) { edu.minor = p.minor; edu.hasMinor = true; }
  }

  const gpa = text.match(GPA_RE);
  if (gpa) { edu.gpa = gpa[1]; if (gpa[2]) edu.gpaScale = Number(gpa[2]).toFixed(2); }

  // Graduation: the date next to "Expected", else the end of a range, else a single date
  const found = cols.map((c) => ({ c, d: parseDates(c) })).filter((x) => x.d && !GPA_RE.test(x.c));
  const g = found.find((x) => /expected|anticipated|graduat/i.test(x.c)) ?? found.find((x) => x.d.end && x.d.end !== 'present') ?? found[0];
  if (g) {
    const end = g.d.end && g.d.end !== 'present' ? g.d.end : g.d.start;
    edu.gradMonth = end.month || 5; edu.gradYear = end.year;
    if (g.d.end && g.d.end !== 'present') { edu.startMonth = g.d.start.month || null; edu.startYear = g.d.start.year; }
  } else warnings.push("Couldn't find your graduation date. Add it on Contact & education.");

  const label = (re) => text.match(new RegExp(`(?:^|\\n|\\s{2}|\\|\\s*)${re}:\\s*([^\\n]+)`, 'i'))?.[1];
  const honors = label('(?:honou?rs|awards|dean\'s list)') ?? text.match(/GPA[^\n|]*\|\s*([^\n]+)/i)?.[1];
  if (honors && !/coursework|extracurricular/i.test(honors)) edu.honors = clean(honors.replace(parseDates(honors)?.raw ?? '\u0000', '').replace(DATE_WORDS, ''));
  const extras = label('(?:extracurriculars|activities|involvement)');
  if (extras) edu.extracurriculars = clean(extras);
  const courses = label('(?:relevant )?(?:coursework|courses)');
  if (courses) edu.coursework = clean(courses);
}

// ---------- skills ----------
const SKILL_LABELS = [[/award|honou?r/i, 'awards'], [/interest|hobb/i, 'interests'], [/activit|involvement/i, 'activities'], [/./, 'skills']];

function parseSkills(lines, skills, defaultKey = 'skills') {
  let lastKey = null;
  for (const l of lines) {
    const t = clean(l.cols.join(' ').replace(BULLET_RE, ''));
    const m = t.match(/^([A-Za-z &/()-]{3,30}):\s*(.+)$/);
    if (!m && lastKey && !l.bullet && /^[a-z(,&]/.test(t)) { skills[lastKey] = `${skills[lastKey]} ${t}`; continue; } // a labeled line that wrapped
    const key = m ? SKILL_LABELS.find(([re]) => re.test(m[1]))[1] : defaultKey;
    // Keep a sub-label like "Languages: Spanish" so it still reads right on one Skills line
    const keepLabel = m && key === 'skills' && !/^(technical |computer |other )?skills?$/i.test(m[1].trim());
    const value = clean(keepLabel ? `${m[1].trim()}: ${m[2]}` : m ? m[2] : t);
    lastKey = m || defaultKey !== 'skills' ? key : null;
    if (!value) continue;
    skills[key] = skills[key] ? `${skills[key]}; ${value}` : value;
  }
}

// ---------- main ----------
export function parseResume(lines) {
  const warnings = [];
  const resume = emptyResume();
  const edu = resume.education[0];
  const nonEmpty = lines.filter((l) => clean(l.text));
  if (!nonEmpty.length) return { resume, warnings: ['No text found in that file. If it is a scanned image, paste the text instead.'] };

  // Sections, split at headings. The first line is always the name, even in capitals.
  const headerSection = { key: 'header', title: '', lines: [] };
  const sections = [headerSection];
  let current = headerSection;
  for (const l of nonEmpty) {
    const h = current === headerSection && headerSection.lines.length === 0 ? null : headingOf(l);
    if (h) { current = { ...h, lines: [] }; sections.push(current); } else current.lines.push(l);
  }

  if (headerSection.lines.length) {
    const [first, ...others] = headerSection.lines;
    const name = clean(unspace(first.cols[0]).split(/\s+[|•·]\s+/)[0]);
    resume.contact.fullName = name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (x, a, b) => a + b.toUpperCase()) : name;
    // Contact details can share the name's line in a right column
    parseContact([{ ...first, cols: first.cols.slice(1).concat(first.cols[0].split(/\s+[|•·]\s+/).slice(1)) }, ...others], resume.contact);
  }

  for (const s of sections) {
    if (s.key === 'header' || !s.lines.length || s.key === 'Summary' || s.key === 'References') continue;
    if (s.key === 'Education') { parseEducation(s.lines, edu, warnings); continue; }
    if (s.key === 'Skills') { parseSkills(s.lines, resume.skills); continue; }
    if (s.key === 'Awards') { parseSkills(s.lines, resume.skills, 'awards'); continue; }
    for (const b of blocks(s.lines)) {
      const h = parseEntryHead(b.head);
      if (!h.organization && !h.role && !b.bullets.length) continue;
      const e = emptyEntry(s.key);
      if (s.key === 'custom') e.customSection = s.title;
      e.organization = h.organization;
      e.role = h.role;
      e.location = h.location;
      if (h.dates) { e.start = { ...h.dates.start }; e.end = h.dates.end ?? { month: null, year: null }; }
      e.bullets = b.bullets.filter(Boolean).map((text) => ({ id: newId('b'), text, source: 'manual' }));
      e.description = b.bullets.join(' ').slice(0, 1200); // their own words, so AI redrafting has something to work from
      resume.entries.push(e);
    }
    if (s.key !== 'custom' && s.title && s.title.toUpperCase() !== s.key.toUpperCase()) {
      resume.sectionTitles = { ...resume.sectionTitles, [s.key]: s.title };
    }
  }

  if (!resume.contact.fullName) warnings.push("Couldn't find your name. Add it on Contact & education.");
  if (!resume.contact.email) warnings.push("Couldn't find an email address. Add it on Contact & education.");
  if (!edu.school) warnings.push("Couldn't find your school. Add it on Contact & education.");
  const missing = resume.entries.filter((e) => !e.organization || !e.role || !e.start.year).length;
  if (missing) warnings.push(`${missing} position${missing === 1 ? ' is' : 's are'} missing an organization, role or date. Check them on the Experience step.`);
  if (!resume.entries.length && sections.length <= 2) warnings.push("Couldn't find any sections. If your resume has an unusual layout, try pasting the text instead.");
  return { resume, warnings };
}
