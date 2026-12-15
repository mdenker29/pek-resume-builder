// The resume data model (see SPEC.md §4). All three templates read this same object.
export const SCHEMA_VERSION = 1;

export const SECTION_TYPES = ['Experience', 'Leadership', 'Activities', 'Research', 'Volunteering', 'custom'];

let counter = 0;
export const newId = (prefix) => `${prefix}_${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export function emptyEducation() {
  return {
    id: newId('ed'),
    school: '', location: '', degree: '', major: '', hasMinor: false, minor: '',
    startMonth: null, startYear: null, gradMonth: null, gradYear: null,
    gpa: '', gpaScale: '4.00', honors: '',
    extracurriculars: '', coursework: '', // comma lists, kept as typed
  };
}

export function emptyEntry(section = 'Experience') {
  return {
    id: newId('e'),
    section, customSection: '',
    organization: '', role: '', location: '',
    start: { month: null, year: null },
    end: { month: null, year: null }, // or the string "present"
    description: '',
    followUps: [],
    bullets: [], // [{ id, text, source }] — the ONLY bullets that print
  };
}

export function emptyResume() {
  return {
    schemaVersion: SCHEMA_VERSION,
    templateId: null,
    contact: { fullName: '', email: '', phone: '', street: '', cityState: '', linkedin: '', website: '' },
    education: [emptyEducation()],
    entries: [],
    drafts: {},
    skills: { skills: '', awards: '', interests: '', activities: '' }, // kept as typed; split when rendering
    options: { showInterests: true }, // member's choice to include or leave out the Interests line
    target: { title: '', company: '', posting: '' }, // the job this version is tailored for (Match a job); stays in the browser
    sectionTitles: {},
    sectionOrder: [],
    aiUsage: { date: '', calls: 0 },
    lastRoute: '/',
    path: null, // 'blank' | 'build', chosen on the Choice screen
  };
}

/** Placeholder content for the template-picker previews: shows the design, never a real person. */
export function sampleResume() {
  const r = emptyResume();
  r.contact = {
    fullName: 'Your Name', email: 'name@school.edu', phone: '(555) 555-5555', street: '',
    cityState: 'City, ST', linkedin: 'linkedin.com/in/yourname', website: '',
  };
  r.education = [{
    ...emptyEducation(), school: '[University Name]', location: '[City, ST]', degree: 'B.S.', major: '[Major]',
    hasMinor: true, minor: '[Minor]', startMonth: 8, startYear: 2025, gradMonth: 5, gradYear: 2029, gpa: '3.90', honors: '[Honors]',
    extracurriculars: '[Activity], [Activity], [Activity]', coursework: '[Course], [Course], [Course]',
  }];
  const bullet = (t) => ({ id: newId('b'), text: t, source: 'manual' });
  const entry = (section, end) => ({
    ...emptyEntry(section), organization: '[Organization Name]', role: '[Position / Job Title]', location: '[City, ST]',
    start: { month: 6, year: 2025 }, end,
    bullets: [
      bullet('[Action verb + what you did + measurable result]'),
      bullet('[Action verb + what you did + measurable result]'),
      bullet('[Action verb + what you did + measurable result]'),
    ],
  });
  r.entries = [
    entry('Experience', 'present'), entry('Experience', { month: 8, year: 2025 }),
    entry('Leadership', 'present'), entry('Leadership', { month: 5, year: 2025 }),
  ];
  r.skills = { skills: '[Skill]; [Skill]; [Skill]; [Skill]', awards: '[Award]; [Award]', interests: '[Interest], [Interest], [Interest]', activities: '[Activity], [Activity]' };
  return r;
}
