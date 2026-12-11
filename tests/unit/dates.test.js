import { describe, it, expect } from 'vitest';
import { formatDateRange, formatGrad, formatDate } from '../../src/lib/dates.js';

const today = { month: 12, year: 2026 };
const d = (month, year) => ({ month, year });

describe('formatDateRange', () => {
  it('full style (B, C) always writes both dates', () => {
    expect(formatDateRange(d(6, 2026), d(7, 2026), 'full', today)).toBe('Jun 2026 – Jul 2026');
    expect(formatDateRange(d(1, 2020), 'present', 'full', today)).toBe('Jan 2020 – Present');
  });
  it('compact style (A) collapses the same year and labels future starts', () => {
    expect(formatDateRange(d(6, 2026), d(7, 2026), 'compact', today)).toBe('Jun – Jul 2026');
    expect(formatDateRange(d(9, 2022), d(5, 2025), 'compact', today)).toBe('Sep 2022 – May 2025');
    expect(formatDateRange(d(1, 2027), 'present', 'compact', today)).toBe('Starting Jan 2027');
  });
  it('handles partial dates', () => {
    expect(formatDateRange(d(null, null), d(null, null), 'full', today)).toBe('');
    expect(formatDateRange(d(5, 2025), d(5, 2025), 'full', today)).toBe('May 2025');
    expect(formatDate(d(null, 2024))).toBe('2024');
  });
});

describe('formatGrad', () => {
  const edu = { startMonth: 8, startYear: 2025, gradMonth: 5, gradYear: 2029 };
  it('A says "Expected" for a future graduation', () => {
    expect(formatGrad(edu, 'expected', today)).toBe('Expected May 2029');
    expect(formatGrad({ gradMonth: 5, gradYear: 2024 }, 'expected', today)).toBe('May 2024');
  });
  it('B and C show the range', () => {
    expect(formatGrad(edu, 'range', today)).toBe('Aug 2025 – May 2029');
    expect(formatGrad({ ...edu, startYear: null }, 'range', today)).toBe('May 2029');
  });
});
