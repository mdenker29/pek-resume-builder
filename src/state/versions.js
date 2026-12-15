// Tailored versions: several copies of the resume (e.g. "Main", "PT clinic", "Research lab"), all in this browser.
// The open version lives under STORAGE_KEY as before, so older saves keep working unchanged.
// The list (names, dates, and every OTHER version's resume) lives under VERSIONS_KEY.
import { newId } from './defaults.js';
import { migrate } from './storage.js';

export const VERSIONS_KEY = 'pek-resume:versions';
export const MAX_VERSIONS = 12;

export function defaultIndex(now = new Date().toISOString()) {
  return { activeId: 'v_main', items: [{ id: 'v_main', name: 'Main resume', createdAt: now, updatedAt: now }] };
}

export function loadIndex(storage = globalThis.localStorage) {
  try {
    const data = JSON.parse(storage?.getItem(VERSIONS_KEY) ?? 'null');
    if (!data || !Array.isArray(data.items) || !data.items.length || !data.items.some((i) => i.id === data.activeId)) return defaultIndex();
    return {
      activeId: data.activeId,
      items: data.items.filter((i) => i && typeof i.id === 'string').map((i) => ({
        id: i.id, name: String(i.name || 'Untitled version').slice(0, 60), createdAt: i.createdAt, updatedAt: i.updatedAt,
        ...(i.id !== data.activeId && i.data ? { data: migrate(i.data) } : {}),
      })),
    };
  } catch {
    return defaultIndex();
  }
}

export function saveIndex(index, storage = globalThis.localStorage) {
  try {
    storage.setItem(VERSIONS_KEY, JSON.stringify(index));
    return true;
  } catch {
    return false;
  }
}

/** Unique, trimmed version name ("PT clinic", "PT clinic (2)"…). */
export function uniqueName(index, wanted, exceptId) {
  const base = (wanted ?? '').trim().slice(0, 60) || 'New version';
  const taken = new Set(index.items.filter((i) => i.id !== exceptId).map((i) => i.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) { const c = `${base.slice(0, 54)} (${n})`; if (!taken.has(c.toLowerCase())) return c; }
}

/** Switches the open version. Returns { index, resume } where resume is the version to load now. */
export function switchTo(index, current, id, now = new Date().toISOString()) {
  const target = index.items.find((i) => i.id === id);
  if (!target || id === index.activeId) return null;
  const items = index.items.map((i) => {
    if (i.id === index.activeId) return { ...i, data: current, updatedAt: i.updatedAt };
    if (i.id === id) { const { data, ...rest } = i; return rest; } // eslint-disable-line no-unused-vars
    return i;
  });
  return { index: { activeId: id, items }, resume: target.data ? migrate(target.data) : null };
}

/** New version copied from `source` (a resume), opened right away. */
export function create(index, current, name, source, now = new Date().toISOString()) {
  if (index.items.length >= MAX_VERSIONS) return null;
  const id = newId('v');
  const items = index.items.map((i) => (i.id === index.activeId ? { ...i, data: current } : i));
  items.push({ id, name: uniqueName(index, name), createdAt: now, updatedAt: now });
  return { index: { activeId: id, items }, resume: migrate(structuredClone(source)) };
}

export function rename(index, id, name) {
  return { ...index, items: index.items.map((i) => (i.id === id ? { ...i, name: uniqueName(index, name, id) } : i)) };
}

/** Deletes a version that isn't open. (To delete the open one, switch away first.) */
export function remove(index, id) {
  if (id === index.activeId || index.items.length <= 1) return index;
  return { ...index, items: index.items.filter((i) => i.id !== id) };
}

/** Positions copied from another version get fresh ids, so the two copies stay independent. */
export function copyEntries(entries) {
  return entries.map((e) => ({ ...structuredClone(e), id: newId('e'), bullets: e.bullets.map((b) => ({ ...b, id: newId('b') })) }));
}
