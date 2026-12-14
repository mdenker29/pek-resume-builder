import { Link } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { TEMPLATES, TEMPLATE_IDS } from '../templates/configs.js';
import { useResume } from '../state/store.jsx';
import { sampleResume } from '../state/defaults.js';
import Resume from '../templates/Resume.jsx';
import ScaledPage from '../components/ScaledPage.jsx';
import Icon from '../components/Icon.jsx';

const FEATURES = [
  ['layout', 'Three proven templates', 'Clean, one-page layouts built from formats PEK members already use.'],
  ['edit', 'Bullets that you approve', 'Optional AI drafting turns your notes into bullets. Nothing is added until you approve it.'],
  ['download', 'ATS-ready PDF', 'Real, selectable text that applicant tracking systems can read.'],
];

export default function Landing() {
  const { resume } = useResume();
  const sample = useMemo(sampleResume, []);
  const [tpl, setTpl] = useState('A');
  const canContinue = resume.templateId && resume.lastRoute && resume.lastRoute !== '/';
  return (
    <div className="landing">
      <header className="landing-top">
        <span className="brand"><span className="brand-mark" aria-hidden="true"><Icon name="file" size={16} /></span><span>PEK Resume Builder</span></span>
      </header>
      <main id="main" className="landing-main">
        <div className="hero-copy">
          <p className="page-step">For Phi Epsilon Kappa members</p>
          <h1>Build your resume in about 15 minutes.</h1>
          <p className="hero-lede">Pick a template, add your info and download a clean one-page PDF. Free, no account, and your work is saved in your browser.</p>
          <div className="landing-actions">
            <Link className="btn btn-primary btn-lg" to="/template">Let's jump in</Link>
            {canContinue && <Link className="btn btn-secondary btn-lg" to={resume.lastRoute}>Continue where I left off</Link>}
          </div>
          <ol className="how-steps" aria-label="How it works">
            <li><span>1</span>Pick a template</li>
            <li><span>2</span>Add your info and experience</li>
            <li><span>3</span>Approve bullets, download PDF</li>
          </ol>
          <ul className="features">
            {FEATURES.map(([icon, title, text]) => (
              <li key={title}><span className="feature-icon"><Icon name={icon} /></span><div><strong>{title}</strong><span>{text}</span></div></li>
            ))}
          </ul>
        </div>
        <div className="hero-side">
          <div className="switcher hero-switch" role="radiogroup" aria-label="Preview a template">
            {TEMPLATE_IDS.map((id) => (
              <button key={id} type="button" role="radio" aria-checked={tpl === id} className={`switch-btn ${tpl === id ? 'on' : ''}`} onClick={() => setTpl(id)}>
                <span className={`tpl-swatch sw-${id.toLowerCase()}`} aria-hidden="true" />{TEMPLATES[id].name}
              </button>
            ))}
          </div>
          <div className="hero-preview">
            <ScaledPage maxWidth={430} label={`Sample resume in the ${TEMPLATES[tpl].name} template`}><Resume resume={sample} templateId={tpl} /></ScaledPage>
          </div>
        </div>
      </main>
      <footer className="landing-foot">
        Not affiliated with any employer. No guarantee of results. AI drafts are suggestions; you're responsible for what's on your resume.
      </footer>
    </div>
  );
}
