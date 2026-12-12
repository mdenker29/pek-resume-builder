// Runs AI drafting for the UI: one request for all ready entries, or one entry at a time for redo/follow-ups.
import { useState, useCallback } from 'react';
import { useResume } from '../state/store.jsx';
import { requestDraft, AiError, MESSAGES } from './aiClient.js';
import { toRequestEntry, applyDraftResult, entriesToDraft, canCallAi, recordAiCall } from '../state/drafts.js';

export function useDrafting() {
  const { resume, update } = useResume();
  const [busy, setBusy] = useState(null); // null | 'all' | entryId
  const [error, setError] = useState(null); // { code, message }

  const run = useCallback(async (entries, key) => {
    setError(null);
    if (!entries.length) return false;
    if (!canCallAi(resume)) {
      setError({ code: 'daily', message: MESSAGES.daily });
      return false;
    }
    setBusy(key);
    update((r) => recordAiCall(r));
    try {
      const results = await requestDraft(entries.map(toRequestEntry));
      update((r) => applyDraftResult(r, results));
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
    return entry ? run([entry], entry.id) : Promise.resolve(false);
  }, [run, resume]);

  return { draftAll, redraftEntry, busy, error, clearError: () => setError(null) };
}
