// Download page for both paths. mode "blank": header + education with empty labeled sections. mode "full": everything.
import { useState, useCallback, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
import { EditProvider } from '../templates/Editable.jsx';
import { useToast } from '../components/Toast.jsx';

export default function Download({ mode }) {
  const { resume, update } = useResume();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tipOpen, setTipOpen] = useState(false);
  // The top bar's "Download PDF" links here with ?print=1: open the save-as-PDF steps right away.
  useEffect(() => {
    if (params.get('print') === '1') { setTipOpen(true); setParams({}, { replace: true }); }
  }, [params, setParams]);
  const [fill, setFill] = useState(null);
  const onMeasure = useCallback((f) => setFill(f), []);
  const id = resume.templateId;
  const blank = mode === 'blank';
  const over = fill != null && fill > 1;
  const toast = useToast();
  const [editing, setEditing] = useState(true);
  const [zoom, setZoom] = useState('fit');
  const [newBulletId, setNewBulletId] = useState(null);
  const focusLater = useCallback((editId) => setTimeout(() => {
    const el = document.querySelector(`.preview-large [data-edit-id="${editId}"]`);
    el?.focus();
  }, 30), []);
  const page = <Resume resume={resume} templateId={id} mode={mode} />;

  return (
    <div className="screen">
      <PageHeader step={blank ? 'Download' : 'Step 7 of 7'} title={blank ? 'Your blank template' : 'Review & download'}>
        {blank
          ? 'Header and education filled in; the other sections are labeled and empty. The gray "add your entries here" text won\'t appear in the PDF.'
          : 'Click any text on the page to fix it right there. Switch templates freely; everything carries over. Check the page-fit meter, then download.'}
      </PageHeader>
      {over && (
        <div className="banner banner-warn" role="alert">
          Your resume runs past one page. Recruiters expect one page from students: trim a bullet or two, or try the Ruled Traditional template, which fits the most.
          {!blank && <> <button type="button" className="link-btn" onClick={() => navigate('/build')}>Edit experience</button></>}
        </div>
      )}
      <div className={`download-grid ${zoom === 'large' ? 'large' : ''}`}>
        <div className={`panel preview-large ${editing ? 'editing' : ''}`}>
          <div className="preview-tools">
            <label className="toggle toggle-compact">
              <input type="checkbox" checked={editing} onChange={(e) => setEditing(e.target.checked)} />
              <span><Icon name="edit" size={14} /> Edit on the page</span>
            </label>
            <div className="switcher" role="radiogroup" aria-label="Zoom">
              <button type="button" role="radio" aria-checked={zoom === 'fit'} className={`switch-btn ${zoom === 'fit' ? 'on' : ''}`} onClick={() => setZoom('fit')}>Fit</button>
              <button type="button" role="radio" aria-checked={zoom === 'large'} className={`switch-btn ${zoom === 'large' ? 'on' : ''}`} onClick={() => setZoom('large')}><Icon name="zoom" size={14} /> Large</button>
            </div>
          </div>
          {editing && (
            <p className="edit-hint">
              <span className="edit-hint-dot" aria-hidden="true" />{' '}
              Click text to edit. <kbd>Enter</kbd> saves{blank ? '' : <>; in a bullet it starts a new one</>}. <kbd>Esc</kbd> undoes. Empty a bullet to delete it.
              Dates, links and your address are changed on {blank ? 'the Contact & education step' : 'their steps'}.
            </p>
          )}
          <ScaledPage onMeasure={onMeasure} interactive={editing} minScale={zoom === 'large' ? 0.75 : 0.1} label={`${editing ? 'Editable preview' : 'Preview'} of your ${TEMPLATES[id].name} resume`}>
            {editing
              ? <EditProvider update={update} notify={(m) => toast(m, 'warn')} focusLater={focusLater} newBulletId={newBulletId} setNewBulletId={setNewBulletId}>{page}</EditProvider>
              : page}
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
            {blank
              ? <button type="button" className="btn btn-ghost btn-block" onClick={() => { update((r) => { r.path = 'build'; }); navigate('/build'); }}>Build it out instead</button>
              : <button type="button" className="btn btn-ghost btn-block" onClick={() => navigate('/build')}>Back to experience</button>}
          </div>
        </div>
      </div>
      {tipOpen && <PdfTip onCancel={() => setTipOpen(false)} onContinue={() => { setTipOpen(false); setTimeout(() => printResume(resume.contact.fullName), 50); }} />}
      <PrintResume><Resume resume={resume} templateId={id} mode={mode} /></PrintResume>
    </div>
  );
}
