// One component renders all three templates. The look comes from configs.js + a.css / b.css / c.css.
import { TEMPLATES, SKILL_LABELS } from './configs.js';
import { groupSections, skillLines, contactItems, sectionTitle } from './sections.js';
import { formatDateRange, formatGrad } from '../lib/dates.js';
import { displayUrl, hrefFor, formatGpa, splitList, formatPhone, checkEmail, checkGpa } from '../lib/validate.js';
import { printableBullets, updateBullet, removeBullet } from '../state/entries.js';
import { newId } from '../state/defaults.js';
import { E, useEdit } from './Editable.jsx';
import './resume-base.css';
import './a.css';
import './b.css';
import './c.css';

const display = { url: displayUrl, href: hrefFor };

// Save helpers for in-place editing. Each returns an onSave(text) function, or undefined when not editing.
// Returning a string from onSave rejects the edit and shows that message.
function useSavers() {
  const ctx = useEdit();
  if (!ctx) return null;
  // check(text) runs first and can reject with a message; apply(r, text) only runs for accepted edits.
  // (State updates run later, so validation can't happen inside them.)
  const set = (apply, check) => (text) => {
    const msg = check?.(text);
    if (msg) return msg;
    ctx.update((r) => apply(r, text));
    return undefined;
  };
  const need = (label) => (t) => (t ? '' : `${label} can't be empty`);
  const eduOf = (r, id) => r.education.find((x) => x.id === id);
  const entryOf = (r, id) => r.entries.find((x) => x.id === id);
  return {
    ctx,
    name: set((r, t) => { r.contact.fullName = t; }, need('Your name')),
    phone: set((r, t) => { r.contact.phone = t ? formatPhone(t) : ''; },
      (t) => (t && !formatPhone(t) ? 'Enter a 10-digit phone number' : '')),
    email: set((r, t) => { r.contact.email = t; }, (t) => need('Email')(t) || checkEmail(t)),
    heading: (key) => set((r, t) => {
      r.sectionTitles = { ...r.sectionTitles };
      if (t) r.sectionTitles[key] = t; else delete r.sectionTitles[key]; // empty = back to the template's default
    }),
    edu: (id, field, label) => set((r, t) => { eduOf(r, id)[field] = t; }, label ? need(label) : undefined),
    gpa: (id, scale) => set((r, t) => { eduOf(r, id).gpa = t; }, (t) => checkGpa(t, scale)),
    entry: (id, field, label) => set((r, t) => { entryOf(r, id)[field] = t; }, label ? need(label) : undefined),
    bullet: (entryId, bulletId) => set((r, t) => {
      if (t) updateBullet(r, entryId, bulletId, t); else removeBullet(r, entryId, bulletId);
    }),
    // Enter in a bullet starts a new empty bullet right below it and puts the cursor there.
    newBulletAfter: (entryId, bulletId) => () => {
      const id = newId('b');
      ctx.update((r) => {
        const e = entryOf(r, entryId);
        const i = e.bullets.findIndex((b) => b.id === bulletId);
        e.bullets.splice(i + 1, 0, { id, text: '', source: 'manual' });
      });
      ctx.setNewBulletId(id);
      ctx.focusLater(`b-${id}`);
    },
    skill: (key) => set((r, t) => { r.skills[key] = t; }),
  };
}

function Row({ left, right, className = '' }) {
  return (
    <div className={`r-row ${className}`}>
      <span className="r-left">{left}</span>
      {right ? <span className="r-right">{right}</span> : null}
    </div>
  );
}

function Header({ contact, config }) {
  const sv = useSavers();
  const items = contactItems(contact, config, display);
  const inline = { phone: sv?.phone, email: sv?.email };
  return (
    <header className="r-header">
      <h1 className="r-name"><E value={contact.fullName || 'Your Name'} onSave={sv?.name} label="Your name" /></h1>
      {items.length > 0 && (
        <p className="r-contact">
          {items.map((it, i) => (
            <span key={it.key}>
              {i > 0 && <span className="r-sep">{config.contactSep}</span>}
              {it.href ? <a href={it.href}>{it.text}</a> : <E value={it.text} onSave={inline[it.key]} label={it.key === 'phone' ? 'Phone' : 'Email'} />}
            </span>
          ))}
        </p>
      )}
    </header>
  );
}

function Section({ title, sectionKey, children }) {
  const sv = useSavers();
  return (
    <section className="r-section">
      <h2 className="r-heading"><E value={title} onSave={sectionKey && sv?.heading(sectionKey)} label={`${title} section heading`} /></h2>
      {children}
    </section>
  );
}

function Education({ edu: raw, config }) {
  const sv = useSavers();
  const edu = raw.hasMinor === false ? { ...raw, minor: '' } : raw; // minor toggle off -> never printed
  const id = edu.id;
  const f = (field, label, req) => sv?.edu(id, field, req ? label : undefined);
  const gpa = formatGpa(edu.gpa);
  const gpaNode = gpa ? <>GPA: <E value={gpa} onSave={sv?.gpa(id, edu.gpaScale)} label="GPA" />{config.gpaSep}{formatGpa(edu.gpaScale) || '4.00'}</> : null;
  const honors = edu.honors?.trim() ? <E value={edu.honors.trim()} onSave={f('honors', 'Honors')} label="Honors" /> : null;
  const line2Left = gpaNode || honors ? <>{gpaNode}{gpaNode && honors ? ' | ' : ''}{honors}</> : null;
  const grad = formatGrad(edu, config.gradStyle);
  const extras = splitList(edu.extracurriculars);
  const courses = splitList(edu.coursework);
  const school = <E value={edu.school} onSave={f('school', 'School', true)} label="School" />;
  const location = edu.location ? <E value={edu.location} onSave={f('location', 'School location')} label="School location" /> : null;
  const degree = edu.degree ? <E value={edu.degree} onSave={f('degree', 'Degree', true)} label="Degree" /> : null;
  const major = edu.major ? <E value={edu.major} onSave={f('major', 'Major', true)} label="Major" /> : null;
  const minor = edu.minor ? <E value={edu.minor} onSave={f('minor', 'Minor', true)} label="Minor" /> : null;
  const extrasNode = <E value={extras.join(', ')} onSave={f('extracurriculars')} label="Extracurriculars, separated by commas" />;
  const coursesNode = <E value={courses.join(', ')} onSave={f('coursework')} label="Relevant coursework, separated by commas" />;

  if (config.educationStyle === 'majors') {
    const multi = /&|,| and /i.test(edu.major ?? '');
    return (
      <div className="r-entry">
        <Row className="r-org-row" left={<strong>{school}</strong>} right={location} />
        {(line2Left || grad) && <Row className="r-role-row" left={line2Left} right={grad} />}
        {(degree || major || minor) && (
          <p className="r-line">
            {(degree || major) && <><strong>{multi ? 'Majors:' : 'Major:'}</strong> {degree}{degree && major ? ' ' : ''}{major}</>}
            {(degree || major) && minor ? ' ' : ''}
            {minor && <><strong>Minor:</strong> {minor}</>}
          </p>
        )}
        {extras.length > 0 && <p className="r-line"><strong>Extracurriculars:</strong> {extrasNode}</p>}
        {courses.length > 0 && <p className="r-line"><strong>Relevant Coursework:</strong> {coursesNode}</p>}
      </div>
    );
  }

  const degreeText = degree && major ? <>{degree} in {major}</> : degree || major;
  return (
    <div className="r-entry">
      <Row className="r-org-row" right={location} left={
        <strong>{school}{degreeText && <>{' | '}{degreeText}</>}{minor && <>{degreeText ? ', ' : ' | '}Minor in {minor}</>}</strong>
      } />
      {(line2Left || grad) && <Row className="r-role-row" left={line2Left} right={grad} />}
      {extras.length > 0 && <p className="r-line r-italic">Extracurriculars: {extrasNode}</p>}
      {courses.length > 0 && <p className="r-line r-italic">Relevant Coursework: {coursesNode}</p>}
    </div>
  );
}

function Entry({ entry, config }) {
  const sv = useSavers();
  // While editing, a just-created empty bullet stays visible so you can type into it.
  const bullets = entry.bullets.filter((b) => b.text.trim() || (sv && b.id === sv.ctx.newBulletId));
  const fld = (field, label) => sv?.entry(entry.id, field, label);
  return (
    <div className="r-entry">
      <Row className="r-org-row" left={<strong><E value={entry.organization} onSave={fld('organization', 'Organization')} label="Organization" /></strong>}
        right={entry.location ? <E value={entry.location} onSave={sv?.entry(entry.id, 'location')} label="Location" /> : null} />
      <Row className="r-role-row" left={<E value={entry.role} onSave={fld('role', 'Role')} label="Role" />} right={formatDateRange(entry.start, entry.end, config.dateStyle)} />
      {bullets.length > 0 && (
        <ul className="r-bullets">
          {bullets.map((b, i) => (
            <li key={b.id}>
              <E value={b.text.trim()} onSave={sv?.bullet(entry.id, b.id)} onEnter={sv?.newBulletAfter(entry.id, b.id)}
                editId={`b-${b.id}`} saveEmpty label={`${entry.organization} bullet ${i + 1}`} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SkillLine({ line }) {
  const sv = useSavers();
  return <p className="r-line"><strong>{SKILL_LABELS[line.key]}:</strong> <E value={line.text} onSave={sv?.skill(line.key)} label={SKILL_LABELS[line.key]} /></p>;
}

function BlankSpace() {
  return <p className="r-placeholder" aria-hidden="true">[add your entries here]</p>;
}

/**
 * mode: "full"  — everything the member has entered
 *       "blank" — header + education, other sections labeled and empty (placeholder shows on screen only)
 */
export default function Resume({ resume, templateId, mode = 'full' }) {
  const config = TEMPLATES[templateId] ?? TEMPLATES.A;
  const sections = mode === 'blank'
    ? config.blankSections.map((k) => ({ key: k, title: sectionTitle(k, resume, config), entries: [] }))
    : groupSections(resume, config);
  const skills = skillLines(resume, config);
  const skillsTitle = sectionTitle('Skills', resume, config);

  return (
    <article className={`resume tpl-${config.id.toLowerCase()}`} data-template={config.id} lang="en">
      <Header contact={resume.contact} config={config} />
      <Section sectionKey="Education" title={sectionTitle('Education', resume, config)}>
        {resume.education.map((edu) => <Education key={edu.id} edu={edu} config={config} />)}
      </Section>
      {sections.map((s) => (
        <Section key={s.key} sectionKey={s.key} title={s.title}>
          {mode === 'blank' ? <BlankSpace /> : s.entries.map((e) => <Entry key={e.id} entry={e} config={config} />)}
        </Section>
      ))}
      {mode === 'blank' ? (
        <Section title={skillsTitle}>
          {skills.length > 0
            ? skills.map((l) => <p key={l.key} className="r-line"><strong>{SKILL_LABELS[l.key]}:</strong> {l.text}</p>)
            : config.skillsLines
                .filter((k) => k !== 'interests' || resume.options?.showInterests !== false)
                .map((k) => <p key={k} className="r-line"><strong>{SKILL_LABELS[k]}:</strong></p>)}
        </Section>
      ) : skills.length > 0 && (
        <Section sectionKey="Skills" title={skillsTitle}>
          {skills.map((l) => <SkillLine key={l.key} line={l} />)}
        </Section>
      )}
    </article>
  );
}
