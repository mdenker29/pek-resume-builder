// Dashboard shell: sidebar navigation (left), workspace (center), live preview panel (right).
import { Outlet, useLocation, NavLink, Link } from 'react-router-dom';
import { useState } from 'react';
import { useResume } from '../state/store.jsx';
import { checklist } from '../lib/progress.js';
import PreviewPanel from './PreviewPanel.jsx';
import Icon from './Icon.jsx';

const NAV = [
  { path: '/template', label: 'Template', icon: 'layout' },
  { path: '/info', label: 'Contact & education', icon: 'user', needs: 'template' },
  { path: '/choice', label: 'Blank or build', icon: 'split', needs: 'info' },
  { path: '/build', label: 'Experience', icon: 'briefcase', needs: 'info' },
  { path: '/skills', label: 'Skills & interests', icon: 'list', needs: 'info' },
  { path: '/download', label: 'Download', icon: 'download', needs: 'info' },
];

// Routes that show the right-hand live preview panel
const PREVIEW_ROUTES = { '/info': 'blank', '/choice': 'blank', '/build': 'full', '/skills': 'full' };

export default function Layout() {
  const { pathname } = useLocation();
  const { resume, saveStatus } = useResume();
  const { items, percent, infoValid } = checklist(resume);
  const [previewOpen, setPreviewOpen] = useState(false);
  const previewMode = PREVIEW_ROUTES[pathname];
  const unlocked = (n) => !n.needs || (n.needs === 'template' ? !!resume.templateId : infoValid);
  const doneFor = { '/template': !!resume.templateId, '/info': infoValid, '/choice': !!resume.path,
    '/build': resume.entries.length > 0, '/skills': Object.values(resume.skills).some((v) => v.trim()) };
  // The blank path downloads from /blank; the Download nav item follows the member's chosen path.
  const navPath = (n) => (n.path === '/download' && resume.path === 'blank' ? '/blank' : n.path);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="sidebar" aria-label="Resume builder">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true"><Icon name="file" size={16} /></span>
          <span>PEK Resume Builder</span>
        </Link>
        <div className="progress-block" aria-label={`Resume ${percent}% complete`}>
          <div className="progress-top"><span>Progress</span><strong>{percent}%</strong></div>
          <div className="progress-bar"><span style={{ width: `${percent}%` }} /></div>
        </div>
        <nav>
          <ol className="nav-list">
            {NAV.map((n, i) => {
              const open = unlocked(n);
              const done = doneFor[n.path];
              return (
                <li key={n.path}>
                  {open ? (
                    <NavLink to={navPath(n)} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                      <span className={`nav-num ${done ? 'done' : ''}`} aria-hidden="true">{done ? <Icon name="check" /> : i + 1}</span>
                      <span>{n.label}</span>
                      {done && <span className="visually-hidden"> (done)</span>}
                    </NavLink>
                  ) : (
                    <span className="nav-item locked" aria-disabled="true">
                      <span className="nav-num" aria-hidden="true">{i + 1}</span>
                      <span>{n.label}</span>
                      <span className="visually-hidden"> (finish the earlier steps first)</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
        <div className="sidebar-foot">
          <p className={`save-status ${saveStatus}`} role="status" aria-live="polite">
            <span className="dot" aria-hidden="true" />
            {saveStatus === 'error' ? 'Not saved: storage full or blocked' : saveStatus === 'saving' ? 'Saving…' : 'Saved in this browser'}
          </p>
          <p className="fineprint">
            Not affiliated with any employer. No guarantee of results. AI drafts are suggestions; you're responsible for what's on your resume.
          </p>
        </div>
      </aside>

      <div className={`workspace ${previewMode ? 'with-preview' : ''}`}>
        <main id="main" className="main" tabIndex={-1}>
          <Outlet />
        </main>
        {previewMode && (
          <>
            <button type="button" className="btn btn-secondary preview-toggle" aria-expanded={previewOpen} onClick={() => setPreviewOpen((v) => !v)}>
              <Icon name="eye" /> {previewOpen ? 'Hide preview' : 'Preview resume'}
            </button>
            <PreviewPanel mode={previewMode} items={items} className={previewOpen ? 'open' : ''} />
          </>
        )}
      </div>
    </div>
  );
}
