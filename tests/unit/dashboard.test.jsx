// Dashboard features: undo/redo, backup files, resume score, approve-all, duplicate/delete with undo.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { emptyResume } from '../../src/state/defaults.js';
import { addEntry } from '../../src/state/entries.js';
import { ResumeProvider, useResume } from '../../src/state/store.jsx';
import { ToastProvider } from '../../src/components/Toast.jsx';
import { toBackupFile, fromBackupFile } from '../../src/state/storage.js';
import { resumeScore } from '../../src/lib/progress.js';
import { applyDraftResult, approveAllUnflagged, unflaggedCount } from '../../src/state/drafts.js';
import { backupFileName } from '../../src/components/MoreMenu.jsx';
import EntryCard from '../../src/components/EntryCard.jsx';

function filled() {
  const r = emptyResume();
  r.templateId = 'A';
  r.contact = { ...r.contact, fullName: 'Sam Lee', email: 'sam@umich.edu', cityState: 'Ann Arbor, MI' };
  Object.assign(r.education[0], { school: 'U of M', degree: 'BS', major: 'Kinesiology', gradMonth: 5, gradYear: 2028 });
  return r;
}

let api;
function Spy() { api = useResume(); return null; }
const mount = (r, children = null) => render(
  <MemoryRouter><ResumeProvider initial={r}><ToastProvider>{children}<Spy /></ToastProvider></ResumeProvider></MemoryRouter>,
);

describe('undo / redo', () => {
  it('undoes and redoes changes; typing bursts undo as one step', () => {
    vi.useFakeTimers();
    mount(filled(), <input aria-label="name" />);
    act(() => { screen.getByLabelText('name').focus(); }); // typing in a field
    act(() => { api.update((r) => { r.contact.fullName = 'S'; }); });
    act(() => { api.update((r) => { r.contact.fullName = 'Sa'; }); }); // same burst
    act(() => { screen.getByLabelText('name').blur(); });
    act(() => { api.update((r) => { r.contact.email = 'new@umich.edu'; }); }); // a click-type change: its own step
    expect(api.canUndo).toBe(true);
    act(() => { api.undo(); });
    expect(api.resume.contact.email).toBe('sam@umich.edu');
    expect(api.resume.contact.fullName).toBe('Sa');
    act(() => { api.undo(); });
    expect(api.resume.contact.fullName).toBe('Sam Lee'); // both keystrokes undone together
    expect(api.canUndo).toBe(false);
    act(() => { api.redo(); api.redo(); });
    expect(api.resume.contact.email).toBe('new@umich.edu');
    vi.useRealTimers();
  });
});

describe('backup files', () => {
  it('round-trips a resume and rejects other files', () => {
    const r = filled();
    addEntry(r, 'Experience');
    const back = fromBackupFile(toBackupFile(r));
    expect(back.contact.fullName).toBe('Sam Lee');
    expect(back.entries).toHaveLength(1);
    expect(() => fromBackupFile('not json')).toThrow(/isn't a resume backup/);
    expect(() => fromBackupFile('{"hello":1}')).toThrow(/from this site/);
    expect(() => fromBackupFile(JSON.stringify({ app: 'pek-resume-builder', schemaVersion: 99 }))).toThrow(/newer version/);
    expect(backupFileName('Sam Lee')).toBe('Sam_Lee_Resume_backup.json');
  });
});

describe('resume score', () => {
  it('rises as the resume gets complete and bullets get stronger, with specific tips', () => {
    const empty = resumeScore(emptyResume());
    expect(empty.score).toBeLessThan(20);
    const r = filled();
    r.skills.skills = 'Excel';
    addEntry(r, 'Experience'); addEntry(r, 'Leadership');
    r.entries[0].organization = 'Campus Rec';
    r.entries[0].bullets = [{ id: 'a', text: 'Helped my team with stuff', source: 'manual' }];
    r.entries[1].bullets = [{ id: 'b', text: 'Organized 12 study sessions', source: 'manual' }, { id: 'c', text: 'Built a study guide', source: 'manual' }];
    const weak = resumeScore(r);
    const tips = weak.tips.map((t) => t.text).join(' | ');
    expect(tips).toMatch(/stronger verb than "helped"/);
    expect(tips).toMatch(/Drop "I", "my"/);
    expect(tips).toMatch(/Give Campus Rec at least 2 bullets/);
    r.entries[0].bullets = [{ id: 'a', text: 'Coached 12 clients weekly', source: 'manual' }, { id: 'd', text: 'Planned 3 group classes', source: 'manual' }];
    const strong = resumeScore(r);
    expect(strong.score).toBeGreaterThan(weak.score);
    expect(strong.score).toBe(100);
    expect(strong.label).toBe('Strong');
  });
});

describe('approve all unflagged', () => {
  it('approves only bullets that were not flagged', () => {
    const r = filled();
    const id = addEntry(r, 'Experience');
    applyDraftResult(r, [{ id, bullets: [
      { text: 'Coach 12 clients', flagged: false, flagNote: '', styleNotes: [] },
      { text: 'Lead the gym staff', flagged: true, flagNote: "added 'Lead'", styleNotes: [] },
      { text: 'Plan group classes', flagged: false, flagNote: '', styleNotes: [] },
    ], followUpQuestions: [] }]);
    expect(unflaggedCount(r)).toBe(2);
    expect(approveAllUnflagged(r)).toBe(2);
    expect(r.entries[0].bullets.map((b) => b.text)).toEqual(['Coach 12 clients', 'Plan group classes']);
    expect(r.drafts[id].bullets.map((b) => b.text)).toEqual(['Lead the gym staff']); // still waiting for a person
  });
});

describe('entry card duplicate and delete', () => {
  function Cards() {
    const { resume } = useResume();
    return <ol>{resume.entries.map((e, i) => <EntryCard key={e.id} entry={e} index={i} count={resume.entries.length} open={false} onToggle={() => {}} />)}</ol>;
  }
  it('duplicates with fresh ids, and delete can be undone from the toast', () => {
    const r = filled();
    addEntry(r, 'Experience');
    Object.assign(r.entries[0], { organization: 'Campus Rec', role: 'Trainer', bullets: [{ id: 'b1', text: 'Coach clients', source: 'manual' }] });
    mount(r, <Cards />);
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate Campus Rec' }));
    expect(api.resume.entries).toHaveLength(2);
    expect(api.resume.entries[1].id).not.toBe(api.resume.entries[0].id);
    expect(api.resume.entries[1].bullets[0].id).not.toBe('b1');
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete Campus Rec' })[0]);
    expect(api.resume.entries).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(api.resume.entries).toHaveLength(2);
  });
});
