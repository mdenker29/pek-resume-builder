// Compares a resume to a job posting. Plain rules in the browser: free, instant, and the posting is never sent anywhere.
// 1. keywordsFrom(posting): the skills, tools and phrases the posting cares about, most important first.
// 2. matchResume(resume, keywords): which are on the resume, which are only in the member's notes, which are missing,
//    and which positions and bullets connect to the job.

const STOP = new Set(`a about above across after again against all almost along also although always am among an and any are around as at
be because been before being below between both but by can could did do does doing done down during each either else etc even ever every
for from further get gets getting given go going had has have having he her here hers him his how however i if in into is it its itself
just keep least less let like made make makes many may me might more most much must my near need needed needs no nor not now of off often
on once one only or other others our ours out over own per perhaps please plus rather really same she should since so some such than that
the their theirs them then there these they this those through thus to too toward under until up upon us very via was we well were what
when where whether which while who whom whose why will with within without would yet you your yours yourself
able ability abilities strong excellent good great solid proven demonstrated superior exceptional outstanding effective effectively highly
job jobs position positions role roles candidate candidates applicant applicants individual individuals person people someone
experience experiences experienced required requirement requirements require requires preferred prefer preference desired ideal ideally
qualification qualifications qualified responsibilities responsibility responsible duty duties include includes including included
work works working worked team teams company companies organization organizations opportunity opportunities apply applying application
year years month months week weeks day days hour hours time times full part summer fall spring winter internship internships intern interns
student students college university degree degrees bachelor bachelors bachelor's major majors pursuing currently current
new using use used within across ensure ensuring provide provides providing support supports supporting help helps helping assist assists
related relevant knowledge understanding familiarity familiar minimum level levels environment environments based various variety range
equal employer status gender race color disability veteran veterans religion national origin sexual orientation age identity protected
benefits benefit pay paid salary compensation location locations remote hybrid onsite site looking seeking join joining grow growth
other duties assigned perform performs performing including following follow etc e.g i.e eg ie skills skill tasks task areas area
learn learning develop opportunity's must-have nice-to-have bonus preferred/required will be is are`.split(/\s+/));

// Tools, certifications and skills worth naming exactly. `cs` = match case-sensitively in the posting (short or common words).
const TERMS = [
  ['Excel', ['microsoft excel', 'excel', 'ms excel', 'spreadsheets', 'spreadsheet']], ['Microsoft Office', ['microsoft office', 'ms office', 'office 365', 'microsoft 365']],
  ['PowerPoint', ['powerpoint']], ['Microsoft Word', ['microsoft word', 'ms word']], ['Google Workspace', ['google workspace', 'google suite', 'g suite', 'google docs', 'google sheets']],
  ['SPSS', ['spss']], ['Python', ['python']], ['MATLAB', ['matlab']], ['SQL', ['sql']], ['Tableau', ['tableau']], ['Stata', ['stata']], ['SAS', ['SAS'], true],
  ['R', ['R programming', 'R Studio', 'RStudio'], true], ['Power BI', ['power bi']], ['Salesforce', ['salesforce']], ['Canva', ['canva']], ['Adobe', ['adobe', 'photoshop', 'illustrator', 'indesign']],
  ['SolidWorks', ['solidworks']], ['AutoCAD', ['autocad']], ['CAD', ['CAD'], true], ['Epic', ['Epic'], true], ['Cerner', ['cerner']], ['EMR', ['emr', 'electronic medical record', 'electronic medical records']],
  ['EHR', ['ehr', 'electronic health record', 'electronic health records']], ['HIPAA', ['hipaa']], ['CPR', ['cpr']], ['BLS', ['BLS', 'basic life support'], true], ['AED', ['aed']],
  ['First Aid', ['first aid']], ['NASM', ['nasm']], ['ACSM', ['acsm']], ['NSCA', ['nsca']], ['CSCS', ['cscs']], ['CNA', ['CNA', 'certified nursing assistant'], true], ['EMT', ['EMT'], true],
  ['Spanish', ['spanish']], ['French', ['french']], ['Mandarin', ['mandarin', 'chinese']], ['ASL', ['ASL', 'american sign language'], true], ['bilingual', ['bilingual']],
  ['patient care', ['patient care']], ['patient education', ['patient education']], ['physical therapy', ['physical therapy', 'physical therapist']], ['occupational therapy', ['occupational therapy']],
  ['rehabilitation', ['rehabilitation', 'rehab']], ['exercise prescription', ['exercise prescription']], ['strength and conditioning', ['strength and conditioning', 'strength & conditioning']],
  ['injury prevention', ['injury prevention']], ['vital signs', ['vital signs', 'vitals']], ['range of motion', ['range of motion']], ['athletic training', ['athletic training', 'athletic trainer']],
  ['clinical', ['clinical']], ['research', ['research']], ['data collection', ['data collection', 'collect data', 'collecting data']], ['data analysis', ['data analysis', 'analyze data', 'analyzing data', 'data analytics']],
  ['data entry', ['data entry']], ['literature review', ['literature review', 'literature reviews']], ['IRB', ['IRB'], true], ['lab', ['laboratory', 'lab']],
  ['customer service', ['customer service', 'client service']], ['social media', ['social media']], ['marketing', ['marketing']], ['fundraising', ['fundraising', 'fundraise']],
  ['event planning', ['event planning', 'plan events', 'planning events', 'event coordination']], ['scheduling', ['scheduling', 'schedule appointments']], ['budgeting', ['budgeting', 'budget', 'budgets']],
  ['project management', ['project management', 'manage projects']], ['public speaking', ['public speaking']], ['presentations', ['presentations', 'presenting', 'present findings']],
  ['written communication', ['written communication', 'writing skills', 'technical writing']], ['communication', ['communication', 'communicate', 'communicating']],
  ['leadership', ['leadership']], ['teamwork', ['teamwork', 'collaborative', 'collaboration', 'collaborate']], ['problem solving', ['problem solving', 'problem-solving', 'solve problems']],
  ['time management', ['time management', 'manage time']], ['attention to detail', ['attention to detail', 'detail-oriented', 'detail oriented']], ['organization', ['organizational skills', 'organized']],
  ['multitasking', ['multitask', 'multitasking', 'multi-task']], ['critical thinking', ['critical thinking']], ['interpersonal', ['interpersonal']], ['adaptability', ['adaptable', 'adaptability', 'flexible']],
  ['mentoring', ['mentoring', 'mentor']], ['tutoring', ['tutoring', 'tutor']], ['coaching', ['coaching', 'coach']], ['teaching', ['teaching', 'instruction', 'instructing']], ['training', ['training others', 'train staff', 'onboarding']],
  ['documentation', ['documentation', 'document', 'documenting']], ['compliance', ['compliance']], ['inventory', ['inventory']], ['outreach', ['outreach']], ['community health', ['community health']],
  ['public health', ['public health']], ['nutrition', ['nutrition']], ['wellness', ['wellness']], ['fitness', ['fitness']], ['sports medicine', ['sports medicine']], ['biomechanics', ['biomechanics']],
  ['exercise physiology', ['exercise physiology']], ['anatomy', ['anatomy']], ['kinesiology', ['kinesiology']], ['health promotion', ['health promotion']], ['program development', ['program development', 'develop programs']],
];
// Terms that belong on a Skills line (tools, certifications, languages) rather than in a bullet
const SKILL_LIKE = new Set(['Excel', 'Microsoft Office', 'PowerPoint', 'Microsoft Word', 'Google Workspace', 'SPSS', 'Python', 'MATLAB', 'SQL', 'Tableau', 'Stata', 'SAS', 'R', 'Power BI',
  'Salesforce', 'Canva', 'Adobe', 'SolidWorks', 'AutoCAD', 'CAD', 'Epic', 'Cerner', 'EMR', 'EHR', 'HIPAA', 'CPR', 'BLS', 'AED', 'First Aid', 'NASM', 'ACSM', 'NSCA', 'CSCS', 'CNA', 'EMT',
  'Spanish', 'French', 'Mandarin', 'ASL', 'bilingual', 'public speaking', 'social media']);

/** A light stemmer so "organized", "organizing" and "organization" all match. */
export function stem(w) {
  let s = w.toLowerCase().replace(/[’']s$/, '').replace(/[^a-z0-9+#&]/g, '');
  if (s.length <= 3) return s;
  s = s.replace(/ies$/, 'y').replace(/(ations?|ition)$/, '').replace(/ings?$/, '').replace(/ed$/, '').replace(/ly$/, '').replace(/ments?$/, '').replace(/ers?$/, '');
  if (s.length > 3) s = s.replace(/(?<!s)s$/, '').replace(/e$/, '');
  return s;
}
const WORD_RE = /[A-Za-z0-9][A-Za-z0-9+#&'’-]*[A-Za-z0-9+#]|[A-Za-z0-9]/g;
const words = (text) => (text ?? '').match(WORD_RE) ?? [];
const stems = (text) => words(text).map(stem).filter(Boolean);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True if every word of `phrase` appears in order, next to each other, in the stemmed text. */
function hasPhrase(textStems, phraseStems) {
  if (!phraseStems.length) return false;
  outer: for (let i = 0; i <= textStems.length - phraseStems.length; i++) {
    for (let j = 0; j < phraseStems.length; j++) if (textStems[i + j] !== phraseStems[j]) continue outer;
    return true;
  }
  return false;
}

/**
 * The keywords a posting cares about, most important first: [{ term, aliases, weight, skillLike }].
 * Known tools/skills count whenever they appear; other words and phrases count when they repeat.
 */
export function keywordsFrom(posting, max = 20) {
  const text = (posting ?? '').slice(0, 15000);
  if (!text.trim()) return [];
  const lower = text.toLowerCase();
  // Lines under "Requirements" / "Qualifications" headings count a little more
  const reqStart = lower.search(/(requirements|qualifications|what you('ll)? (need|bring)|who you are|skills)\s*:?\s*\n/);
  const reqText = reqStart >= 0 ? lower.slice(reqStart, reqStart + 3000) : '';
  const found = new Map(); // key -> { term, aliases, weight, skillLike, known }
  const textStems = stems(text);

  for (const [term, aliases, cs] of TERMS) {
    let count = 0;
    for (const a of aliases) {
      if (cs) count += (text.match(new RegExp(`(?<![A-Za-z])${escapeRe(a)}(?![A-Za-z])`, 'g')) ?? []).length;
      else {
        const a2 = stems(a);
        for (let i = 0; i <= textStems.length - a2.length; i++) if (a2.every((s, j) => textStems[i + j] === s)) count++;
      }
    }
    if (!count) continue;
    const inReq = reqText && aliases.some((a) => reqText.includes(a.toLowerCase()));
    found.set(term.toLowerCase(), { term, aliases, weight: 3 + Math.min(count, 3) + (inReq ? 1 : 0), skillLike: SKILL_LIKE.has(term), known: true });
  }

  // Repeated words and 2–3 word phrases that aren't filler
  const toks = words(text);
  const counts = new Map();
  const display = new Map();
  const add = (seq) => {
    const key = seq.map(stem).join(' ');
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (!display.has(key)) display.set(key, seq.join(' '));
  };
  const isStop = (w) => STOP.has(w.toLowerCase()) || /^\d/.test(w) || w.length < 3;
  for (let i = 0; i < toks.length; i++) {
    if (!isStop(toks[i])) add([toks[i]]);
    if (i + 1 < toks.length && !isStop(toks[i]) && !isStop(toks[i + 1])) add([toks[i], toks[i + 1]]);
    if (i + 2 < toks.length && !isStop(toks[i]) && /^(of|and|&)$/i.test(toks[i + 1]) && !isStop(toks[i + 2])) add([toks[i], toks[i + 1], toks[i + 2]]);
  }
  const knownStems = [...found.values()].flatMap((k) => k.aliases.map((a) => stems(a).join(' ')));
  for (const [key, n] of counts) {
    if (n < 2 || knownStems.some((k) => k === key || k.includes(key) || key.includes(k))) continue;
    const phrase = key.includes(' ');
    const term = display.get(key).toLowerCase().replace(/’/g, "'");
    const inReq = reqText && reqText.includes(term);
    found.set(key, { term, aliases: [term], weight: Math.min(n, 4) + (phrase ? 1 : 0) + (inReq ? 1 : 0), skillLike: false, known: false });
  }
  // Drop a single word when a phrase containing it is already picked and says the same thing
  const list = [...found.entries()].sort((a, b) => b[1].weight - a[1].weight || a[1].term.localeCompare(b[1].term));
  const picked = [];
  for (const [key, k] of list) {
    if (!key.includes(' ') && !k.known && picked.some((p) => p.key.split(' ').includes(key) && p.k.weight >= k.weight - 1)) continue;
    picked.push({ key, k });
    if (picked.length >= max) break;
  }
  return picked.map(({ k }) => ({ term: k.term, aliases: k.aliases, weight: k.weight, skillLike: k.skillLike }));
}

const entryPrinted = (e) => [e.role, e.organization, e.customSection, ...e.bullets.map((b) => b.text)].join(' \n ');
const entryNotes = (e) => [e.description, ...(e.followUps ?? []).map((f) => f.answer)].join(' \n ');

/**
 * How well the resume covers the keywords.
 * Returns { score 0–100, onResume, inNotes, missing, entries: [{ id, hits, notesOnly, weakBullets }] (most relevant first), tips }.
 */
export function matchResume(resume, keywords) {
  const ed = resume.education?.[0] ?? {};
  const printedOther = [ed.school, ed.degree, ed.major, ed.minor, ed.honors, ed.coursework, ed.extracurriculars, ...Object.values(resume.skills ?? {})].join(' \n ');
  const printedAll = stems([printedOther, ...resume.entries.map(entryPrinted)].join(' \n '));
  const notesAll = stems(resume.entries.map(entryNotes).join(' \n '));
  const has = (textStems, k) => k.aliases.some((a) => hasPhrase(textStems, stems(a)));

  const onResume = [], inNotes = [], missing = [];
  for (const k of keywords) {
    if (has(printedAll, k)) onResume.push(k);
    else if (has(notesAll, k)) inNotes.push(k);
    else missing.push(k);
  }
  const total = keywords.reduce((n, k) => n + k.weight, 0) || 1;
  const score = Math.round((onResume.reduce((n, k) => n + k.weight, 0) / total) * 100);

  const entries = resume.entries.map((e) => {
    const printed = stems(entryPrinted(e));
    const notes = stems(entryNotes(e));
    const hits = keywords.filter((k) => has(printed, k));
    const notesOnly = keywords.filter((k) => !has(printed, k) && has(notes, k));
    const weakBullets = e.bullets.filter((b) => !keywords.some((k) => has(stems(b.text), k)));
    const relevance = hits.reduce((n, k) => n + k.weight, 0) + notesOnly.reduce((n, k) => n + k.weight, 0) * 0.7;
    return { id: e.id, hits, notesOnly, weakBullets, relevance };
  }).sort((a, b) => b.relevance - a.relevance);

  const tips = [];
  const byId = new Map(resume.entries.map((e) => [e.id, e]));
  for (const x of entries) {
    if (x.notesOnly.length && tips.length < 4) {
      const e = byId.get(x.id);
      tips.push(`Your notes for ${e.organization || e.role || 'a position'} mention ${list(x.notesOnly.map((k) => `"${k.term}"`))}, but no bullet says ${x.notesOnly.length === 1 ? 'it' : 'them'}. Tailor that position's bullets so ${x.notesOnly.length === 1 ? 'it shows' : 'they show'}.`);
    }
  }
  const skills = missing.filter((k) => k.skillLike).slice(0, 4);
  if (skills.length) tips.push(`The posting asks for ${list(skills.map((k) => k.term))}. If you have ${skills.length === 1 ? 'it' : 'any of these'}, add ${skills.length === 1 ? 'it' : 'them'} to Skills.`);
  const otherMissing = missing.filter((k) => !k.skillLike).slice(0, 3);
  if (otherMissing.length) tips.push(`Not on your resume yet: ${list(otherMissing.map((k) => `"${k.term}"`))}. If you've done this, describe it in a position's notes and redraft.`);
  return { score, onResume, inNotes, missing, entries, tips };
}

const list = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** A short default name for a version made for this job: "Company – Title", or the first line of the posting. */
export function jobLabel(target) {
  const parts = [target?.company, target?.title].map((s) => (s ?? '').trim()).filter(Boolean);
  if (parts.length) return parts.join(' – ').slice(0, 60);
  const first = (target?.posting ?? '').split('\n').map((s) => s.trim()).find(Boolean) ?? '';
  return first.slice(0, 60);
}
