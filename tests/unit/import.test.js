// Resume import: fictional resumes in many layouts (tests/fixtures/import, built by scripts/make-import-fixtures*)
// go through the same text extraction and parser the Import screen uses.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { piecesToLines, linesFromText, linesFromDocx } from '../../src/lib/importText.js';
import { parseResume, parseDates, parseDegree } from '../../src/lib/parseResume.js';

const DIR = 'tests/fixtures/import';

async function parsePdf(name) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(fs.readFileSync(`${DIR}/${name}.pdf`));
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false, useWorkerFetch: false, disableFontFace: true }).promise;
  const pieces = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const tc = await (await doc.getPage(n)).getTextContent();
    for (const it of tc.items) if (typeof it.str === 'string') pieces.push({ page: n, str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: Math.abs(it.transform[3]) || 10 });
  }
  return parseResume(piecesToLines(pieces));
}

const brief = (e) => ({
  organization: e.organization, role: e.role, location: e.location,
  start: `${e.start.month}/${e.start.year}`, end: e.end === 'present' ? 'present' : `${e.end.month}/${e.end.year}`,
  bullets: e.bullets.length, section: e.section,
});

describe('import: PDFs in different layouts', () => {
  it('classic: org + location over role + dates, degree on its own line, labeled skills', async () => {
    const { resume: r, warnings } = await parsePdf('classic');
    expect(r.contact).toMatchObject({ fullName: 'Priya Natarajan', email: 'priya.n@example.edu', cityState: 'Columbus, OH' });
    expect(r.education[0]).toMatchObject({ school: 'Ohio State University', degree: 'Bachelor of Science', major: 'Kinesiology', minor: 'Nutrition', hasMinor: true, gpa: '3.72', gradMonth: 5, gradYear: 2027, honors: "Dean's List" });
    expect(r.entries.map(brief)).toEqual([
      { organization: 'Buckeye Physical Therapy', role: 'Rehab Aide', location: 'Columbus, OH', start: '5/2025', end: 'present', bullets: 2, section: 'Experience' },
      { organization: 'RecSports', role: 'Fitness Instructor', location: 'Columbus, OH', start: '8/2024', end: '4/2025', bullets: 1, section: 'Experience' },
      { organization: 'Pre-PT Club', role: 'Treasurer', location: 'Columbus, OH', start: '1/2025', end: 'present', bullets: 1, section: 'Leadership' },
    ]);
    expect(r.entries[0].bullets[1].text).toMatch(/EMR system for every visit$/); // a wrapped bullet is joined
    expect(r.skills).toMatchObject({ skills: 'CPR/AED, Excel, SPSS', interests: 'Running, Cooking' });
    expect(warnings).toEqual([]);
  });

  it('role | org lines, list bullets with no bullet characters, school and degree on one line', async () => {
    const { resume: r } = await parsePdf('roleOrgLine');
    expect(r.education[0]).toMatchObject({ school: 'University of Texas at Austin', degree: 'B.A.', major: 'Economics', gradYear: 2026, startYear: 2022 });
    expect(r.entries.map(brief)).toEqual([
      expect.objectContaining({ organization: 'Dell Technologies', role: 'Financial Analyst Intern', start: '6/2025', end: '8/2025', bullets: 2 }),
      expect.objectContaining({ organization: 'UT Economics Department', role: 'Research Assistant', end: 'present', bullets: 1 }),
      expect.objectContaining({ organization: 'Longhorn Investment Club', role: 'Member', start: 'null/2023', section: 'Activities', bullets: 1 }),
    ]);
    expect(r.skills.skills).toBe('Technical: Excel, Stata, Python; Languages: Spanish (fluent)');
  });

  it('dates in a left column, "Org, Role" heads, full state names', async () => {
    const { resume: r } = await parsePdf('datesLeft');
    expect(r.contact.cityState).toBe('Seattle, Washington');
    expect(r.education[0]).toMatchObject({ school: 'University of Washington', location: 'Seattle, WA', degree: 'B.S.', major: 'Bioengineering', gpa: '3.81', gradYear: 2027 });
    expect(r.entries.map(brief)).toEqual([
      expect.objectContaining({ organization: 'Tissue Engineering Lab', role: 'Undergraduate Researcher', start: '1/2025', end: 'present', bullets: 2, section: 'Research' }),
      expect.objectContaining({ organization: "Seattle Children's Hospital", role: 'Volunteer Intern', start: '6/2024', bullets: 1 }),
    ]);
  });

  it('numeric dates (05/2025), "Org, City, ST", the role on its own line, a custom section', async () => {
    const { resume: r } = await parsePdf('numericDates');
    expect(r.contact).toMatchObject({ street: '123 Elm St', cityState: 'Ann Arbor, MI' });
    expect(r.education[0]).toMatchObject({ school: 'University of Michigan', location: 'Ann Arbor, MI', degree: 'B.S.E.', major: 'Mechanical Engineering', gradMonth: 5, gradYear: 2028, startMonth: 8, startYear: 2024, gpa: '3.40' });
    expect(r.entries.map(brief)).toEqual([
      { organization: 'Ford Motor Company', role: 'Manufacturing Engineering Intern', location: 'Dearborn, MI', start: '5/2025', end: '8/2025', bullets: 2, section: 'Experience' },
      { organization: 'Solar Car Team', role: 'Chassis Designer', location: '', start: '9/2024', end: 'present', bullets: 1, section: 'custom' },
    ]);
    expect(r.entries[1].customSection).toBe('Projects');
    expect(r.skills).toMatchObject({ skills: 'Technical: SolidWorks, MATLAB, GD&T', interests: 'Rock climbing, chess' });
  });

  it('bullets shown only by indentation', async () => {
    const { resume: r } = await parsePdf('indentOnly');
    expect(r.education[0]).toMatchObject({ school: 'Loyola University Chicago', degree: 'B.S.', major: 'Exercise Science' });
    expect(r.entries.map((e) => [e.organization, e.role, e.bullets.length])).toEqual([
      ['Chicago Fire FC Academy', 'Strength & Conditioning Intern', 2],
      ['Loyola Campus Rec', 'Front Desk Supervisor', 1],
    ]);
  });

  it('two columns: a sidebar is read separately from the main column', async () => {
    const { resume: r, warnings } = await parsePdf('twoColumn');
    expect(r.contact).toMatchObject({ fullName: 'Taylor Brooks', email: 'taylor.b@example.edu', cityState: 'Denver, CO' });
    expect(r.education[0]).toMatchObject({ school: 'University of Colorado Boulder', degree: 'B.S.', major: 'Integrative Physiology', gradMonth: 5, gradYear: 2027 });
    expect(r.entries.map((e) => [e.organization, e.role, e.bullets.length])).toEqual([
      ['UCHealth', 'Patient Care Tech', 1],
      ['CU Boulder Athletics', 'Student Athletic Trainer', 1],
    ]);
    expect(r.skills.skills).toBe('Excel; Tableau; Public speaking');
    expect(warnings).toEqual([]);
  });
});

describe('import: Word and pasted text', () => {
  it('a .docx with real list bullets and tab-stop dates', async () => {
    const buf = fs.readFileSync(`${DIR}/wordList.docx`);
    const ab = new ArrayBuffer(buf.length);
    new Uint8Array(ab).set(buf);
    const lines = await linesFromDocx(ab);
    const { resume: r } = parseResume(lines);
    expect(r.contact).toMatchObject({ fullName: 'Dana Whitfield', email: 'dana.w@example.edu', cityState: 'Madison, WI' });
    expect(r.education[0]).toMatchObject({ school: 'University of Wisconsin–Madison', degree: 'Bachelor of Science', major: 'Nursing', gradMonth: 12, gradYear: 2026 });
    expect(r.entries.map(brief)).toEqual([
      expect.objectContaining({ organization: 'UW Health', role: 'Student Nurse Extern', start: '6/2025', end: '8/2025', bullets: 2, section: 'Experience' }),
      expect.objectContaining({ organization: 'Free Clinic of Madison', role: 'Front Desk Volunteer', start: '9/2023', end: 'present', bullets: 1, section: 'Volunteering' }),
    ]);
    expect(r.sectionTitles.Experience).toBe('Clinical Experience');
  });

  it('pasted plain text with dash bullets and spaced-out dates', () => {
    const text = [
      'Riley Chen',
      'riley.chen@example.edu   (555) 123-9876   Boston, MA',
      '',
      'Education',
      'Boston University      Sept 2023 - May 2027',
      'BA in Psychology, Minor in Statistics',
      '',
      'Experience',
      'Teaching Assistant, BU Psychology Department      Jan 2025 - Present',
      '- Held weekly office hours for 60 students',
      '- Graded 120 lab reports with a shared rubric',
    ].join('\n');
    const { resume: r } = parseResume(linesFromText(text));
    expect(r.contact).toMatchObject({ fullName: 'Riley Chen', email: 'riley.chen@example.edu', cityState: 'Boston, MA' });
    expect(r.education[0]).toMatchObject({ school: 'Boston University', degree: 'BA', major: 'Psychology', minor: 'Statistics', gradMonth: 5, gradYear: 2027, startMonth: 9, startYear: 2023 });
    expect(r.entries.map(brief)).toEqual([
      expect.objectContaining({ organization: 'BU Psychology Department', role: 'Teaching Assistant', start: '1/2025', end: 'present', bullets: 2 }),
    ]);
  });

  it('empty input gives a friendly warning instead of an error', () => {
    expect(parseResume([]).warnings[0]).toMatch(/No text found/);
  });
});

describe('import: dates and degrees', () => {
  it.each([
    ['May 2025 – Present', { start: { month: 5, year: 2025 }, end: 'present' }],
    ['Jun – Aug 2026', { start: { month: 6, year: 2026 }, end: { month: 8, year: 2026 } }],
    ['05/2025 - 08/2025', { start: { month: 5, year: 2025 }, end: { month: 8, year: 2025 } }],
    ['9/24 – Current', { start: { month: 9, year: 2024 }, end: 'present' }],
    ['Fall 2023 to Spring 2025', { start: { month: 9, year: 2023 }, end: { month: 1, year: 2025 } }],
    ['Starting January 2027', { start: { month: 1, year: 2027 }, end: 'present' }],
    ['2022 – 2026', { start: { month: null, year: 2022 }, end: { month: null, year: 2026 } }],
    ['September 2024', { start: { month: 9, year: 2024 }, end: null }],
  ])('%s', (text, want) => {
    expect(parseDates(text)).toMatchObject(want);
  });

  it('does not read a GPA as a date', () => {
    expect(parseDates('GPA: 3.8/4.0')).toBeNull();
  });

  it.each([
    ['B.S. in Kinesiology, Minor in Nutrition', { degree: 'B.S.', major: 'Kinesiology', minor: 'Nutrition' }],
    ['Bachelor of Arts in English', { degree: 'Bachelor of Arts', major: 'English' }],
    ['BBA, Finance', { degree: 'BBA', major: 'Finance' }],
    ['Kinesiology, B.S.', { degree: 'B.S.', major: 'Kinesiology' }],
    ['Major: Biology | Minor: Chemistry', { major: 'Biology', minor: 'Chemistry' }],
  ])('%s', (text, want) => {
    expect(parseDegree(text)).toMatchObject(want);
  });
});
