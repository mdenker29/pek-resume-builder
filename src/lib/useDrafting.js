// Runs AI drafting for the UI: one request for all ready entries, or one entry at a time for redo/follow-ups.
import { useState, useCallback } from 'react';
import { useResume } from '../state/store.jsx';
import { requestDraft, AiError, MESSAGES } from './aiClient.js';
import { toRequestEntry, applyDraftResult, entriesToDraft, canCallAi, recordAiCall } from '../state/drafts.js';

export function useDrafting() {
  const { resume, update } = useResume();
  const [busy, setBusy] = useState(null); // null | 'all' | entryId
  const [error, setError] = useState(null); // { code, message }

  const run = useCallback(async (entries, key, target) => {
    setError(null);
    if (!entries.length) return false;
    if (!canCallAi(resume)) {
      setError({ code: 'daily', message: MESSAGES.daily });
      return false;
    }
    setBusy(key);
    update((r) => recordAiCall(r));
    try {
      const results = await requestDraft(entries.map(toRequestEntry), { targetKeywords: target?.keywords });
      update((r) => applyDraftResult(r, results, { target }));
      return true;
    } catch (e) {
      setError(e instanceof AiError ? { code: e.code, message: e.message } : { code: 'unknown', message: MESSAGES.unknown });
      return false;
    } finally {
      setBusy(null);
    }
  }, [resume, update]);

  const draftAll = useCallback(() => run(entriesToDraft(resume), 'all'), [run, resume]);
  const redraftEntry = useCallback((entryOrId) => {
    const entry = typeof entryOrId === 'string' ? resume.entries.find((e) => e.id === entryOrId) : entryOrId;
    // A draft made for a job posting keeps tailoring for it on Redo
    return entry ? run([entry], entry.id, resume.drafts?.[entry.id]?.target) : Promise.resolve(false);
  }, [run, resume]);
  /** Redraft one position for a job: target = { label, keywords } (keywords only; the posting never leaves the browser). */
  const tailorEntry = useCallback((entry, target) => run([entry], entry.id, target), [run]);

  return { draftAll, redraftEntry, tailorEntry, busy, error, clearError: () => setError(null) };
}
