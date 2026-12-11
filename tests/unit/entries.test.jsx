import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { emptyResume } from '../../src/state/defaults.js';
import { addEntry, removeEntry, moveEntry, addBullet, updateBullet, removeBullet, moveBullet, validateEntry, printableBullets } from '../../src/state/entries.js';
import { groupSections } from '../../src/templates/sections.js';
import { TEMPLATES } from '../../src/templates/configs.js';
import PageFit from '../../src/components/PageFit.jsx';
import Resume from '../../src/templates/Resume.jsx';

const d = (month, year) => ({ month, year });

function withEntries() {
  const r = emptyResume();
  const a = addEntry(r, 'Experience');
  const b = addEntry(r, 'Leadership');
  const c = addEntry(r, 'Experience');
  Object.assign(r.entries[0], { organization: 'A Org', role: 'Intern', start: d(6, 2025), end: d(8, 2025) });
  Object.assign(r.entries[1], { organization: 'B Org', role: 'Treasurer', start: d(1, 2026), end: 'present' });
  Object.assign(r.entries[2], { organization: 'C Org', role: 'Analyst', start: d(9, 2024), end: d(5, 2025) });
  return { r, a, b, c };
}

describe('entries', () => {
  it('add, reorder and remove', () => {
    const { r, a, b, c } = withEntries();
    expect(r.entries.map((e) => e.id)).toEqual([a, b, c]);
    expect(moveEntry(r, c, -1)).toBe(true);
    expect(r.entries.map((e) => e.id)).toEqual([a, c, b]);
    expect(moveEntry(r, a, -1)).toBe(false); // already first
    removeEntry(r, c);
    expect(r.entries.map((e) => e.id)).toEqual([a, b]);
  });

  it('groups by section in template order, keeping the member\'s order inside a section', () => {
    const { r } = withEntries();
    const groups = groupSections(r, TEMPLATES.B);
    expect(groups.map((g) => g.key)).toEqual(['Experience', 'Leadership']);
    expect(groups[0].entries.map((e) => e.organization)).toEqual(['A Org', 'C Org']);
    expect(groups[0].title).toBe('Professional Experience');
    expect(groupSections(r, TEMPLATES.A)[1].title).toBe('Leadership & Impact');
  });

  it('custom sections use the member\'s name', () => {
    const r = emptyResume();
    addEntry(r, 'custom');
    Object.assign(r.entries[0], { customSection: 'Athletics', organization: 'Club Baseball', role: 'Pitcher', start: d(9, 2025), end: 'present' });
    expect(groupSections(r, TEMPLATES.C)[0].title).toBe('Athletics');
  });

  it('bullets: add, edit, reorder, delete; blank bullets never print', () => {
    const { r, a } = withEntries();
    const b1 = addBullet(r, a, 'Built a thing');
    const b2 = addBullet(r, a, 'Led a thing');
    addBullet(r, a, '   ');
    moveBullet(r, a, b2, -1);
    expect(r.entries[0].bullets.map((x) => x.text)).toEqual(['Led a thing', 'Built a thing', '   ']);
    updateBullet(r, a, b1, 'Built a better thing');
    removeBullet(r, a, b2);
    expect(printableBullets(r.entries[0]).map((x) => x.text)).toEqual(['Built a better thing']);
    const { container } = render(<Resume resume={r} templateId="A" />);
    expect(container.querySelectorAll('.r-bullets li')).toHaveLength(1);
  });

  it('editing an approved AI bullet marks it as edited', () => {
    const { r, a } = withEntries();
    r.entries[0].bullets.push({ id: 'x', text: 'Coordinated sessions', source: 'ai-approved' });
    updateBullet(r, a, 'x', 'Coordinated weekly sessions');
    expect(r.entries[0].bullets[0].source).toBe('ai-edited');
  });
});

describe('validateEntry', () => {
  it('requires organization, role, start, and an end or Present', () => {
    const r = emptyResume();
    addEntry(r);
    expect(Object.keys(validateEntry(r.entries[0])).sort()).toEqual(['end', 'organization', 'role', 'start']);
    Object.assign(r.entries[0], { organization: 'X', role: 'Y', start: d(1, 2025), end: 'present' });
    expect(validateEntry(r.entries[0])).toEqual({});
  });
  it('rejects an end before the start, and over-long descriptions', () => {
    const r = emptyResume();
    addEntry(r);
    Object.assign(r.entries[0], { organization: 'X', role: 'Y', start: d(6, 2025), end: d(1, 2025), description: 'a'.repeat(1201) });
    expect(Object.keys(validateEntry(r.entries[0])).sort()).toEqual(['description', 'end']);
  });
});

describe('one-page warning', () => {
  it('shows percent when it fits, and a warning when it runs over', () => {
    const { rerender } = render(<PageFit fill={0.82} />);
    expect(screen.getByRole('status')).toHaveTextContent('82% of one page');
    rerender(<PageFit fill={1.08} />);
    expect(screen.getByRole('status')).toHaveTextContent(/Over by ~\d+ lines?/);
    expect(screen.getByRole('status')).toHaveTextContent(/runs past one page/);
  });
});
