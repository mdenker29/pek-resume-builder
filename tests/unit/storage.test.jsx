import { describe, it, expect } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { loadResume, saveResume, STORAGE_KEY, BACKUP_KEY } from '../../src/state/storage.js';
import { emptyResume } from '../../src/state/defaults.js';
import { ResumeProvider, useResume } from '../../src/state/store.jsx';

describe('saving in the browser', () => {
  it('round-trips a resume', () => {
    const r = emptyResume();
    r.contact.fullName = 'Sam Lee';
    saveResume(r);
    expect(loadResume().contact.fullName).toBe('Sam Lee');
  });
  it('starts fresh (and keeps a backup) when the save is corrupt', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(loadResume().contact.fullName).toBe('');
    expect(localStorage.getItem(BACKUP_KEY)).toBe('{not json');
  });
  it('fills in fields missing from an older save', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, contact: { fullName: 'Old' } }));
    const r = loadResume();
    expect(r.contact.fullName).toBe('Old');
    expect(r.contact.email).toBe('');
    expect(r.education).toHaveLength(1);
    expect(r.entries).toEqual([]);
    expect(r.options.showInterests).toBe(true);
  });
  it('survives a "refresh": edits are flushed when the page hides', () => {
    function Editor() {
      const { resume, update } = useResume();
      return <button onClick={() => update((r) => { r.contact.fullName = 'Typed'; })}>{resume.contact.fullName || 'empty'}</button>;
    }
    const { unmount } = render(<ResumeProvider><Editor /></ResumeProvider>);
    act(() => screen.getByRole('button').click());
    act(() => window.dispatchEvent(new Event('pagehide'))); // before the debounce fires
    unmount();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).contact.fullName).toBe('Typed');
    render(<ResumeProvider><Editor /></ResumeProvider>); // "reloaded" app
    expect(screen.getByRole('button')).toHaveTextContent('Typed');
  });
});
