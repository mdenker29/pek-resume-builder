// Field checks for the info form. Each validator returns an error string, or "" when valid.

export const normalizeSpaces = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

export function checkEmail(v) {
  if (!v) return '';
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Enter an email like name@school.edu';
}

/** Accepts any punctuation; returns "(555) 555-5555" or null if it isn't a 10-digit US number. */
export function formatPhone(v) {
  let digits = (v ?? '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  if (digits.length !== 10) return null;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export function checkPhone(v) {
  if (!v) return '';
  return formatPhone(v) ? '' : 'Enter a 10-digit phone number, like (555) 555-5555';
}

/** Adds https:// if missing. Returns a URL object or null. */
export function parseUrl(v) {
  const raw = (v ?? '').trim();
  if (!raw || /\s/.test(raw)) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return u.hostname.includes('.') ? u : null;
  } catch {
    return null;
  }
}

/** "https://www.linkedin.com/in/x/" -> "linkedin.com/in/x" (how the templates print links) */
export function displayUrl(v) {
  const u = parseUrl(v);
  if (!u) return v ?? '';
  const path = u.pathname.replace(/\/+$/, '');
  return `${u.hostname.replace(/^www\./, '')}${path}${u.search}`;
}

/** Full href for a link in the PDF. */
export function hrefFor(v) {
  const u = parseUrl(v);
  return u ? u.href : '';
}

export function checkUrl(v) {
  if (!v) return '';
  return parseUrl(v) ? '' : 'Enter a web address, like yoursite.com';
}

export function checkLinkedin(v) {
  if (!v) return '';
  const u = parseUrl(v);
  if (!u || !/(^|\.)linkedin\.com$/i.test(u.hostname) || !/^\/(in|pub)\/[^/]+/i.test(u.pathname)) {
    return 'Use your profile link, like linkedin.com/in/yourname';
  }
  return '';
}

export function checkGpa(v, scale = '4.00') {
  if (!v) return '';
  const n = Number(v);
  const max = Number(scale) || 4;
  if (!/^\d(\.\d{1,3})?$|^\d{1,2}(\.\d{1,3})?$/.test(String(v).trim()) || Number.isNaN(n) || n < 0 || n > max) {
    return `GPA should be a number from 0 to ${max.toFixed(2)}`;
  }
  return '';
}

export const formatGpa = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? '' : Number(v).toFixed(2));

const required = (v, label) => (normalizeSpaces(v) ? '' : `${label} is required`);

/** Validates the info screen. Returns { fieldKey: message } for every problem. */
export function validateInfo(contact, edu) {
  const e = {
    'contact.fullName': required(contact.fullName, 'Your name'),
    'contact.email': required(contact.email, 'Email') || checkEmail(contact.email),
    'contact.phone': checkPhone(contact.phone),
    'contact.cityState': required(contact.cityState, 'City and state'),
    'contact.linkedin': checkLinkedin(contact.linkedin),
    'contact.website': checkUrl(contact.website),
    'education.school': required(edu.school, 'School'),
    'education.degree': required(edu.degree, 'Degree'),
    'education.major': required(edu.major, 'Major'),
    'education.minor': edu.hasMinor ? required(edu.minor, 'Minor') : '',
    'education.gradYear': edu.gradYear && edu.gradMonth ? '' : 'Graduation month and year are required',
    'education.gpa': checkGpa(edu.gpa, edu.gpaScale),
  };
  if (edu.startYear && edu.gradYear && (edu.startYear * 12 + (edu.startMonth || 1)) > (edu.gradYear * 12 + (edu.gradMonth || 1))) {
    e['education.startYear'] = 'Start date must be before graduation';
  }
  return Object.fromEntries(Object.entries(e).filter(([, m]) => m));
}

/** Splits "a, b; c" into ["a","b","c"]. */
export const splitList = (s, seps = /[;,]/) => (s ?? '').split(seps).map(normalizeSpaces).filter(Boolean);
