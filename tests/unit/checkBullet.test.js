// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { checkBullet, checkEntryBullets, extractNumbers } from '../../api/_lib/checkBullet.js';

const src = 'I organized weekly study sessions for our chapter before midterms. Usually 15 people came.';

describe('invented numbers get caught', () => {
  it('flags a number that is not in the description', () => {
    const r = checkBullet('Organized weekly study sessions for 50+ chapter members', src);
    expect(r.flagged.join(' ')).toMatch(/'50\+'/);
  });
  it('allows numbers the member wrote (digits or words) or gave in a follow-up answer', () => {
    expect(checkBullet('Organized weekly study sessions for 15 members', src).flagged).toEqual([]);
    expect(checkBullet('Organized sessions for fifteen members', src).flagged).toEqual([]);
    expect(checkBullet('Grew attendance to 40 members', `${src} About how many by the end? 40`).flagged.some((f) => /40/.test(f))).toBe(false);
  });
  it('catches percentages, dollars and number words', () => {
    expect(checkBullet('Raised $2,000 for charity', src).flagged.length).toBeGreaterThan(0);
    expect(checkBullet('Boosted attendance by 30%', src).flagged.length).toBeGreaterThan(0);
    expect(checkBullet('Coordinated sessions for dozens of members', src).flagged.length).toBeGreaterThan(0);
  });
  it('parses number formats', () => {
    expect(extractNumbers('raised $4,000+ from 1,200 donors, 3k views, twelve events').map((n) => n.value)).toEqual([4000, 1200, 3000, 12]);
  });
});

describe('invented titles, awards and outcomes get flagged', () => {
  it.each([
    ['Led weekly study sessions', 'Led'],
    ['Founded a study group for the chapter', 'Founded'],
    ['Awarded best new program for study sessions', 'Awarded'],
    ['Increased chapter GPA through weekly sessions', 'Increased'],
    ['Served as President of the study committee', 'President'],
  ])('%s', (bullet, word) => {
    expect(checkBullet(bullet, src).flagged.join(' ')).toContain(`'${word}'`);
  });
  it('does not flag words the member used', () => {
    expect(checkBullet('Led weekly study sessions', 'I led weekly study sessions').flagged).toEqual([]);
  });
});

describe('style rules', () => {
  it('weak openers, first person, length', () => {
    expect(checkBullet('Helped run study sessions', src).style.join(' ')).toMatch(/stronger action verb/);
    expect(checkBullet('Organized my study sessions', src).style.join(' ')).toMatch(/first person/);
    expect(checkBullet(`Organized ${'very '.repeat(50)}long sessions`, src).style.join(' ')).toMatch(/characters/);
  });
  it('does not repeat a note when the model already flagged the same word', () => {
    const [b] = checkEntryBullets([{ text: 'Led weekly study sessions', flagged: true, flagNote: "added 'led' — you said you organized it; ok?" }], src);
    expect(b.flagNote).toBe("added 'led' — you said you organized it; ok?");
  });
  it('no repeated verbs within an entry, and model flags are kept', () => {
    const out = checkEntryBullets([
      { text: 'Organized weekly study sessions', flagged: false, flagNote: '' },
      { text: 'Organized review packets before midterms', flagged: true, flagNote: "added 'review packets'; ok?" },
    ], src);
    expect(out[1].styleNotes.join(' ')).toMatch(/repeats the verb 'organized'/);
    expect(out[1].flagged).toBe(true);
    expect(out[1].flagNote).toContain('review packets');
    expect(out[0].flagged).toBe(false);
  });
});

describe('padding words', () => {
  it("flags describing words the member didn't use, but not ones they did", async () => {
    const { checkBullet } = await import('../../api/_lib/checkBullet.js');
    const src = 'I coach clients at the campus gym on strength programs, about 12 a week.';
    expect(checkBullet('Coach 12 clients weekly at the campus gym on custom strength programs', src).flagged.join()).toMatch(/added 'custom'/);
    expect(checkBullet('Successfully coach 12 clients weekly', src).flagged.join()).toMatch(/added 'successfully'/);
    expect(checkBullet('Coach 12 clients weekly on customized programs', 'I make customized programs for 12 clients').flagged).toEqual([]);
    expect(checkBullet('Coach 12 clients weekly on strength programs', src).flagged).toEqual([]);
  });
});

describe('"leading up to" is not a leadership claim', () => {
  it('does not flag time phrases, still flags real ones', async () => {
    const { checkBullet } = await import('../../api/_lib/checkBullet.js');
    const src = 'I organized weekly study sessions before midterms. About 15 people came.';
    expect(checkBullet('Organized weekly study sessions for 15 members leading up to midterms', src).flagged).toEqual([]);
    expect(checkBullet('Led weekly study sessions for 15 members', src).flagged.join()).toMatch(/added 'Led'/);
  });
});
