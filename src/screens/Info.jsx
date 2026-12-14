import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { validateInfo, formatPhone } from '../lib/validate.js';
import { TextField, MonthYearField, yearRange } from '../components/fields.jsx';
import Icon from '../components/Icon.jsx';
import PageHeader from '../components/PageHeader.jsx';

const fid = (key) => `f-${key.replace('.', '-')}`;
const THIS_YEAR = new Date().getFullYear();

export default function Info() {
  const { resume, update } = useResume();
  const navigate = useNavigate();
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const c = resume.contact;
  const ed = resume.education[0];
  const errors = validateInfo(c, ed);
  const err = (key) => ((touched[key] || submitted) ? errors[key] : undefined);
  const touch = (key) => () => setTouched((t) => ({ ...t, [key]: true }));

  const setContact = (k) => (v) => update((r) => { r.contact[k] = v; });
  const setEdu = (k) => (v) => update((r) => { r.education[0][k] = v; });

  const contactProps = (k, label, extra = {}) => ({
    id: fid(`contact.${k}`), label, value: c[k], onChange: setContact(k), onBlur: touch(`contact.${k}`), error: err(`contact.${k}`), ...extra,
  });
  const eduProps = (k, label, extra = {}) => ({
    id: fid(`education.${k}`), label, value: ed[k], onChange: setEdu(k), onBlur: touch(`education.${k}`), error: err(`education.${k}`), ...extra,
  });

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    const first = Object.keys(errors)[0];
    if (first) {
      const el = document.getElementById(fid(first)) || document.getElementById(`${fid(first)}-m`);
      el?.focus();
      return;
    }
    navigate('/choice');
  };

  return (
    <form className="screen form" onSubmit={onSubmit} noValidate>
      <PageHeader step="Step 2 of 7" title="Contact & education">
        Fields marked <span className="req">*</span> are required. This stays in your browser and is never sent to the AI. Watch the preview update as you type.
      </PageHeader>

      {submitted && Object.keys(errors).length > 0 && (
        <div className="banner banner-error" role="alert">
          Please fix {Object.keys(errors).length === 1 ? 'the highlighted field' : `the ${Object.keys(errors).length} highlighted fields`} below.
        </div>
      )}

      <fieldset className="card">
        <legend>Contact</legend>
        <TextField {...contactProps('fullName', 'Full name', { required: true, autoComplete: 'name' })} />
        <div className="grid-2">
          <TextField {...contactProps('email', 'Email', { required: true, type: 'email', autoComplete: 'email', placeholder: 'name@school.edu' })} />
          <TextField {...contactProps('phone', 'Phone', {
            type: 'tel', autoComplete: 'tel', inputMode: 'tel', placeholder: '(555) 555-5555',
            onBlur: () => { touch('contact.phone')(); const f = formatPhone(c.phone); if (f && f !== c.phone) setContact('phone')(f); },
          })} />
        </div>
        <div className="grid-2">
          <TextField {...contactProps('cityState', 'City and state', { required: true, autoComplete: 'address-level2', placeholder: 'Ann Arbor, MI' })} />
          <TextField {...contactProps('street', 'Street address', { autoComplete: 'street-address', hint: 'Most students leave this off.' })} />
        </div>
        <div className="grid-2">
          <TextField {...contactProps('linkedin', 'LinkedIn', { type: 'url', inputMode: 'url', placeholder: 'linkedin.com/in/yourname' })} />
          <TextField {...contactProps('website', 'Personal website', { type: 'url', inputMode: 'url', placeholder: 'yourname.com' })} />
        </div>
      </fieldset>

      <fieldset className="card">
        <legend>Education</legend>
        <div className="grid-2">
          <TextField {...eduProps('school', 'School', { required: true, autoComplete: 'organization', placeholder: 'University of Michigan' })} />
          <TextField {...eduProps('location', 'School location', { placeholder: 'Ann Arbor, MI' })} />
        </div>
        <div className="grid-2">
          <TextField {...eduProps('degree', 'Degree', { required: true, placeholder: 'B.S.' })} />
          <TextField {...eduProps('major', 'Major(s)', { required: true, placeholder: 'Movement Science' })} />
        </div>
        <label className="toggle field">
          <input type="checkbox" checked={!!ed.hasMinor} onChange={(e) => setEdu('hasMinor')(e.target.checked)} />
          <span>I have a minor</span>
        </label>
        {ed.hasMinor && <TextField {...eduProps('minor', 'Minor', { required: true, placeholder: 'Business' })} />}
        <div className="grid-2">
          <MonthYearField
            id={fid('education.startYear')} label="Start date" month={ed.startMonth} year={ed.startYear}
            years={yearRange(THIS_YEAR - 8, THIS_YEAR + 1)} error={err('education.startYear')} onBlur={touch('education.startYear')}
            onChange={({ month, year }) => update((r) => { r.education[0].startMonth = month; r.education[0].startYear = year; })}
          />
          <MonthYearField
            id={fid('education.gradYear')} label="Graduation date" required month={ed.gradMonth} year={ed.gradYear}
            years={yearRange(THIS_YEAR - 6, THIS_YEAR + 7)} error={err('education.gradYear')} onBlur={touch('education.gradYear')}
            hint="Expected date is fine."
            onChange={({ month, year }) => update((r) => { r.education[0].gradMonth = month; r.education[0].gradYear = year; })}
          />
        </div>
        <div className="grid-2">
          <TextField {...eduProps('gpa', 'GPA', { inputMode: 'decimal', placeholder: '3.85', hint: 'Out of 4.00. Leave blank to hide it.' })} />
          <TextField {...eduProps('honors', 'Honors', { placeholder: "Dean's List" })} />
        </div>
        <TextField {...eduProps('extracurriculars', 'Extracurriculars', { hint: 'Separate with commas.' })} />
        <TextField {...eduProps('coursework', 'Relevant coursework', { hint: 'Separate with commas.' })} />
      </fieldset>

      <div className="actions step-actions">
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/template')}><Icon name="arrowLeft" size={16} /> Back</button>
        <button type="submit" className="btn btn-primary">Continue <Icon name="arrowRight" size={16} /></button>
      </div>
    </form>
  );
}
