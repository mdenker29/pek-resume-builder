// App-wide resume state. `update(fn)` gets a copy to change, so components never mutate shared state.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { loadResume, saveResume } from './storage.js';

const ResumeContext = createContext(null);
const SAVE_DELAY_MS = 300;

export function ResumeProvider({ children, initial }) {
  const [resume, setResume] = useState(() => initial ?? loadResume());
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'saving' | 'error'
  const latest = useRef(resume);
  const timer = useRef(null);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
    setSaveStatus(saveResume(latest.current) ? 'saved' : 'error');
  }, []);

  useEffect(() => {
    latest.current = resume;
    setSaveStatus('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  }, [resume, flush]);

  // Save immediately if the tab is hidden or closed mid-debounce, so a refresh never loses work.
  useEffect(() => {
    const onHide = () => timer.current && flush();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [flush]);

  const update = useCallback((fn) => {
    setResume((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
  }, []);

  return (
    <ResumeContext.Provider value={{ resume, update, saveStatus, replace: setResume }}>
      {children}
    </ResumeContext.Provider>
  );
}

export function useResume() {
  const ctx = useContext(ResumeContext);
  if (!ctx) throw new Error('useResume must be used inside <ResumeProvider>');
  return ctx;
}
