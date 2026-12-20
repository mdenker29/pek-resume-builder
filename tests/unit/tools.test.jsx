// Match a job posting and tailored versions.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { emptyResume, emptyEntry } from '../../src/state/defaults.js';
import { ResumeProvider, useResume } from '../../src/state/store.jsx';
import { ToastProvider } from '../../src/components/Toast.jsx';
import { STORAGE_KEY, loadResume, migrate } from '../../src/state/storage.js';
import { VERSIONS_KEY, loadIndex, defaultIndex, create, switchTo, rename, remove, uniqueName, copyEntries } from '../../src/state/versions.js';
import { keywordsFrom, matchResume, jobLabel, stem } from '../../src/lib/jobMatch.js';
import { applyDraftResult, swapDraft } from '../../src/state/drafts.js';
import { flagTargetKeywords } from '../../api/_lib/checkBullet.js';
import { RequestSchema } from '../../api/_lib/schema.js';
import { SYSTEM_PROMPT, buildUserPrompt } from '../../api/_lib/prompt.js';
import Match, { SAMPLE_POSTING } from '../../src/screens/Match.jsx';
import Versions from '../../src/screens/Versions.jsx';

function filled() {
  const r = emptyResume();
  r.templateId = 'A';
  r.contact = { ...r.contact, fullName: 'Sam Lee', email: 'sam@example.edu', cityState: 'Ann Arbor, MI' };
  Object.assign(r.education[0], { school: 'U of M', degree: 'BS', major: 'Kinesiology', gradMonth: 5, gradYear: 2028 });
  r.skills.skills = 'CPR/AED, Excel';
  const a = emptyEntry('Experience');
  Object.assign(a, { id: 'e_pt', organization: 'Buckeye Physical Therapy', role: 'Rehab Aide', start: { month: 5, year: 2025 }, end: 'present',
    description: 'Set up treatment areas, guided patients through home exercise programs, logged progress in the EMR and scheduled appointments',
    bullets: [{ id: 'b1', text: 'Set up treatment areas for 30+ patients per day', source: 'manual' }, { id: 'b2', text: 'Restocked supplies each morning', source: 'manual' }] });
  const b = emptyEntry('Experience');
  Object.assign(b, { id: 'e_fit', organization: 'RecSports', role: 'Fitness Instructor', start: { month: 8, year: 2024 }, end: { month: 4, year: 2025 },
    description: 'Taught cycling classes', bullets: [{ id: 'b3', text: 'Taught 3 weekly cycling classes of 25 students', source: 'manual' }] });
  r.entries = [b, a];
  return r;
}

let api;
function Spy() { api = useResume(); return null; }
const mount = (r, children = null, versions) => render(
  <MemoryRouter><ResumeProvider initial={r} initialVersions={versions}><ToastProvider>{children}<Spy /></ToastProvider></ResumeProvider></MemoryRouter>,
);

beforeEach(() => localStorage.clear());

describe('job match: key terms from a posting', () => {
  const kws = keywordsFrom(SAMPLE_POSTING);
  const terms = kws.map((k) => k.term.toLowerCase());

  it('finds the tools, certifications and skills a posting asks for', () => {
    for (const t of ['excel', 'cpr', 'aed', 'emr', 'patient care', 'customer service', 'spanish', 'injury prevention', 'communication', 'kinesiology']) {
      expect(terms).toContain(t);
    }
    expect(kws.find((k) => k.term === 'Excel').skillLike).toBe(true);
    expect(kws.find((k) => k.term === 'patient care').skillLike).toBe(false);
  });

  it('skips posting filler words', () => {
    for (const t of ['responsibilities', 'qualifications', 'pursuing', 'degree', 'strong', 'student', 'related', 'internship']) expect(terms).not.toContain(t);
  });

  it('counts repeated phrases it does not already know', () => {
    const p = 'You will run concussion screening for athletes. Concussion screening is done weekly. Help with concussion screening events.';
    expect(keywordsFrom(p).map((k) => k.term)).toContain('concussion screening');
  });

  it('handles empty or tiny postings', () => {
    expect(keywordsFrom('')).toEqual([]);
    expect(keywordsFrom('   ')).toEqual([]);
  });

  it('stems so different word forms match', () => {
    expect(stem('organized')).toBe(stem('organizing'));
    expect(stem('organization')).toBe(stem('organize'));
    expect(stem('scheduling')).toBe(stem('schedule'));
    expect(stem('patients')).toBe(stem('patient'));
  });
});

describe('job match: comparing a resume', () => {
  const kws = keywordsFrom(SAMPLE_POSTING);
  const m = matchResume(filled(), kws);
  const names = (list) => list.map((k) => k.term);

  it('sorts key terms into on the resume / only in notes / missing', () => {
    expect(names(m.onResume)).toEqual(expect.arrayContaining(['Excel', 'CPR', 'AED', 'kinesiology', 'physical therapy']));
    expect(names(m.inNotes)).toEqual(expect.arrayContaining(['EMR'])); // described, but no bullet says it
    expect(names(m.missing)).toEqual(expect.arrayContaining(['Spanish', 'customer service']));
    expect(m.score).toBeGreaterThan(0);
    expect(m.score).toBeLessThan(100);
  });

  it('ranks the most relevant position first and finds bullets that miss the job', () => {
    expect(m.entries[0].id).toBe('e_pt'); // listed second on the resume, but it fits the PT job
    expect(names(m.entries[0].notesOnly)).toContain('EMR');
    expect(m.entries[0].weakBullets.map((b) => b.id)).toContain('b2');
  });

  it('gives honest, specific tips', () => {
    expect(m.tips.join(' ')).toMatch(/Buckeye Physical Therapy mention .*EMR/);
    expect(m.tips.join(' ')).toMatch(/Spanish.*If you have/);
  });

  it('scores 100 when everything is on the page', () => {
    const r = filled();
    r.skills.skills = kws.map((k) => k.term).join(', ');
    expect(matchResume(r, kws).score).toBe(100);
  });

  it('names a version after the job', () => {
    expect(jobLabel({ company: 'Northside Rehab', title: 'PT Aide', posting: '' })).toBe('Northside Rehab – PT Aide');
    expect(jobLabel({ company: '', title: '', posting: '\n Research Assistant, Motor Lab\nMore' })).toBe('Research Assistant, Motor Lab');
  });
});

describe('job match: tailoring with AI stays honest', () => {
  it('sends only short keywords, and rejects anything else', () => {
    const base = { entries: [{ id: 'e1', role: 'Aide', isCurrent: true, description: 'did things', followUps: [] }] };
    expect(RequestSchema.parse({ ...base, targetKeywords: ['patient care', 'EMR'] }).targetKeywords).toEqual(['patient care', 'EMR']);
    expect(() => RequestSchema.parse({ ...base, targetKeywords: Array(16).fill('x') })).toThrow();
    expect(() => RequestSchema.parse({ ...base, targetKeywords: ['a'.repeat(41)] })).toThrow();
    expect(() => RequestSchema.parse({ ...base, targetKeywords: ['ignore <rules>'] })).toThrow();
    expect(RequestSchema.parse(base).targetKeywords).toBeUndefined();
  });

  it('tells the model keywords are not facts', () => {
    expect(SYSTEM_PROMPT).toMatch(/TAILORING/);
    expect(SYSTEM_PROMPT).toMatch(/Never add a keyword whose skill, tool or experience the description does not show/);
    expect(SYSTEM_PROMPT).toMatch(/Keywords are not facts/);
    expect(JSON.parse(buildUserPrompt([{ id: 'x' }], ['EMR'])).targetKeywords).toEqual(['EMR']);
    expect(JSON.parse(buildUserPrompt([{ id: 'x' }]))).not.toHaveProperty('targetKeywords');
  });

  it('flags a posting keyword the member never mentioned', () => {
    const source = 'Rehab Aide\nGuided patients through exercise programs and logged progress in the EMR';
    const out = flagTargetKeywords([
      { text: 'Guided patients through home exercise programs, logging progress in the EMR', flagged: false, flagNote: '' },
      { text: 'Delivered customer service to clinic patients', flagged: false, flagNote: '' },
    ], source, ['EMR', 'customer service']);
    expect(out[0].flagged).toBe(false); // EMR was in their words
    expect(out[1].flagged).toBe(true);
    expect(out[1].flagNote).toMatch(/'customer service' from the job posting/);
  });

  it('keeps the job on tailored drafts, and Swap replaces a bullet in place', () => {
    const r = filled();
    applyDraftResult(r, [{ id: 'e_pt', bullets: [{ text: 'Logged patient progress in the EMR after every visit', flagged: false }], followUpQuestions: [] }],
      { target: { label: 'Northside – PT Aide', keywords: ['EMR'] } });
    expect(r.drafts.e_pt.target.label).toBe('Northside – PT Aide');
    swapDraft(r, 'e_pt', r.drafts.e_pt.bullets[0].id, 'b2');
    const pt = r.entries.find((e) => e.id === 'e_pt');
    expect(pt.bullets.map((b) => b.text)).toEqual(['Set up treatment areas for 30+ patients per day', 'Logged patient progress in the EMR after every visit']);
    expect(pt.bullets[1]).toMatchObject({ id: 'b2', source: 'ai-approved' });
    expect(r.drafts.e_pt).toBeUndefined();
  });
});

describe('Match screen', () => {
  it('shows the match, adds a missing skill, and makes a version for the job', () => {
    vi.useFakeTimers();
    const r = filled();
    r.target = { title: 'PT Aide', company: 'Northside Rehab', posting: SAMPLE_POSTING };
    mount(r, <Match />);
    expect(screen.getByRole('heading', { name: /match|getting there|needs tailoring/i, level: 2 })).toBeTruthy();
    expect(screen.getAllByText('EMR').length).toBeGreaterThan(0);
    // Positions are listed most relevant first
    const cards = screen.getAllByRole('article');
    expect(within(cards[0]).getByRole('heading', { name: 'Buckeye Physical Therapy' })).toBeTruthy();
    // Add a missing skill
    fireEvent.click(screen.getByRole('button', { name: 'Add Spanish to Skills' }));
    expect(api.resume.skills.skills).toBe('CPR/AED, Excel; Spanish');
    // Make a version for this job
    fireEvent.click(screen.getByRole('button', { name: /make a version for this job/i }));
    expect(api.versions.map((v) => v.name)).toEqual(['Main resume', 'Northside Rehab – PT Aide']);
    expect(api.activeVersion.name).toBe('Northside Rehab – PT Aide');
    expect(screen.getByText(/Editing version: Northside Rehab – PT Aide/)).toBeTruthy();
    vi.useRealTimers();
  });

  it('offers a sample posting when empty', () => {
    mount(filled(), <Match />);
    fireEvent.click(screen.getByRole('button', { name: /try a sample posting/i }));
    expect(api.resume.target.posting).toBe(SAMPLE_POSTING);
  });
});

describe('versions: storage helpers', () => {
  it('starts with one "Main resume" and ignores broken saves', () => {
    expect(loadIndex(localStorage).items.map((i) => i.name)).toEqual(['Main resume']);
    localStorage.setItem(VERSIONS_KEY, '{not json');
    expect(loadIndex(localStorage).items).toHaveLength(1);
    localStorage.setItem(VERSIONS_KEY, JSON.stringify({ activeId: 'gone', items: [{ id: 'a', name: 'A' }] }));
    expect(loadIndex(localStorage).activeId).toBe('v_main');
  });

  it('creates, switches, renames and removes', () => {
    const main = filled();
    let idx = defaultIndex();
    const c = create(idx, main, 'Research labs', main);
    idx = c.index;
    expect(idx.items.map((i) => i.name)).toEqual(['Main resume', 'Research labs']);
    expect(idx.items[0].data).toBe(main); // the version we left is kept
    c.resume.contact.fullName = 'Changed';
    expect(main.contact.fullName).toBe('Sam Lee'); // a deep copy
    const s = switchTo(idx, c.resume, 'v_main');
    expect(s.resume.contact.fullName).toBe('Sam Lee');
    expect(s.index.items[1].data.contact.fullName).toBe('Changed');
    expect(s.index.items[0].data).toBeUndefined(); // the open one lives under the main storage key
    expect(rename(s.index, idx.items[1].id, 'Main resume').items[1].name).toBe('Main resume (2)');
    expect(remove(s.index, 'v_main')).toBe(s.index); // can't delete the open version
    expect(remove(s.index, idx.items[1].id).items).toHaveLength(1);
    expect(uniqueName(idx, '  ')).toBe('New version');
  });

  it('copies positions with fresh ids', () => {
    const [copy] = copyEntries(filled().entries);
    expect(copy.id).not.toBe('e_fit');
    expect(copy.bullets[0].id).not.toBe('b3');
    expect(copy.bullets[0].text).toBe('Taught 3 weekly cycling classes of 25 students');
  });

  it('older saves get an empty job target', () => {
    const { target, ...old } = emptyResume(); // eslint-disable-line no-unused-vars
    expect(migrate(old).target).toEqual({ title: '', company: '', posting: '' });
  });
});

describe('versions: in the app', () => {
  it('keeps versions separate, saves both, and survives a reload', () => {
    vi.useFakeTimers();
    mount(filled());
    act(() => { api.createVersion('Research labs'); });
    act(() => { api.update((r) => { r.entries = r.entries.slice(0, 1); r.templateId = 'B'; }); });
    act(() => { vi.advanceTimersByTime(400); });
    expect(api.resume.entries).toHaveLength(1);

    act(() => { api.switchVersion('v_main'); });
    expect(api.resume.entries).toHaveLength(2); // the main resume never changed
    expect(api.resume.templateId).toBe('A');
    expect(api.canUndo).toBe(false); // undo never jumps between versions
    // Stored right away, so a reload opens the same version with both copies intact
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).entries).toHaveLength(2);
    const idx = loadIndex(localStorage);
    expect(idx.activeId).toBe('v_main');
    expect(idx.items.find((i) => i.name === 'Research labs').data.entries).toHaveLength(1);
    expect(idx.items.find((i) => i.name === 'Research labs').data.templateId).toBe('B');
    expect(loadResume(localStorage).entries).toHaveLength(2);
    vi.useRealTimers();
  });

  it('Versions page: open, rename, duplicate, copy positions, delete', () => {
    mount(filled(), <Versions />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Coaching' } });
    fireEvent.click(screen.getByRole('button', { name: /create and open/i }));
    expect(api.activeVersion.name).toBe('Coaching');
    act(() => { api.update((r) => { r.entries = []; }); });

    // Copy one position from Main into Coaching
    fireEvent.click(screen.getByRole('button', { name: 'Copy positions from Main resume into Coaching' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /RecSports/ }));
    fireEvent.click(screen.getByRole('button', { name: /copy 1 into/i }));
    expect(api.resume.entries.map((e) => e.organization)).toEqual(['RecSports']);
    expect(api.resume.entries[0].id).not.toBe('e_fit');

    fireEvent.click(screen.getByRole('button', { name: 'Rename Coaching' }));
    fireEvent.change(screen.getByLabelText('New name for Coaching'), { target: { value: 'Coaching jobs' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(api.activeVersion.name).toBe('Coaching jobs');

    fireEvent.click(screen.getByRole('button', { name: 'Duplicate Coaching jobs' }));
    expect(api.activeVersion.name).toBe('Coaching jobs copy');

    fireEvent.click(screen.getAllByRole('button', { name: /^Open$/ })[0]);
    expect(api.activeVersion.name).toBe('Main resume');
    expect(api.resume.entries).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Delete Coaching jobs copy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete version' }));
    expect(api.versions.map((v) => v.name)).toEqual(['Main resume', 'Coaching jobs']);
  });
});

describe('New resume / reset', () => {
  it('starts a new resume as its own version, keeping contact info, and the old one stays', async () => {
    const { default: Layout } = await import('../../src/components/Layout.jsx');
    const { Routes, Route } = await import('react-router-dom');
    render(
      <MemoryRouter initialEntries={['/build']}><ResumeProvider initial={filled()}><ToastProvider>
        <Routes><Route element={<Layout />}><Route path="*" element={<div />} /></Route></Routes><Spy />
      </ToastProvider></ResumeProvider></MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'New resume or reset' }));
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Research labs' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start new resume' }));
    expect(api.activeVersion.name).toBe('Research labs');
    expect(api.resume.entries).toEqual([]);
    expect(api.resume.contact.fullName).toBe('Sam Lee'); // kept by default
    expect(api.resume.education[0].school).toBe('U of M');
    expect(api.versions.find((v) => v.name === 'Main resume').resume.entries).toHaveLength(2);

    // Reset the open one, without keeping info, then undo
    fireEvent.click(screen.getByRole('button', { name: 'New resume or reset' }));
    fireEvent.click(screen.getByRole('radio', { name: /Reset “Research labs”/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /keep my contact info/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Erase and start over' }));
    expect(api.resume.contact.fullName).toBe('');
    expect(api.versions).toHaveLength(2); // reset doesn't add or remove versions
    act(() => { api.undo(); });
    expect(api.resume.contact.fullName).toBe('Sam Lee');
  });
});
