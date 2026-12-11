// One component renders all three templates. The look comes from configs.js + a.css / b.css / c.css.
import { TEMPLATES, SKILL_LABELS } from './configs.js';
import { groupSections, skillLines, contactItems, sectionTitle } from './sections.js';
import { formatDateRange, formatGrad } from '../lib/dates.js';
import { displayUrl, hrefFor, formatGpa, splitList } from '../lib/validate.js';
import { printableBullets } from '../state/entries.js';
import './resume-base.css';
import './a.css';
import './b.css';
import './c.css';

const display = { url: displayUrl, href: hrefFor };

function Row({ left, right, className = '' }) {
  return (
    <div className={`r-row ${className}`}>
      <span className="r-left">{left}</span>
      {right ? <span className="r-right">{right}</span> : null}
    </div>
  );
}

function Header({ contact, config }) {
  const items = contactItems(contact, config, display);
  return (
    <header className="r-header">
      <h1 className="r-name">{contact.fullName || 'Your Name'}</h1>
      {items.length > 0 && (
        <p className="r-contact">
          {items.map((it, i) => (
            <span key={it.key}>
              {i > 0 && <span className="r-sep">{config.contactSep}</span>}
              {it.href ? <a href={it.href}>{it.text}</a> : it.text}
            </span>
          ))}
        </p>
      )}
    </header>
  );
}

function Section({ title, children }) {
  return (
    <section className="r-section">
      <h2 className="r-heading">{title}</h2>
      {children}
    </section>
  );
}

function Education({ edu: raw, config }) {
  const edu = raw.hasMinor === false ? { ...raw, minor: '' } : raw; // minor toggle off -> never printed
  const gpa = formatGpa(edu.gpa);
  const gpaText = gpa ? `GPA: ${gpa}${config.gpaSep}${formatGpa(edu.gpaScale) || '4.00'}` : '';
  const line2Left = [gpaText, edu.honors?.trim()].filter(Boolean).join(config.gpaSep === ' / ' ? ' | ' : ' | ');
  const grad = formatGrad(edu, config.gradStyle);
  const extras = splitList(edu.extracurriculars);
  const courses = splitList(edu.coursework);

  if (config.educationStyle === 'majors') {
    const multi = /&|,| and /i.test(edu.major ?? '');
    const majorText = [edu.degree, edu.major].filter(Boolean).join(' ');
    return (
      <div className="r-entry">
        <Row className="r-org-row" left={<strong>{edu.school}</strong>} right={edu.location} />
        {(line2Left || grad) && <Row className="r-role-row" left={line2Left} right={grad} />}
        {(majorText || edu.minor) && (
          <p className="r-line">
            {majorText && <><strong>{multi ? 'Majors:' : 'Major:'}</strong> {majorText}</>}
            {majorText && edu.minor ? ' ' : ''}
            {edu.minor && <><strong>Minor:</strong> {edu.minor}</>}
          </p>
        )}
        {extras.length > 0 && <p className="r-line"><strong>Extracurriculars:</strong> {extras.join(', ')}</p>}
        {courses.length > 0 && <p className="r-line"><strong>Relevant Coursework:</strong> {courses.join(', ')}</p>}
      </div>
    );
  }

  const degreeText = [edu.degree && edu.major ? `${edu.degree} in ${edu.major}` : edu.degree || edu.major, edu.minor && `Minor in ${edu.minor}`]
    .filter(Boolean).join(', ');
  return (
    <div className="r-entry">
      <Row className="r-org-row" left={<strong>{[edu.school, degreeText].filter(Boolean).join(' | ')}</strong>} right={edu.location} />
      {(line2Left || grad) && <Row className="r-role-row" left={line2Left} right={grad} />}
      {extras.length > 0 && <p className="r-line r-italic">Extracurriculars: {extras.join(', ')}</p>}
      {courses.length > 0 && <p className="r-line r-italic">Relevant Coursework: {courses.join(', ')}</p>}
    </div>
  );
}

function Entry({ entry, config }) {
  return (
    <div className="r-entry">
      <Row className="r-org-row" left={<strong>{entry.organization}</strong>} right={entry.location} />
      <Row className="r-role-row" left={entry.role} right={formatDateRange(entry.start, entry.end, config.dateStyle)} />
      {printableBullets(entry).length > 0 && (
        <ul className="r-bullets">
          {printableBullets(entry).map((b) => <li key={b.id}>{b.text.trim()}</li>)}
        </ul>
      )}
    </div>
  );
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
      <Section title={sectionTitle('Education', resume, config)}>
        {resume.education.map((edu) => <Education key={edu.id} edu={edu} config={config} />)}
      </Section>
      {sections.map((s) => (
        <Section key={s.key} title={s.title}>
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
        <Section title={skillsTitle}>
          {skills.map((l) => <p key={l.key} className="r-line"><strong>{SKILL_LABELS[l.key]}:</strong> {l.text}</p>)}
        </Section>
      )}
    </article>
  );
}
