import { useNavigate } from 'react-router-dom';
import { useMemo } from 'react';
import { useResume } from '../state/store.jsx';
import { TEMPLATES, TEMPLATE_IDS } from '../templates/configs.js';
import { sampleResume } from '../state/defaults.js';
import Resume from '../templates/Resume.jsx';
import ScaledPage from '../components/ScaledPage.jsx';
import PageHeader from '../components/PageHeader.jsx';

export default function PickTemplate() {
  const { resume, update } = useResume();
  const navigate = useNavigate();
  const sample = useMemo(sampleResume, []);
  const choose = (id) => update((r) => { r.templateId = id; });

  return (
    <div className="screen">
      <PageHeader step="Step 1 of 6" title="Choose a template">
        All three are one-page, single-column and readable by applicant tracking systems. You can switch any time without losing anything.
      </PageHeader>
      <div className="template-grid" role="radiogroup" aria-label="Resume templates">
        {TEMPLATE_IDS.map((id) => {
          const t = TEMPLATES[id];
          const selected = resume.templateId === id;
          return (
            <button
              key={id} type="button" role="radio" aria-checked={selected}
              className={`template-card ${selected ? 'selected' : ''}`}
              onClick={() => choose(id)}
            >
              <ScaledPage maxWidth={360}>
                <Resume resume={sample} templateId={id} />
              </ScaledPage>
              <span className="template-name">{t.name}{selected && <span className="badge">Selected</span>}</span>
              <span className="template-blurb">{t.blurb}</span>
            </button>
          );
        })}
      </div>
      <div className="actions">
        <button className="btn btn-primary" type="button" disabled={!resume.templateId} onClick={() => navigate('/info')}>
          Continue
        </button>
        {!resume.templateId && <p className="hint">Choose a template to continue.</p>}
      </div>
    </div>
  );
}
