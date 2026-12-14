// Deterministic completeness checklist for the dashboard (no AI involved).
import { validateInfo } from './validate.js';
import { WEAK_OPENERS, FIRST_PERSON } from '../../api/_lib/checkBullet.js';
import { LONG_BULLET } from '../state/entries.js';
import { pendingStats } from '../state/drafts.js';

export function checklist(resume) {
  const c = resume.contact;
  const ed = resume.education[0];
  const errs = validateInfo(c, ed);
  const contactOk = !Object.keys(errs).some((k) => k.startsWith('contact.'));
  const eduOk = !Object.keys(errs).some((k) => k.startsWith('education.'));
  const entries = resume.entries ?? [];
  const withBullets = entries.filter((e) => e.bullets.length > 0);
  const skillsOk = Object.values(resume.skills ?? {}).some((v) => (v ?? '').trim());
  const items = [
    { id: 'template', label: 'Template chosen', done: !!resume.templateId, route: '/template' },
    { id: 'contact', label: 'Contact info complete', done: contactOk, route: '/info' },
    { id: 'linkedin', label: 'LinkedIn added', done: !!c.linkedin?.trim(), route: '/info', optional: true },
    { id: 'education', label: 'Education complete', done: eduOk, route: '/info' },
    { id: 'entries', label: 'At least 2 experiences', done: entries.length >= 2, route: '/build' },
    { id: 'bullets', label: 'Bullets on every experience', done: entries.length > 0 && withBullets.length === entries.length, route: '/build' },
    { id: 'skills', label: 'Skills & interests', done: skillsOk, route: '/skills' },
  ];
  const required = items.filter((i) => !i.optional);
  const percent = Math.round((required.filter((i) => i.done).length / required.length) * 100);
  return { items, percent, infoValid: contactOk && eduOk };
}

// ---- Resume score (0–100), shown as a ring in the sidebar. Plain rules, no AI. ----

/**
 * Returns { score, label, tips: [{ text, route }] }.
 * 60 points for completeness (the checklist), 40 for bullet quality.
 */
export function resumeScore(resume) {
  const { items } = checklist(resume);
  const required = items.filter((i) => !i.optional);
  const tips = items.filter((i) => !i.done && !i.optional).map((i) => ({ text: i.label, route: i.route }));
  let score = (required.filter((i) => i.done).length / required.length) * 60;

  const entries = resume.entries ?? [];
  const bullets = entries.flatMap((e) => e.bullets.filter((b) => b.text.trim()).map((b) => ({ ...b, entry: e })));
  if (bullets.length) {
    const firstWord = (t) => t.trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z']/g, '');
    const weak = bullets.filter((b) => WEAK_OPENERS.includes(firstWord(b.text)));
    const first = bullets.filter((b) => FIRST_PERSON.test(b.text));
    const long = bullets.filter((b) => b.text.trim().length > LONG_BULLET);
    const withNumbers = bullets.filter((b) => /\d/.test(b.text));
    const thin = entries.filter((e) => e.bullets.filter((b) => b.text.trim()).length === 1);
    const clean = 1 - (weak.length + first.length + long.length) / (bullets.length * 3);
    score += clean * 25;
    score += Math.min(1, withNumbers.length / Math.max(1, Math.ceil(bullets.length / 2))) * 10; // aim: half the bullets have a number
    score += (1 - thin.length / Math.max(1, entries.length)) * 5;
    if (weak.length) tips.push({ text: `Start ${weak.length === 1 ? '1 bullet' : `${weak.length} bullets`} with a stronger verb than "${firstWord(weak[0].text)}"`, route: '/build' });
    if (first.length) tips.push({ text: 'Drop "I", "my" and "we" from bullets', route: '/build' });
    if (long.length) tips.push({ text: `Shorten ${long.length === 1 ? '1 long bullet' : `${long.length} long bullets`} to 2 lines`, route: '/build' });
    if (withNumbers.length < Math.ceil(bullets.length / 2)) tips.push({ text: 'Add numbers (people, hours, %) to more bullets', route: '/build' });
    if (thin.length) tips.push({ text: `Give ${thin[0].organization || 'each entry'} at least 2 bullets`, route: '/build' });
  }
  if (pendingStats(resume).pending + pendingStats(resume).questions > 0) tips.unshift({ text: 'Review your AI suggestions', route: '/review' });
  const s = Math.round(score);
  const label = s >= 85 ? 'Strong' : s >= 60 ? 'Getting there' : 'Just started';
  return { score: s, label, tips };
}
