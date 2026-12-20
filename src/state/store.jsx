// App-wide resume state. `update(fn)` gets a copy to change, so components never mutate shared state.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { loadResume, saveResume } from './storage.js';
import * as V from './versions.js';

const ResumeContext = createContext(null);
const SAVE_DELAY_MS = 300;
const HISTORY_LIMIT = 100;
const GROUP_MS = 800; // keystrokes closer together than this undo as one step
const isTyping = () => {
  const el = typeof document !== 'undefined' ? document.activeElement : null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA)$/.test(el.tagName));
};

export function ResumeProvider({ children, initial, initialVersions }) {
  const [resume, setResume] = useState(() => initial ?? loadResume());
  const [versionIndex, setVersionIndex] = useState(() => initialVersions ?? V.loadIndex());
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
  const touched = useRef(false); // the open version changed since it was opened (for "last edited")
  const [, setHistoryTick] = useState(0);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
    setSaveStatus(saveResume(latest.current) ? 'saved' : 'error');
  }, []);

  useEffect(() => {
    if (prev.current !== resume) {
      if (!travelling.current) {
        touched.current = true;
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
  // ----- versions -----
  const persistIndex = useCallback((index) => { setVersionIndex(index); V.saveIndex(index); }, []);

  /** Loads another resume without an undo step: undo never jumps between versions. */
  const loadFresh = useCallback((next) => {
    clearTimeout(timer.current);
    timer.current = null;
    saveResume(next); // written now, together with the version list, so closing the tab can't mix them up
    past.current = []; future.current = [];
    travelling.current = true;
    lastPush.current = 0;
    latest.current = next;
    setResume(next);
    setHistoryTick((t) => t + 1);
  }, []);

  const stamp = (index) => ({ ...index, items: index.items.map((i) => (i.id === index.activeId && touched.current ? { ...i, updatedAt: new Date().toISOString() } : i)) });

  const switchVersion = useCallback((id) => {
    const res = V.switchTo(stamp(versionIndex), latest.current, id);
    if (!res) return false;
    touched.current = false;
    persistIndex(res.index);
    loadFresh(res.resume ?? latest.current);
    return true;
  }, [versionIndex, persistIndex, loadFresh]);

  /** source: a version id (default: the open one), or a resume object to start from (e.g. a blank one). */
  const createVersion = useCallback((name, sourceId) => {
    const source = sourceId && typeof sourceId === 'object' ? sourceId
      : !sourceId || sourceId === versionIndex.activeId ? latest.current : versionIndex.items.find((i) => i.id === sourceId)?.data;
    if (!source) return null;
    const res = V.create(stamp(versionIndex), latest.current, name, source);
    if (!res) return null;
    touched.current = false;
    persistIndex(res.index);
    loadFresh(res.resume);
    return res.index.activeId;
  }, [versionIndex, persistIndex, loadFresh]);

  const renameVersion = useCallback((id, name) => persistIndex(V.rename(versionIndex, id, name)), [versionIndex, persistIndex]);
  const deleteVersion = useCallback((id) => persistIndex(V.remove(versionIndex, id)), [versionIndex, persistIndex]);

  // Every version with its resume (the open one is the live resume), for the switcher and the Versions page
  const versions = versionIndex.items.map((i) => ({
    id: i.id, name: i.name, createdAt: i.createdAt, updatedAt: i.id === versionIndex.activeId && touched.current ? null : i.updatedAt,
    active: i.id === versionIndex.activeId, resume: i.id === versionIndex.activeId ? resume : i.data,
  }));
  const activeVersion = versions.find((v) => v.active);

  const canUndo = past.current.length > 0;
  const canRedo = future.current.length > 0;

  return (
    <ResumeContext.Provider value={{ resume, update, saveStatus, replace: setResume, undo, redo, canUndo, canRedo,
      versions, activeVersion, switchVersion, createVersion, renameVersion, deleteVersion }}>
      {children}
    </ResumeContext.Provider>
  );
}

export function useResume() {
  const ctx = useContext(ResumeContext);
  if (!ctx) throw new Error('useResume must be used inside <ResumeProvider>');
  return ctx;
}
