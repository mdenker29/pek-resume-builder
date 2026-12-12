import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { emptyResume } from '../../src/state/defaults.js';
import { addEntry } from '../../src/state/entries.js';
import { applyDraftResult, approveDraft, rejectDraft, answerQuestion, toRequestEntry, entriesToDraft, pendingStats, canCallAi, recordAiCall, CLIENT_DAILY_CAP } from '../../src/state/drafts.js';
import { requestDraft, AiError, MESSAGES } from '../../src/lib/aiClient.js';
import Resume from '../../src/templates/Resume.jsx';
import { ResumeProvider, useResume } from '../../src/state/store.jsx';
import { ToastProvider } from '../../src/components/Toast.jsx';
import DraftCard from '../../src/components/DraftCard.jsx';

function base() {
  const r = emptyResume();
  r.contact = { ...r.contact, fullName: 'Sam Lee', email: 'sam@umich.edu', phone: '(555) 201-7788', cityState: 'Ann Arbor, MI', linkedin: 'linkedin.com/in/samlee' };
  addEntry(r, 'Leadership');
  Object.assign(r.entries[0], { organization: 'Phi Epsilon Kappa', role: 'Scholarship Chair', location: 'Ann Arbor, MI', start: { month: 1, year: 2026 }, end: 'present',
    description: 'I organized weekly study sessions. Usually 15 people came.' });
  return r;
}
const result = (id) => [{ id, bullets: [
  { text: 'Organize weekly study sessions for 15 chapter members', flagged: false, flagNote: '', styleNotes: [] },
  { text: 'Lead review sessions before midterms', flagged: true, flagNote: "added 'Lead', which goes beyond what you wrote; ok?", styleNotes: [] },
  { text: 'Coordinate study materials for members', flagged: false, flagNote: '', styleNotes: [] },
], followUpQuestions: ['Did grades improve?'] }];

describe('only the allowed fields are sent to the AI', () => {
  it('toRequestEntry has no name, contact, organization, dates or location', () => {
    const r = base();
    const sent = JSON.stringify(toRequestEntry(r.entries[0]));
    expect(Object.keys(toRequestEntry(r.entries[0])).sort()).toEqual(['description', 'followUps', 'id', 'isCurrent', 'role']);
    for (const s of ['Sam Lee', 'sam@umich.edu', '201-7788', 'Phi Epsilon Kappa', 'Ann Arbor', '2026']) expect(sent).not.toContain(s);
    expect(toRequestEntry(r.entries[0]).isCurrent).toBe(true);
  });
});

describe('nothing unapproved reaches the resume', () => {
  it('drafts never render; approve adds, edit adds the edited text, reject removes', () => {
    const r = base();
    const id = r.entries[0].id;
    applyDraftResult(r, result(id));
    const html = () => render(<Resume resume={r} templateId="A" />).container.textContent;
    expect(html()).not.toContain('Organize weekly study sessions');
    expect(html()).not.toContain('Lead review sessions');

    const [d1, d2, d3] = r.drafts[id].bullets;
    approveDraft(r, id, d1.id);
    approveDraft(r, id, d2.id, 'Run review sessions before midterms');
    rejectDraft(r, id, d3.id);
    expect(r.entries[0].bullets.map((b) => [b.text, b.source])).toEqual([
      ['Organize weekly study sessions for 15 chapter members', 'ai-approved'],
      ['Run review sessions before midterms', 'ai-edited'],
    ]);
    const text = html();
    expect(text).toContain('Organize weekly study sessions');
    expect(text).toContain('Run review sessions');
    expect(text).not.toContain('Lead review sessions');
    expect(text).not.toContain('Coordinate study materials');
    expect(r.drafts[id].questions).toHaveLength(1); // question still pending
  });

  it('answering a follow-up stores it as a fact for the next draft', () => {
    const r = base();
    const id = r.entries[0].id;
    applyDraftResult(r, result(id));
    answerQuestion(r, id, r.drafts[id].questions[0].id, 'Chapter GPA went from 3.1 to 3.4');
    expect(r.entries[0].followUps).toEqual([{ question: 'Did grades improve?', answer: 'Chapter GPA went from 3.1 to 3.4' }]);
    expect(toRequestEntry(r.entries[0]).followUps).toEqual([{ q: 'Did grades improve?', a: 'Chapter GPA went from 3.1 to 3.4' }]);
  });

  it('does not re-suggest a bullet already on the resume; batch skips entries with pending drafts', () => {
    const r = base();
    const id = r.entries[0].id;
    r.entries[0].bullets.push({ id: 'b1', text: 'Organize weekly study sessions for 15 chapter members', source: 'manual' });
    applyDraftResult(r, result(id));
    expect(r.drafts[id].bullets).toHaveLength(2);
    expect(entriesToDraft(r)).toHaveLength(0);
    expect(pendingStats(r)).toMatchObject({ pending: 2, flagged: 1, questions: 1 });
  });
});

describe('daily cap and error messages', () => {
  it('stops at the per-browser daily cap', () => {
    const r = base();
    for (let i = 0; i < CLIENT_DAILY_CAP; i++) recordAiCall(r);
    expect(canCallAi(r)).toBe(false);
    r.aiUsage.date = '2000-01-01'; // a new day resets it
    expect(canCallAi(r)).toBe(true);
  });
  it.each([
    [{ status: 429, body: { code: 'busy' } }, 'AI is busy — try again in a minute.'],
    [{ status: 429, body: { code: 'daily' } }, 'AI drafting is back tomorrow, you can still write bullets by hand.'],
    [{ status: 429, body: {} }, MESSAGES.busy],
    [{ status: 502, body: { code: 'bad_output' } }, MESSAGES.bad_output],
    [{ status: 500, body: {} }, MESSAGES.unknown],
  ])('maps %j to the right message', async ({ status, body }, msg) => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status, json: async () => body }));
    await expect(requestDraft([], { fetchImpl })).rejects.toThrow(msg);
  });
  it('network failure gives a friendly error', async () => {
    await expect(requestDraft([], { fetchImpl: async () => { throw new Error('offline'); } })).rejects.toBeInstanceOf(AiError);
  });
});

describe('review card (UI)', () => {
  it('Approve / Edit / Reject buttons do exactly that, and flags show their note', () => {
    const r = base();
    const id = r.entries[0].id;
    applyDraftResult(r, result(id));
    let latest;
    function Harness() {
      const { resume } = useResume();
      latest = resume;
      const e = resume.entries[0];
      return <DraftCard entry={e} draft={resume.drafts[id] ?? null} onRedo={() => {}} busy={false} />;
    }
    render(<MemoryRouter><ResumeProvider initial={r}><ToastProvider><Harness /></ToastProvider></ResumeProvider></MemoryRouter>);
    expect(screen.getByText(/Check this:/).parentElement).toHaveTextContent("added 'Lead'");
    fireEvent.click(screen.getByRole('button', { name: 'Approve bullet 1' }));
    expect(latest.entries[0].bullets.map((b) => b.text)).toEqual(['Organize weekly study sessions for 15 chapter members']);
    fireEvent.click(screen.getByRole('button', { name: 'Reject bullet 1' })); // the flagged one is now first
    fireEvent.click(screen.getByRole('button', { name: 'Edit bullet 1' }));
    const box = screen.getByLabelText('Edit suggested bullet 1');
    fireEvent.change(box, { target: { value: 'Compile study materials for members' } });
    fireEvent.click(screen.getByRole('button', { name: /Save & add/ }));
    expect(latest.entries[0].bullets.map((b) => [b.text, b.source])).toEqual([
      ['Organize weekly study sessions for 15 chapter members', 'ai-approved'],
      ['Compile study materials for members', 'ai-edited'],
    ]);
    expect(latest.drafts[id].bullets).toHaveLength(0);
    expect(screen.getByText('Did grades improve?')).toBeInTheDocument();
  });
});
