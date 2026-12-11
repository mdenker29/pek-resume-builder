// Pure helpers for editing entries and bullets. Each takes the resume draft from update() and changes it.
import { emptyEntry, newId } from './defaults.js';
import { compareDates } from '../lib/dates.js';

export const MAX_DESCRIPTION = 1200;
export const LONG_BULLET = 200; // ~2 lines on every template

const move = (arr, i, dir) => {
  const j = i + dir;
  if (i < 0 || j < 0 || j >= arr.length) return false;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  return true;
};
const findEntry = (r, id) => r.entries.find((e) => e.id === id);

/** Pass a pre-made entry when the caller needs its id right away (state updaters run later). */
export function addEntry(r, section = 'Experience', entry = emptyEntry(section)) {
  r.entries.push(entry);
  return entry.id;
}
export function removeEntry(r, id) {
  r.entries = r.entries.filter((e) => e.id !== id);
  delete r.drafts?.[id];
}
export function moveEntry(r, id, dir) {
  return move(r.entries, r.entries.findIndex((e) => e.id === id), dir);
}
export function addBullet(r, entryId, text = '', id = newId('b')) {
  const e = findEntry(r, entryId);
  const b = { id, text, source: 'manual' };
  e.bullets.push(b);
  return b.id;
}
export function updateBullet(r, entryId, bulletId, text) {
  const b = findEntry(r, entryId).bullets.find((x) => x.id === bulletId);
  b.text = text;
  if (b.source === 'ai-approved') b.source = 'ai-edited';
}
export function removeBullet(r, entryId, bulletId) {
  const e = findEntry(r, entryId);
  e.bullets = e.bullets.filter((b) => b.id !== bulletId);
}
export function moveBullet(r, entryId, bulletId, dir) {
  const e = findEntry(r, entryId);
  return move(e.bullets, e.bullets.findIndex((b) => b.id === bulletId), dir);
}

/** Bullets that print: trimmed and non-empty. */
export const printableBullets = (entry) => entry.bullets.filter((b) => b.text.trim());

/** Returns { field: message } for one entry. */
export function validateEntry(e) {
  const errs = {};
  if (!e.organization.trim()) errs.organization = 'Organization is required';
  if (!e.role.trim()) errs.role = 'Role or title is required';
  if (e.section === 'custom' && !e.customSection.trim()) errs.customSection = 'Name this section';
  if (!e.start?.year || !e.start?.month) errs.start = 'Start month and year are required';
  if (e.end !== 'present') {
    if (!e.end?.year || !e.end?.month) errs.end = 'End month and year, or check "I still do this"';
    else if (e.start?.year && compareDates(e.end, e.start) < 0) errs.end = 'End date is before the start date';
  }
  if (e.description.length > MAX_DESCRIPTION) errs.description = `Keep this under ${MAX_DESCRIPTION} characters`;
  return errs;
}
