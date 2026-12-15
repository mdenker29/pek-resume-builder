// Talks to /api/draft. Turns every failure into a friendly message; the manual editor always keeps working.
export const MESSAGES = {
  busy: 'AI is busy — try again in a minute.',
  daily: 'AI drafting is back tomorrow, you can still write bullets by hand.',
  visitor_minute: 'Slow down a sec — try again in a minute.',
  passcode: 'Enter your chapter passcode to use AI drafting.',
  not_configured: "AI drafting isn't set up yet. You can still write bullets by hand.",
  bad_output: 'The AI sent back something garbled. Try again, or write bullets by hand.',
  invalid: 'Each description must be 1–1,200 characters, up to 15 entries at a time.',
  network: "Couldn't reach the AI. Check your connection and try again.",
  unknown: 'Something went wrong with AI drafting. You can still write bullets by hand.',
};

export class AiError extends Error {
  constructor(code, message) { super(message ?? MESSAGES[code] ?? MESSAGES.unknown); this.code = code; }
}

const PASSCODE_KEY = 'pek-passcode';
export const getPasscode = () => { try { return localStorage.getItem(PASSCODE_KEY) ?? ''; } catch { return ''; } };
export const setPasscode = (p) => { try { localStorage.setItem(PASSCODE_KEY, p); } catch { /* ignore */ } };

/** entries: array from toRequestEntry(). Resolves to [{ id, bullets, followUpQuestions }]. */
export async function requestDraft(entries, { fetchImpl = fetch, targetKeywords } = {}) {
  let res;
  try {
    res = await fetchImpl('/api/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries, ...(targetKeywords?.length ? { targetKeywords: targetKeywords.slice(0, 15) } : {}), ...(getPasscode() ? { passcode: getPasscode() } : {}) }),
    });
  } catch {
    throw new AiError('network');
  }
  let body = {};
  try { body = await res.json(); } catch { /* non-JSON error page */ }
  if (res.ok && Array.isArray(body.entries)) return body.entries;
  const code = body.code && MESSAGES[body.code] ? body.code : res.status === 429 ? 'busy' : 'unknown';
  throw new AiError(code, MESSAGES[code]);
}
