// Full-screen preview, available from every screen: "Your resume" (large, zoomable) and
// "Compare templates" (all three side by side, filled with your own info).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { sampleResume } from '../state/defaults.js';
import { TEMPLATES, TEMPLATE_IDS } from '../templates/configs.js';
import Resume from '../templates/Resume.jsx';
import ScaledPage from './ScaledPage.jsx';
import PageFit from './PageFit.jsx';
import Icon from './Icon.jsx';

const PreviewContext = createContext({ openPreview: () => {} });
export const usePreview = () => useContext(PreviewContext);

export function PreviewProvider({ children }) {
  const [state, setState] = useState(null); // null | { tab, templateId }
  const openPreview = useCallback((opts = {}) => setState({ tab: opts.tab ?? 'resume', templateId: opts.templateId ?? null }), []);
  return (
    <PreviewContext.Provider value={{ openPreview }}>
      {children}
      {state && <PreviewDialog initial={state} onClose={() => setState(null)} />}
    </PreviewContext.Provider>
  );
}

function PreviewDialog({ initial, onClose }) {
  const ref = useRef(null);
  const navigate = useNavigate();
  const { resume, update } = useResume();
  const [tab, setTab] = useState(initial.tab);
  const [tpl, setTpl] = useState(initial.templateId ?? resume.templateId ?? 'A');
  const [zoom, setZoom] = useState('fit');
  const [fill, setFill] = useState(null);
  const onMeasure = useCallback((f) => setFill(f), []);

  useEffect(() => { const d = ref.current; d?.showModal?.(); return () => d?.close?.(); }, []);

  const hasInfo = !!resume.contact.fullName.trim();
  const data = useMemo(() => (hasInfo ? resume : sampleResume()), [hasInfo, resume]);
  const mode = hasInfo && (resume.entries.length === 0 || resume.path === 'blank') ? 'blank' : 'full';
  const choose = (id) => { update((r) => { r.templateId = id; }); setTpl(id); };

  return (
    <dialog ref={ref} className="preview-dialog" aria-labelledby="preview-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="pd-head">
        <h2 id="preview-title">Preview</h2>
        <div className="pd-tabs" role="tablist" aria-label="Preview type">
          <button role="tab" aria-selected={tab === 'resume'} className={tab === 'resume' ? 'on' : ''} onClick={() => setTab('resume')}>Your resume</button>
          <button role="tab" aria-selected={tab === 'templates'} className={tab === 'templates' ? 'on' : ''} onClick={() => setTab('templates')}>Compare templates</button>
        </div>
        <button type="button" className="icon-btn" aria-label="Close preview" onClick={onClose}><Icon name="x" /></button>
      </div>
      {!hasInfo && <p className="pd-note">Showing sample content. Your own info appears here as you fill it in.</p>}

      {tab === 'resume' ? (
        <div className="pd-body pd-resume">
          <div className="pd-tools">
            <div className="switcher" role="radiogroup" aria-label="Template">
              {TEMPLATE_IDS.map((id) => (
                <button key={id} type="button" role="radio" aria-checked={tpl === id} className={`switch-btn ${tpl === id ? 'on' : ''}`} onClick={() => setTpl(id)}>
                  <span className={`tpl-swatch sw-${id.toLowerCase()}`} aria-hidden="true" />{TEMPLATES[id].name}
                </button>
              ))}
            </div>
            <div className="switcher" role="radiogroup" aria-label="Zoom">
              <button type="button" role="radio" aria-checked={zoom === 'fit'} className={`switch-btn ${zoom === 'fit' ? 'on' : ''}`} onClick={() => setZoom('fit')}>Fit</button>
              <button type="button" role="radio" aria-checked={zoom === '100'} className={`switch-btn ${zoom === '100' ? 'on' : ''}`} onClick={() => setZoom('100')}><Icon name="zoom" size={14} /> 100%</button>
            </div>
            <div className="pd-fit"><PageFit fill={fill} /></div>
            {tpl !== resume.templateId && hasInfo && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => choose(tpl)}>Use {TEMPLATES[tpl].name}</button>
            )}
            {hasInfo && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => { onClose(); navigate(mode === 'blank' ? '/blank' : '/download'); }}>
                <Icon name="download" size={16} /> Go to download
              </button>
            )}
          </div>
          <div className={`pd-page ${zoom === '100' ? 'actual' : ''}`}>
            <ScaledPage maxWidth={zoom === '100' ? 816 : 680} onMeasure={onMeasure} label={`Preview of your resume in ${TEMPLATES[tpl].name}`}>
              <Resume resume={data} templateId={tpl} mode={mode} />
            </ScaledPage>
          </div>
        </div>
      ) : (
        <div className="pd-body pd-compare">
          {TEMPLATE_IDS.map((id) => {
            const current = (resume.templateId ?? 'A') === id;
            return (
              <div key={id} className={`pd-col ${current ? 'current' : ''}`}>
                <div className="pd-col-head">
                  <span className={`tpl-swatch sw-${id.toLowerCase()}`} aria-hidden="true" />
                  <strong>{TEMPLATES[id].name}</strong>
                  {current && <span className="badge">Current</span>}
                </div>
                <button type="button" className="pd-thumb" onClick={() => { setTpl(id); setTab('resume'); }} aria-label={`Open ${TEMPLATES[id].name} large`}>
                  <ScaledPage maxWidth={420}><Resume resume={data} templateId={id} mode={mode} /></ScaledPage>
                </button>
                <p className="muted small">{TEMPLATES[id].blurb}</p>
                {hasInfo ? (
                  <button type="button" className={`btn btn-sm ${current ? 'btn-secondary' : 'btn-primary'}`} disabled={current} onClick={() => choose(id)}>
                    {current ? 'Selected' : 'Use this template'}
                  </button>
                ) : (
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => { choose(id); onClose(); navigate('/info'); }}>Start with this one</button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </dialog>
  );
}
