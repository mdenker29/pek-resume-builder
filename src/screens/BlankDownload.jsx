import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { TEMPLATES, TEMPLATE_IDS } from '../templates/configs.js';
import Resume from '../templates/Resume.jsx';
import ScaledPage from '../components/ScaledPage.jsx';
import PrintResume, { printResume } from '../components/PrintResume.jsx';
import TemplateSwitcher from '../components/TemplateSwitcher.jsx';
import PdfTip from '../components/PdfTip.jsx';
import PageHeader from '../components/PageHeader.jsx';
import PageFit from '../components/PageFit.jsx';
import Icon from '../components/Icon.jsx';

export default function BlankDownload() {
  const { resume, update } = useResume();
  const navigate = useNavigate();
  const [tipOpen, setTipOpen] = useState(false);
  const [fill, setFill] = useState(null);
  const onMeasure = useCallback((f) => setFill(f), []);
  const id = resume.templateId;

  return (
    <div className="screen">
      <PageHeader step="Step 5 of 5" title="Your blank template"
        actions={<button type="button" className="btn btn-primary" onClick={() => setTipOpen(true)}><Icon name="download" /> Download PDF</button>}>
        Header and education filled in; the other sections are labeled and empty. The gray "add your entries here" text won't appear in the PDF.
      </PageHeader>
      <div className="download-grid">
        <div className="panel preview-large">
          <ScaledPage onMeasure={onMeasure} label={`Preview of your blank ${TEMPLATES[id].name} resume`}>
            <Resume resume={resume} templateId={id} mode="blank" />
          </ScaledPage>
        </div>
        <div className="side-stack">
          <div className="panel">
            <h2>Template</h2>
            <TemplateSwitcher value={id} onChange={(t) => update((r) => { r.templateId = t; })} ids={TEMPLATE_IDS} names={TEMPLATES} />
            <p className="muted small">{TEMPLATES[id].blurb}</p>
          </div>
          <div className="panel">
            <h2>Sections</h2>
            <label className="toggle">
              <input type="checkbox" checked={resume.options?.showInterests !== false}
                onChange={(e) => update((r) => { r.options = { ...r.options, showInterests: e.target.checked }; })} />
              <span>Include an Interests line</span>
            </label>
            <p className="muted small">Some recruiters like a short interests line as a conversation starter; others prefer the space for experience.</p>
          </div>
          <div className="panel"><PageFit fill={fill} /></div>
          <div className="panel">
            <h2>Export</h2>
            <p className="muted small">Text-based PDF: selectable and readable by applicant tracking systems. One US Letter page.</p>
            <button type="button" className="btn btn-primary btn-block" onClick={() => setTipOpen(true)}><Icon name="download" /> Download PDF</button>
            <button type="button" className="btn btn-ghost btn-block" onClick={() => navigate('/build')}>Build it out instead</button>
          </div>
        </div>
      </div>
      {tipOpen && <PdfTip onCancel={() => setTipOpen(false)} onContinue={() => { setTipOpen(false); setTimeout(() => printResume(resume.contact.fullName), 50); }} />}
      <PrintResume><Resume resume={resume} templateId={id} mode="blank" /></PrintResume>
    </div>
  );
}
