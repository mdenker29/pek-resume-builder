// Step 4: editing directly on the final preview.
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { emptyResume } from '../../src/state/defaults.js';
import { addEntry } from '../../src/state/entries.js';
import Resume from '../../src/templates/Resume.jsx';
import Download from '../../src/screens/Download.jsx';
import { ResumeProvider, useResume } from '../../src/state/store.jsx';
import { ToastProvider } from '../../src/components/Toast.jsx';

function base() {
  const r = emptyResume();
  r.templateId = 'A';
  r.path = 'build';
  r.contact = { ...r.contact, fullName: 'Sam Lee', email: 'sam@umich.edu', phone: '(555) 201-7788', cityState: 'Ann Arbor, MI' };
  Object.assign(r.education[0], { school: 'University of Michigan', degree: 'BS', major: 'Kinesiology', gradMonth: 5, gradYear: 2028, gpa: '3.80' });
  addEntry(r, 'Experience');
  Object.assign(r.entries[0], { organization: 'Campus Rec', role: 'Trainer', start: { month: 1, year: 2026 }, end: 'present',
    bullets: [{ id: 'b1', text: 'Coach 12 clients weekly', source: 'ai-approved' }, { id: 'b2', text: 'Plan group classes', source: 'manual' }] });
  return r;
}

let latest;
function Spy() { latest = useResume().resume; return null; }

function setup(r = base()) {
  render(
    <MemoryRouter>
      <ResumeProvider initial={r}><ToastProvider><Download mode="full" /><Spy /></ToastProvider></ResumeProvider>
    </MemoryRouter>,
  );
}

function edit(label, text) {
  const el = screen.getByRole('textbox', { name: label });
  act(() => { el.focus(); });
  el.textContent = text;
  fireEvent.blur(el);
  return el;
}

describe('in-place editing on the final preview', () => {
  it('editing a bullet saves it and marks an approved AI bullet as edited by you', () => {
    setup();
    edit('Campus Rec bullet 1', 'Coach 14 clients weekly');
    expect(latest.entries[0].bullets[0]).toMatchObject({ text: 'Coach 14 clients weekly', source: 'ai-edited' });
  });

  it('emptying a bullet deletes it', () => {
    setup();
    edit('Campus Rec bullet 2', '   ');
    expect(latest.entries[0].bullets.map((b) => b.id)).toEqual(['b1']);
  });

  it('Enter in a bullet adds a new empty bullet below it', () => {
    setup();
    const el = screen.getByRole('textbox', { name: 'Campus Rec bullet 1' });
    act(() => { el.focus(); });
    fireEvent.keyDown(el, { key: 'Enter' });
    expect(latest.entries[0].bullets).toHaveLength(3);
    expect(latest.entries[0].bullets[1]).toMatchObject({ text: '', source: 'manual' });
    expect(screen.getByRole('textbox', { name: 'Campus Rec bullet 2' })).toBeTruthy(); // the new one shows while editing
  });

  it('edits name, headings, education and skills; formats the phone', () => {
    setup();
    edit('Your name', 'Samantha Lee');
    edit(/experience section heading/i, 'Work Experience');
    edit('Major', 'Movement Science');
    edit('Phone', '555.201.9999');
    expect(latest.contact.fullName).toBe('Samantha Lee');
    expect(latest.sectionTitles.Experience).toBe('Work Experience');
    expect(latest.education[0].major).toBe('Movement Science');
    expect(latest.contact.phone).toBe('(555) 201-9999');
  });

  it('rejects bad or empty required values and keeps the old one', () => {
    setup();
    edit('Phone', '12345');
    edit('Your name', '');
    edit('Email', 'not-an-email');
    edit('GPA', '5.5');
    expect(latest.contact.phone).toBe('(555) 201-7788');
    expect(latest.contact.fullName).toBe('Sam Lee');
    expect(latest.contact.email).toBe('sam@umich.edu');
    expect(latest.education[0].gpa).toBe('3.80');
    expect(screen.getByText(/GPA should be a number/)).toBeTruthy(); // friendly toast
  });

  it('turning editing off leaves plain text', () => {
    setup();
    fireEvent.click(screen.getByLabelText(/Edit on the page/));
    expect(screen.queryByRole('textbox', { name: 'Your name' })).toBeNull();
  });

  it('outside the final preview the resume has no editable fields (print copy and thumbnails)', () => {
    const { container } = render(<Resume resume={base()} templateId="B" />);
    expect(container.querySelector('[contenteditable]')).toBeNull();
    expect(container.textContent).toContain('University of Michigan | BS in Kinesiology');
  });
});
