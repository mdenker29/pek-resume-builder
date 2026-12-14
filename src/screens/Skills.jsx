import { useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { TextField } from '../components/fields.jsx';
import Icon from '../components/Icon.jsx';
import PageHeader from '../components/PageHeader.jsx';

export default function Skills() {
  const { resume, update } = useResume();
  const navigate = useNavigate();
  const set = (k) => (v) => update((r) => { r.skills[k] = v; });
  const showInterests = resume.options?.showInterests !== false;
  return (
    <div className="screen form">
      <PageHeader step="Step 6 of 7" title="Skills & interests">
        Short lists, separated by commas or semicolons. Leave any of them blank to leave that line off.
      </PageHeader>
      <fieldset className="card">
        <legend>Skills & interests</legend>
        <TextField id="skills-skills" label="Skills" value={resume.skills.skills} onChange={set('skills')}
          placeholder="Excel; Python; Public Speaking; Spanish (conversational)" hint="Tools, languages, certifications." />
        <TextField id="skills-awards" label="Awards" value={resume.skills.awards} onChange={set('awards')}
          placeholder="Dean's List; Eagle Scout" hint="Separate awards with semicolons (an award name may contain a comma)." />
        <label className="toggle field">
          <input type="checkbox" checked={showInterests}
            onChange={(e) => update((r) => { r.options = { ...r.options, showInterests: e.target.checked }; })} />
          <span>Include an Interests line</span>
        </label>
        {showInterests && (
          <TextField id="skills-interests" label="Interests" value={resume.skills.interests} onChange={set('interests')}
            placeholder="Marathon running, Chess, Cooking" />
        )}
        <TextField id="skills-activities" label="Activities" value={resume.skills.activities} onChange={set('activities')}
          placeholder="Club Baseball, Pre-Med Society" hint="Only the Navy Classic template prints this line." />
      </fieldset>
      <div className="actions step-actions">
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/build')}><Icon name="arrowLeft" size={16} /> Experience</button>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/download')}>Review & download <Icon name="arrowRight" size={16} /></button>
      </div>
    </div>
  );
}
