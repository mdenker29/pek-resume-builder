// Pure helpers that turn the resume data into what a template prints. Kept separate so they're easy to test.
import { DEFAULT_SECTION_ORDER, SKILL_JOINERS, SKILL_SPLITTERS } from './configs.js';
import { splitList } from '../lib/validate.js';

export const sectionKey = (entry) =>
  entry.section === 'custom' ? `custom:${(entry.customSection || 'Other').trim()}` : entry.section;

export function sectionTitle(key, resume, config) {
  if (resume.sectionTitles?.[key]) return resume.sectionTitles[key];
  if (key.startsWith('custom:')) return key.slice(7);
  return config.sectionDefaults[key] ?? key;
}

/** Groups entries into ordered sections: [{ key, title, entries }]. Empty sections are left out. */
export function groupSections(resume, config) {
  const groups = new Map();
  for (const e of resume.entries) {
    const k = sectionKey(e);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  const order = [...(resume.sectionOrder ?? []), ...DEFAULT_SECTION_ORDER];
  const keys = [...groups.keys()].sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });
  return keys.map((k) => ({ key: k, title: sectionTitle(k, resume, config), entries: groups.get(k) }));
}

/** Skills lines this template prints: [{ key, items, text }]. */
export function skillLines(resume, config) {
  const showInterests = resume.options?.showInterests !== false;
  return config.skillsLines
    .filter((key) => key !== 'interests' || showInterests)
    .map((key) => {
      const items = splitList(resume.skills?.[key], SKILL_SPLITTERS[key]);
      return { key, items, text: items.join(SKILL_JOINERS[key]) };
    })
    .filter((l) => l.items.length);
}

/** Contact items in template order: [{ key, text, href? }]. */
export function contactItems(contact, config, display) {
  const address = [contact.street, contact.cityState].map((s) => (s ?? '').trim()).filter(Boolean).join(', ');
  const values = {
    address: address && { text: address },
    phone: contact.phone && { text: contact.phone },
    email: contact.email && { text: contact.email.trim() }, // plain text, as in the originals
    linkedin: contact.linkedin && {
      text: config.linkedinLabel === 'url' ? display.url(contact.linkedin) : 'LinkedIn',
      href: display.href(contact.linkedin),
    },
    website: contact.website && { text: display.url(contact.website), href: display.href(contact.website) },
  };
  return config.contactOrder.filter((k) => values[k]).map((k) => ({ key: k, ...values[k] }));
}
