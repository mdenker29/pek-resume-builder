import { useNavigate } from 'react-router-dom';
import { useMemo } from 'react';
import { useResume } from '../state/store.jsx';
import { TEMPLATES, TEMPLATE_IDS } from '../templates/configs.js';
import { sampleResume } from '../state/defaults.js';
import Resume from '../templates/Resume.jsx';
import ScaledPage from '../components/ScaledPage.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { usePreview } from '../components/PreviewModal.jsx';
import Icon from '../components/Icon.jsx';

export default function PickTemplate() {
  const { resume, update } = useResume();
  const navigate = useNavigate();
  const sample = useMemo(sampleResume, []);
  const { openPreview } = usePreview();
  const choose = (id) => update((r) => { r.templateId = id; });

  return (
    <div className="screen">
      <PageHeader step="Step 1 of 7" title="Choose a template">
        All three are one-page, single-column and readable by applicant tracking systems. You can switch any time without losing anything.
      </PageHeader>
      <button type="button" className="import-banner" onClick={() => navigate('/import')}>
        <Icon name="upload" size={18} />
        <span><strong>Already have a resume?</strong> Import a PDF or Word file and edit it here instead of starting from scratch.</span>
        <Icon name="arrowRight" size={16} />
      </button>
      <div className="template-grid" role="radiogroup" aria-label="Resume templates">
        {TEMPLATE_IDS.map((id) => {
          const t = TEMPLATES[id];
          const selected = resume.templateId === id;
          return (
            <div key={id} className={`template-card tc-${id.toLowerCase()} ${selected ? 'selected' : ''}`}>
              <button type="button" role="radio" aria-checked={selected} className="tc-select" onClick={() => choose(id)}>
                <span className="tc-thumb">
                  <ScaledPage maxWidth={360}>
                    <Resume resume={sample} templateId={id} />
                  </ScaledPage>
                </span>
                <span className="template-name"><span className={`tpl-swatch sw-${id.toLowerCase()}`} aria-hidden="true" />{t.name}{selected && <span className="badge">Selected</span>}</span>
                <span className="template-blurb">{t.blurb}</span>
              </button>
              <button type="button" className="btn btn-ghost btn-sm tc-preview" onClick={() => openPreview({ tab: 'resume', templateId: id })}>
                <Icon name="zoom" size={16} /> Preview full size
              </button>
            </div>
          );
        })}
      </div>
      <div className="actions step-actions">
        <button className="btn btn-secondary" type="button" onClick={() => openPreview({ tab: 'templates' })}><Icon name="layout" size={16} /> Compare side by side</button>
        <button className="btn btn-primary" type="button" disabled={!resume.templateId} onClick={() => navigate('/info')}>
          Continue <Icon name="arrowRight" size={16} />
        </button>
        {!resume.templateId && <p className="hint">Choose a template to continue.</p>}
      </div>
    </div>
  );
}
