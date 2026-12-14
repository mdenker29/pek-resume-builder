// Right-hand live preview: template switcher, the real page, a one-page meter and the checklist.
import { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { TEMPLATES, TEMPLATE_IDS } from '../templates/configs.js';
import Resume from '../templates/Resume.jsx';
import ScaledPage from './ScaledPage.jsx';
import PageFit from './PageFit.jsx';
import Icon from './Icon.jsx';
import { usePreview } from './PreviewModal.jsx';

export default function PreviewPanel({ mode, items, tips = [], className = '' }) {
  const { resume, update } = useResume();
  const { openPreview } = usePreview();
  const [fill, setFill] = useState(null);
  const onMeasure = useCallback((f) => setFill(f), []);
  const id = resume.templateId ?? 'A';
  return (
    <aside className={`preview-panel ${className}`} aria-label="Live preview">
      <div className="panel">
        <div className="panel-head">
          <h2>Live preview</h2>
          <select aria-label="Template" value={id} onChange={(e) => update((r) => { r.templateId = e.target.value; })}>
            {TEMPLATE_IDS.map((t) => <option key={t} value={t}>{TEMPLATES[t].name}</option>)}
          </select>
        </div>
        <button type="button" className="preview-click" onClick={() => openPreview({ tab: 'resume' })} aria-label="Open large preview">
          <ScaledPage onMeasure={onMeasure}>
            <Resume resume={resume} templateId={id} mode={mode} />
          </ScaledPage>
          <span className="preview-hint"><Icon name="zoom" size={14} /> Click to enlarge</span>
        </button>
        <PageFit fill={fill} />
      </div>
      {tips.length > 0 && (
        <div className="panel">
          <h2>How to improve</h2>
          <ul className="tips">
            {tips.slice(0, 4).map((t) => (
              <li key={t.text}><Link to={t.route}>{t.text}</Link><Icon name="arrowRight" size={14} /></li>
            ))}
          </ul>
        </div>
      )}
      <div className="panel">
        <h2>Checklist</h2>
        <ul className="checklist">
          {items.map((it) => (
            <li key={it.id} className={it.done ? 'done' : ''}>
              <Icon name={it.done ? 'check' : 'circle'} size={16} />
              {it.done ? <span>{it.label}</span> : <Link to={it.route}>{it.label}</Link>}
              {it.optional && <span className="tag">optional</span>}
              <span className="visually-hidden">{it.done ? ' (done)' : ' (to do)'}</span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
