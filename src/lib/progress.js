// Deterministic completeness checklist for the dashboard (no AI involved).
import { validateInfo } from './validate.js';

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
