// App-wide resume state. `update(fn)` gets a copy to change, so components never mutate shared state.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { loadResume, saveResume } from './storage.js';

const ResumeContext = createContext(null);
const SAVE_DELAY_MS = 300;
const HISTORY_LIMIT = 100;
const GROUP_MS = 800; // keystrokes closer together than this undo as one step
const isTyping = () => {
  const el = typeof document !== 'undefined' ? document.activeElement : null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA)$/.test(el.tagName));
};

export function ResumeProvider({ children, initial }) {
  const [resume, setResume] = useState(() => initial ?? loadResume());
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'saving' | 'error'
  const latest = useRef(resume);
  const timer = useRef(null);
  // Undo / redo. History is tracked after each commit (not inside state updaters, which React may run twice).
  const past = useRef([]);
  const future = useRef([]);
  const prev = useRef(resume);
  const lastPush = useRef(0);
  const lastTyping = useRef(false);
  const travelling = useRef(false);
  const [, setHistoryTick] = useState(0);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
    setSaveStatus(saveResume(latest.current) ? 'saved' : 'error');
  }, []);

  useEffect(() => {
    if (prev.current !== resume) {
      if (!travelling.current) {
        const now = Date.now();
        const typing = isTyping();
        // Clicks (add, delete, approve…) are always their own step; a burst of typing in one field is one step.
        const sameBurst = typing && lastTyping.current && now - lastPush.current <= GROUP_MS;
        if (!sameBurst || past.current.length === 0) {
          past.current = [...past.current.slice(-(HISTORY_LIMIT - 1)), prev.current];
        }
        lastPush.current = now;
        lastTyping.current = typing;
        future.current = [];
        setHistoryTick((t) => t + 1);
      }
      travelling.current = false;
      prev.current = resume;
    }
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

  const undo = useCallback(() => {
    if (!past.current.length) return false;
    const target = past.current[past.current.length - 1];
    past.current = past.current.slice(0, -1);
    future.current = [...future.current, prev.current];
    travelling.current = true;
    lastPush.current = 0;
    setResume(target);
    setHistoryTick((t) => t + 1);
    return true;
  }, []);
  const redo = useCallback(() => {
    if (!future.current.length) return false;
    const target = future.current[future.current.length - 1];
    future.current = future.current.slice(0, -1);
    past.current = [...past.current, prev.current];
    travelling.current = true;
    lastPush.current = 0;
    setResume(target);
    setHistoryTick((t) => t + 1);
    return true;
  }, []);
  const canUndo = past.current.length > 0;
  const canRedo = future.current.length > 0;

  return (
    <ResumeContext.Provider value={{ resume, update, saveStatus, replace: setResume, undo, redo, canUndo, canRedo }}>
      {children}
    </ResumeContext.Provider>
  );
}

export function useResume() {
  const ctx = useContext(ResumeContext);
  if (!ctx) throw new Error('useResume must be used inside <ResumeProvider>');
  return ctx;
}
