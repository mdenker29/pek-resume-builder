// Home screen: hero with an interactive fan of the three real templates, a "notes → bullet" demo,
// how it works, a short FAQ and a final call to action. No AI calls happen here; the demo is scripted.
import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useResume } from '../state/store.jsx';
import { sampleResume } from '../state/defaults.js';
import { TEMPLATES, TEMPLATE_IDS } from '../templates/configs.js';
import Resume from '../templates/Resume.jsx';
import ScaledPage from '../components/ScaledPage.jsx';
import Icon from '../components/Icon.jsx';

// Example notes and the kind of bullet the builder drafts from them (illustrative, written by hand).
const DEMOS = [
  {
    label: 'Gym job',
    notes: 'I coach about 12 clients a week at the campus gym and help run the intro lifting class on Saturdays.',
    bullet: 'Coach 12 clients weekly on strength programs and facilitate Saturday intro lifting classes',
    flag: "added 'facilitate': you said you help run it. Approve if that's fair.",
  },
  {
    label: 'Chapter role',
    notes: 'I organized study sessions for the chapter before midterms. Usually around 15 people came.',
    bullet: 'Organized weekly pre-midterm study sessions for 15 chapter members',
    flag: null,
  },
  {
    label: 'Social media',
    notes: "I made the posts for our chapter's Instagram for events.",
    bullet: "Designed event graphics and posts for the chapter's Instagram",
    question: 'About how many followers or posts? A number makes this stronger.',
  },
];

const STATS = [['3', 'proven templates'], ['1', 'page, ATS-readable'], ['$0', 'no account needed'], ['~15', 'minutes start to finish']];

const FAQ = [
  ['Is it really free?', 'Yes. No account, no payment, nothing to install. The AI runs on a free plan and simply pauses for the day if the chapter hits its limit.'],
  ['Where is my resume saved?', "Only in this browser on this device. Nothing is stored on a server. Use More → Save a backup file to keep a copy or move to another computer."],
  ['What does the AI see?', "Only each entry's role title and your \"what did you do\" notes. Never your name, contact info, school, organizations or dates."],
  ['Will it make things up?', "It's told to make your wording as strong as the truth allows, and never to invent numbers, titles, awards or results. Anything that stretches what you wrote is highlighted so you can approve, edit or reject it."],
];

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function TypedText({ text }) {
  const [n, setN] = useState(() => (reducedMotion() ? text.length : 0));
  useEffect(() => {
    if (reducedMotion()) { setN(text.length); return undefined; }
    setN(0);
    const id = setInterval(() => setN((v) => (v >= text.length ? (clearInterval(id), v) : v + 2)), 18);
    return () => clearInterval(id);
  }, [text]);
  const done = n >= text.length;
  return <span><span className="visually-hidden">{text}</span><span aria-hidden="true">{text.slice(0, n)}</span>{!done && <span className="caret" aria-hidden="true" />}</span>;
}

function Demo() {
  const [i, setI] = useState(0);
  const d = DEMOS[i];
  const [shown, setShown] = useState(false);
  useEffect(() => { setShown(false); const t = setTimeout(() => setShown(true), reducedMotion() ? 0 : Math.min(1600, d.bullet.length * 9 + 200)); return () => clearTimeout(t); }, [i, d.bullet.length]);
  return (
    <section className="lp-section lp-demo" aria-labelledby="demo-title">
      <div className="lp-section-head">
        <p className="eyebrow">See it work</p>
        <h2 id="demo-title">From rough notes to a resume bullet</h2>
        <p className="muted">Write what you did in plain words. The builder drafts strong bullets, and you decide what goes on the page.</p>
      </div>
      <div className="demo-tabs" role="tablist" aria-label="Examples">
        {DEMOS.map((x, k) => (
          <button key={x.label} type="button" role="tab" aria-selected={k === i} className={k === i ? 'on' : ''} onClick={() => setI(k)}>{x.label}</button>
        ))}
      </div>
      <div className="demo-grid" role="tabpanel" aria-live="polite">
        <div className="demo-card demo-notes">
          <span className="demo-label"><Icon name="message" size={14} /> What you wrote</span>
          <p>“{d.notes}”</p>
        </div>
        <div className="demo-arrow" aria-hidden="true"><Icon name="arrowRight" size={22} /></div>
        <div className="demo-card demo-bullet">
          <span className="demo-label"><Icon name="file" size={14} /> On your resume</span>
          <p className="demo-bullet-text">• <TypedText key={i} text={d.bullet} /></p>
          <div className={`demo-after ${shown ? 'in' : ''}`}>
            {d.flag && <p className="demo-flag"><Icon name="flag" size={14} /> {d.flag}</p>}
            {d.question && <p className="demo-q"><Icon name="message" size={14} /> {d.question}</p>}
            <div className="demo-actions" aria-hidden="true">
              <span className="fake-btn ok"><Icon name="check" size={14} /> Approve</span>
              <span className="fake-btn"><Icon name="edit" size={14} /> Edit</span>
              <span className="fake-btn no"><Icon name="x" size={14} /> Reject</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function TemplateFan({ onUse }) {
  const sample = useMemo(sampleResume, []);
  const [front, setFront] = useState('A');
  const [hover, setHover] = useState(null);
  const wrap = useRef(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const order = TEMPLATE_IDS.filter((id) => id !== front);
  const slot = { [order[0]]: 'left', [front]: 'center', [order[1]]: 'right' };

  const onMove = (e) => {
    if (reducedMotion()) return;
    const r = wrap.current.getBoundingClientRect();
    setTilt({ x: ((e.clientX - r.left) / r.width - 0.5) * 6, y: ((e.clientY - r.top) / r.height - 0.5) * -6 });
  };

  return (
    <div className="fan-wrap">
      <div ref={wrap} className="fan" onPointerMove={onMove} onPointerLeave={() => { setTilt({ x: 0, y: 0 }); setHover(null); }}
        style={{ '--tx': `${tilt.x}deg`, '--ty': `${tilt.y}deg` }}>
        {TEMPLATE_IDS.map((id) => (
          <button key={id} type="button" className={`fan-card ${slot[id]} ${hover === id ? 'hover' : ''}`}
            onClick={() => setFront(id)} onPointerEnter={() => setHover(id)} onFocus={() => setHover(id)} onBlur={() => setHover(null)}
            aria-label={`Show the ${TEMPLATES[id].name} template in front`} aria-pressed={front === id} tabIndex={-1}>
            <ScaledPage maxWidth={300}><Resume resume={sample} templateId={id} /></ScaledPage>
          </button>
        ))}
      </div>
      <div className="switcher fan-switch" role="radiogroup" aria-label="Template">
        {TEMPLATE_IDS.map((id) => (
          <button key={id} type="button" role="radio" aria-checked={front === id} className={`switch-btn ${front === id ? 'on' : ''}`} onClick={() => setFront(id)}>
            <span className={`tpl-swatch sw-${id.toLowerCase()}`} aria-hidden="true" />{TEMPLATES[id].name}
          </button>
        ))}
      </div>
      <div className="fan-caption">
        <span className="muted">{TEMPLATES[front].blurb}</span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onUse(front)}>Start with this one <Icon name="arrowRight" size={14} /></button>
      </div>
    </div>
  );
}

export default function Landing() {
  const { resume, update } = useResume();
  const navigate = useNavigate();
  const canContinue = resume.templateId && resume.lastRoute && resume.lastRoute !== '/';
  const useTemplate = (id) => { update((r) => { r.templateId = id; }); navigate('/info'); };

  return (
    <div className="landing">
      <header className="landing-top">
        <span className="brand"><span className="brand-mark" aria-hidden="true"><Icon name="file" size={16} /></span><span>PEK Resume Builder</span></span>
        <nav className="landing-nav" aria-label="Page">
          <a href="#demo-title">How it works</a>
          <a href="#faq-title">FAQ</a>
          {canContinue
            ? <Link className="btn btn-secondary btn-sm" to={resume.lastRoute}>Continue my resume</Link>
            : <Link className="btn btn-primary btn-sm" to="/template">Start</Link>}
        </nav>
      </header>

      <main id="main" className="landing-body">
        <section className="lp-hero">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-dot" aria-hidden="true" /> For Phi Epsilon Kappa members</p>
            <h1>Your resume, <span className="hl">done tonight.</span></h1>
            <p className="hero-lede">Pick a template, add your info, and turn rough notes into strong bullets you approve. Download a clean one-page PDF in about 15 minutes.</p>
            <div className="landing-actions">
              <Link className="btn btn-primary btn-lg" to="/template">Let's jump in <Icon name="arrowRight" size={18} /></Link>
              {canContinue
                ? <Link className="btn btn-secondary btn-lg" to={resume.lastRoute}>Continue where I left off</Link>
                : <Link className="btn btn-secondary btn-lg" to="/import"><Icon name="upload" size={18} /> Import my resume</Link>}
            </div>
            {canContinue && <p className="hero-import"><Link to="/import"><Icon name="upload" size={14} /> Have a resume already? Import it</Link></p>}
            <ul className="stat-strip">
              {STATS.map(([n, t]) => <li key={t}><strong>{n}</strong><span>{t}</span></li>)}
            </ul>
          </div>
          <TemplateFan onUse={useTemplate} />
        </section>

        <Demo />

        <section className="lp-section" aria-labelledby="how-title">
          <div className="lp-section-head">
            <p className="eyebrow">How it works</p>
            <h2 id="how-title">Four steps, one page</h2>
          </div>
          <ol className="how-grid">
            {[
              ['layout', 'Pick a template', 'Three layouts rebuilt from resumes PEK members already use. Switch any time.'],
              ['user', 'Add your info', 'Contact and education, with the format checked as you type.'],
              ['edit', 'Describe your experience', 'Write bullets yourself, or let AI draft them. Nothing is added until you approve it.'],
              ['download', 'Download the PDF', 'Edit right on the page, check it fits on one page, and save a real text PDF.'],
            ].map(([icon, title, text], k) => (
              <li key={title} className="how-card">
                <span className="how-num" aria-hidden="true">{k + 1}</span>
                <span className="how-icon"><Icon name={icon} size={20} /></span>
                <strong>{title}</strong>
                <span className="muted">{text}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-section lp-faq" aria-labelledby="faq-title">
          <div className="lp-section-head">
            <p className="eyebrow">Questions</p>
            <h2 id="faq-title">Good to know</h2>
          </div>
          <div className="faq">
            {FAQ.map(([q, a]) => (
              <details key={q}><summary>{q}<Icon name="down" size={16} /></summary><p>{a}</p></details>
            ))}
          </div>
        </section>

        <section className="lp-cta">
          <h2>Ready when you are.</h2>
          <p>Free, private, and saved in your browser as you go.</p>
          <Link className="btn btn-lg btn-light" to="/template">Build my resume <Icon name="arrowRight" size={18} /></Link>
        </section>
      </main>

      <footer className="landing-foot">
        Not affiliated with any employer. No guarantee of results. AI drafts are suggestions; you're responsible for what's on your resume.
      </footer>
    </div>
  );
}
