// AI drafts live in resume.drafts, never in entry.bullets. Templates only print entry.bullets, so nothing the
// AI wrote reaches the resume until the member approves (or edits) it here (SPEC.md §4).
import { newId } from './defaults.js';
import { compareDates, todayAsDate } from '../lib/dates.js';

export const CLIENT_DAILY_CAP = 20;
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const findEntry = (r, id) => r.entries.find((e) => e.id === id);

export const isCurrent = (e, today = todayAsDate()) =>
  e.end === 'present' || (e.end?.year ? compareDates(e.end, today) >= 0 : false);

/** Exactly what is sent to the AI for one entry: no name, contact info, organization, dates or location. */
export function toRequestEntry(e) {
  return {
    id: e.id,
    role: (e.role ?? '').slice(0, 120),
    isCurrent: isCurrent(e),
    description: e.description.trim().slice(0, 1200),
    followUps: (e.followUps ?? []).slice(-4).map((f) => ({ q: f.question.slice(0, 300), a: f.answer.slice(0, 300) })),
  };
}

/** Entries the "Draft my bullets" button will send: have a description and nothing waiting for review. */
export const entriesToDraft = (r) => r.entries.filter((e) => e.description.trim() && !hasPending(r, e.id)).slice(0, 15);

export const hasPending = (r, id) => {
  const d = r.drafts?.[id];
  return !!d && (d.bullets.length > 0 || d.questions.length > 0);
};

export function pendingStats(r) {
  let pending = 0, flagged = 0, questions = 0;
  for (const d of Object.values(r.drafts ?? {})) {
    pending += d.bullets.length;
    flagged += d.bullets.filter((b) => b.flagged).length;
    questions += d.questions.length;
  }
  const approved = r.entries.reduce((n, e) => n + e.bullets.filter((b) => b.source !== 'manual').length, 0);
  return { pending, flagged, questions, approved };
}

/** Stores the server's results as drafts (replacing older pending drafts for those entries). */
/** meta.target: { label, keywords } when drafted for a job posting, so Redo keeps tailoring for it. */
export function applyDraftResult(r, results, meta = {}) {
  r.drafts = r.drafts ?? {};
  for (const res of results) {
    const entry = findEntry(r, res.id);
    if (!entry) continue;
    const already = new Set(entry.bullets.map((b) => norm(b.text)));
    r.drafts[res.id] = {
      draftedAt: new Date().toISOString(),
      bullets: res.bullets
        .filter((b) => !already.has(norm(b.text))) // don't re-suggest something already on the resume
        .map((b) => ({ id: newId('d'), text: b.text, flagged: !!b.flagged, flagNote: b.flagNote ?? '', styleNotes: b.styleNotes ?? [] })),
      questions: (res.followUpQuestions ?? []).map((q) => ({ id: newId('q'), q })),
      ...(meta.target?.keywords?.length ? { target: meta.target } : {}),
    };
  }
}

function cleanup(r, entryId) {
  if (!hasPending(r, entryId)) delete r.drafts[entryId];
}

/** Approve: copy the draft onto the resume. text lets the member edit before approving. */
export function approveDraft(r, entryId, draftId, editedText) {
  const d = r.drafts?.[entryId];
  const b = d?.bullets.find((x) => x.id === draftId);
  if (!b) return;
  const text = (editedText ?? b.text).trim();
  if (text) findEntry(r, entryId).bullets.push({ id: newId('b'), text, source: editedText != null && editedText.trim() !== b.text ? 'ai-edited' : 'ai-approved' });
  d.bullets = d.bullets.filter((x) => x.id !== draftId);
  cleanup(r, entryId);
}

/** Swap: the draft takes the place of an existing bullet (same position on the resume). */
export function swapDraft(r, entryId, draftId, bulletId) {
  const d = r.drafts?.[entryId];
  const b = d?.bullets.find((x) => x.id === draftId);
  const entry = findEntry(r, entryId);
  const old = entry?.bullets.find((x) => x.id === bulletId);
  if (!b || !old) return;
  old.text = b.text.trim();
  old.source = 'ai-approved';
  d.bullets = d.bullets.filter((x) => x.id !== draftId);
  cleanup(r, entryId);
}

export function rejectDraft(r, entryId, draftId) {
  const d = r.drafts?.[entryId];
  if (!d) return;
  d.bullets = d.bullets.filter((x) => x.id !== draftId);
  cleanup(r, entryId);
}

/** Saves the member's answer as a fact for that entry; the caller then redrafts just that entry. */
export function answerQuestion(r, entryId, questionId, answer) {
  const d = r.drafts?.[entryId];
  const q = d?.questions.find((x) => x.id === questionId);
  if (!q || !answer.trim()) return;
  const entry = findEntry(r, entryId);
  entry.followUps = [...(entry.followUps ?? []), { question: q.q, answer: answer.trim() }];
  d.questions = d.questions.filter((x) => x.id !== questionId);
}

export function dismissQuestion(r, entryId, questionId) {
  const d = r.drafts?.[entryId];
  if (!d) return;
  d.questions = d.questions.filter((x) => x.id !== questionId);
  cleanup(r, entryId);
}

const todayKey = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
export const aiCallsToday = (r) => (r.aiUsage?.date === todayKey() ? r.aiUsage.calls : 0);
export const canCallAi = (r) => aiCallsToday(r) < CLIENT_DAILY_CAP;
export function recordAiCall(r) {
  r.aiUsage = { date: todayKey(), calls: aiCallsToday(r) + 1 };
}

/** Approves every suggestion that wasn't flagged. Flagged ones still need a person to read the note. Returns how many. */
export function approveAllUnflagged(r) {
  let n = 0;
  for (const [entryId, d] of Object.entries(r.drafts ?? {})) {
    for (const b of d.bullets.filter((x) => !x.flagged)) { approveDraft(r, entryId, b.id); n++; }
  }
  return n;
}
export const unflaggedCount = (r) => Object.values(r.drafts ?? {}).reduce((n, d) => n + d.bullets.filter((b) => !b.flagged).length, 0);
