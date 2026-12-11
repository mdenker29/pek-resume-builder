// Per-template settings. The layout components are shared; these values and each template's CSS file
// are what make A, B and C look like the originals (measurements in SPEC.md §2).
const sharedSectionDefaults = {
  Education: 'Education',
  Experience: 'Professional Experience',
  Leadership: 'Leadership Experience',
  Research: 'Research Experience',
  Activities: 'Activities',
  Volunteering: 'Volunteer Experience',
  Skills: 'Additional',
};

export const TEMPLATES = {
  A: {
    id: 'A',
    name: 'Navy Classic',
    blurb: 'Navy accents, spaced-out headings, airy and polished.',
    contactOrder: ['address', 'phone', 'email', 'linkedin', 'website'],
    contactSep: ' • ',
    linkedinLabel: 'url',
    dateStyle: 'compact',
    gradStyle: 'expected',
    gpaSep: ' / ',
    educationStyle: 'majors',
    sectionDefaults: {
      ...sharedSectionDefaults,
      Research: 'Research & Teaching',
      Leadership: 'Leadership & Impact',
      Skills: 'Skills & Interests',
    },
    skillsLines: ['skills', 'awards', 'interests', 'activities'],
    blankSections: ['Experience', 'Research', 'Leadership'],
  },
  B: {
    id: 'B',
    name: 'Ruled Traditional',
    blurb: 'Classic black and white with ruled headings; fits the most.',
    contactOrder: ['email', 'phone', 'linkedin', 'website'],
    contactSep: ' | ',
    linkedinLabel: 'url',
    dateStyle: 'full',
    gradStyle: 'range',
    gpaSep: '/',
    educationStyle: 'lines',
    sectionDefaults: sharedSectionDefaults,
    skillsLines: ['skills', 'interests', 'awards'],
    blankSections: ['Leadership'],
  },
  C: {
    id: 'C',
    name: 'Bold Ruled',
    blurb: 'Larger type and heavier rules; the easiest to read.',
    contactOrder: ['email', 'phone', 'address', 'linkedin', 'website'],
    contactSep: ' | ',
    linkedinLabel: 'LinkedIn',
    dateStyle: 'full',
    gradStyle: 'range',
    gpaSep: '/',
    educationStyle: 'lines',
    sectionDefaults: sharedSectionDefaults,
    skillsLines: ['skills', 'interests', 'awards'],
    blankSections: ['Experience', 'Leadership'],
  },
};

export const TEMPLATE_IDS = Object.keys(TEMPLATES);

/** Order of entry sections when the member hasn't reordered them. */
export const DEFAULT_SECTION_ORDER = ['Experience', 'Research', 'Leadership', 'Volunteering', 'Activities'];

export const SKILL_LABELS = { skills: 'Skills', awards: 'Awards', interests: 'Interests', activities: 'Activities' };
// Joiners match the originals: semicolons for skills/awards, commas for interests/activities.
export const SKILL_JOINERS = { skills: '; ', awards: '; ', interests: ', ', activities: ', ' };
export const SKILL_SPLITTERS = { skills: /[;,]/, awards: /;/, interests: /[;,]/, activities: /[;,]/ };
