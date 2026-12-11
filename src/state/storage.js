// Saves the resume in this browser only (localStorage). Nothing goes to a server.
import { SCHEMA_VERSION, emptyResume } from './defaults.js';

export const STORAGE_KEY = 'pek-resume';
export const BACKUP_KEY = 'pek-resume:backup';

/** Upgrades older saved shapes. Add a case per schema bump. */
function migrate(data) {
  // v1 is the first version. Fill any missing keys from the defaults so older saves never crash.
  const base = emptyResume();
  return {
    ...base, ...data,
    contact: { ...base.contact, ...data.contact },
    skills: { ...base.skills, ...data.skills },
    options: { ...base.options, ...data.options },
    education: Array.isArray(data.education) && data.education.length
      ? data.education.map((e) => ({ ...base.education[0], hasMinor: !!(e.minor ?? '').trim(), ...e }))
      : base.education,
    entries: Array.isArray(data.entries) ? data.entries : [],
    drafts: data.drafts && typeof data.drafts === 'object' ? data.drafts : {},
    schemaVersion: SCHEMA_VERSION,
  };
}

export function loadResume(storage = globalThis.localStorage) {
  let raw;
  try {
    raw = storage?.getItem(STORAGE_KEY);
  } catch {
    return emptyResume(); // storage blocked (e.g. some private modes)
  }
  if (!raw) return emptyResume();
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || typeof data.schemaVersion !== 'number' || data.schemaVersion > SCHEMA_VERSION) {
      throw new Error('unrecognized save');
    }
    return migrate(data);
  } catch {
    try { storage.setItem(BACKUP_KEY, raw); } catch { /* ignore */ }
    return emptyResume();
  }
}

export function saveResume(resume, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(resume));
    return true;
  } catch {
    return false; // full or blocked; the UI shows "Not saved"
  }
}
