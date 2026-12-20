// Dashboard shell: sidebar (score + steps), top bar (save status, undo/redo, preview, download), workspace, live preview.
import { Outlet, useLocation, NavLink, Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useResume } from '../state/store.jsx';
import { checklist, resumeScore } from '../lib/progress.js';
import PreviewPanel from './PreviewPanel.jsx';
import Icon from './Icon.jsx';
import { usePreview } from './PreviewModal.jsx';
import { pendingStats } from '../state/drafts.js';
import { useToast } from './Toast.jsx';
import MoreMenu from './MoreMenu.jsx';
import NewResumeDialog from './NewResumeDialog.jsx';
import ScoreRing from './ScoreRing.jsx';

const NAV = [
  { path: '/template', label: 'Template', icon: 'layout' },
  { path: '/info', label: 'Contact & education', icon: 'user', needs: 'template' },
  { path: '/choice', label: 'Blank or build', icon: 'split', needs: 'info' },
  { path: '/build', label: 'Experience', icon: 'briefcase', needs: 'info' },
  { path: '/review', label: 'Review AI bullets', icon: 'message', needs: 'info' },
  { path: '/skills', label: 'Skills & interests', icon: 'list', needs: 'info' },
  { path: '/download', label: 'Download', icon: 'download', needs: 'info' },
];

const TOOLS = [
  { path: '/match', label: 'Match a job', icon: 'target', needs: 'info' },
  { path: '/versions', label: 'Versions', icon: 'layers' },
];

// Routes that show the right-hand live preview panel
const PREVIEW_ROUTES = { '/info': 'blank', '/choice': 'blank', '/build': 'full', '/review': 'full', '/skills': 'full' };

// Typing in a field keeps the browser's own undo; elsewhere Ctrl/Cmd+Z undoes the last resume change.
const isTextTarget = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

export default function Layout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { resume, saveStatus, undo, redo, canUndo, canRedo, versions, activeVersion, switchVersion } = useResume();
  const toast = useToast();
  const { items, infoValid } = checklist(resume);
  const { score, label, tips } = resumeScore(resume);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const { openPreview } = usePreview();
  const stats = pendingStats(resume);
  const reviewCount = stats.pending + stats.questions;
  const previewMode = PREVIEW_ROUTES[pathname];
  const unlocked = (n) => !n.needs || (n.needs === 'template' ? !!resume.templateId : infoValid);
  const doneFor = { '/template': !!resume.templateId, '/info': infoValid, '/choice': !!resume.path,
    '/review': resume.entries.some((e) => e.bullets.some((b) => b.source !== 'manual')) && reviewCount === 0,
    '/build': resume.entries.length > 0, '/skills': Object.values(resume.skills).some((v) => v.trim()) };
  // The blank path downloads from /blank; the Download nav item follows the member's chosen path.
  const downloadPath = resume.path === 'blank' ? '/blank' : '/download';
  const navPath = (n) => (n.path === '/download' ? downloadPath : n.path);

  const doUndo = () => { if (undo()) toast('Undone'); };
  const doRedo = () => { if (redo()) toast('Redone'); };

  useEffect(() => {
    const onKey = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || isTextTarget(document.activeElement)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); doRedo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Close the slide-over preview when moving to another step
  useEffect(() => { setPreviewOpen(false); }, [pathname]);

  return (
    <div className="shell">
      {newOpen && <NewResumeDialog initial={newOpen === 'reset' ? 'reset' : 'new'} onClose={() => setNewOpen(false)} />}
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="sidebar" aria-label="Resume builder">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true"><Icon name="file" size={16} /></span>
          <span>PEK Resume Builder</span>
        </Link>

        <div className="version-switch">
          <label htmlFor="version-select"><Icon name="layers" size={14} /> Version</label>
          <div className="vs-row">
            <select id="version-select" value={activeVersion.id}
              onChange={(e) => { const v = versions.find((x) => x.id === e.target.value); if (switchVersion(e.target.value)) toast(`Opened “${v.name}”`, 'ok'); }}>
              {versions.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
            <Link to="/versions" className="vs-manage">Manage</Link>
          </div>
        </div>

        <div className="score-card">
          <ScoreRing value={score} />
          <div className="score-text">
            <span className="score-label">Resume score</span>
            <strong>{label}</strong>
            {tips[0]
              ? <Link to={tips[0].route} className="score-tip">Next: {tips[0].text}</Link>
              : <span className="score-tip done">Looks great. Download when ready.</span>}
          </div>
        </div>

        <nav aria-label="Steps">
          <ol className="nav-list">
            {NAV.map((n, i) => {
              const open = unlocked(n);
              const done = doneFor[n.path];
              return (
                <li key={n.path}>
                  {open ? (
                    <NavLink to={navPath(n)} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                      <span className={`nav-num ${done ? 'done' : ''}`} aria-hidden="true">{done ? <Icon name="check" size={14} /> : i + 1}</span>
                      <span>{n.label}</span>
                      {n.path === '/review' && reviewCount > 0 && <span className="nav-count" aria-label={`${reviewCount} waiting`}>{reviewCount}</span>}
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
          <p className="nav-group" id="tools-title">Tools</p>
          <ul className="nav-list" aria-labelledby="tools-title">
            {TOOLS.map((t) => (
              <li key={t.path}>
                {(!t.needs || infoValid) ? (
                  <NavLink to={t.path} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                    <span className="nav-num tool" aria-hidden="true"><Icon name={t.icon} size={14} /></span><span>{t.label}</span>
                  </NavLink>
                ) : (
                  <span className="nav-item locked" aria-disabled="true">
                    <span className="nav-num tool" aria-hidden="true"><Icon name={t.icon} size={14} /></span><span>{t.label}</span>
                    <span className="visually-hidden"> (finish contact & education first)</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <div className="sidebar-foot">
          <p className="fineprint">
            Not affiliated with any employer. No guarantee of results. AI drafts are suggestions; you're responsible for what's on your resume.
          </p>
        </div>
      </aside>

      <div className="content">
        <header className="topbar">
          <div className="topbar-left">
            <span className={`save-status ${saveStatus}`} role="status" aria-live="polite">
              <span className="dot" aria-hidden="true" />
              {saveStatus === 'error' ? 'Not saved: storage full or blocked' : saveStatus === 'saving' ? 'Saving…'
                : <><span className="hide-sm">Saved in this browser</span><span className="show-sm">Saved</span></>}
            </span>
          </div>
          <div className="topbar-right">
            <div className="btn-group" role="group" aria-label="History">
              <button type="button" className="icon-btn" onClick={doUndo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)"><Icon name="undo" /></button>
              <button type="button" className="icon-btn" onClick={doRedo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Icon name="redo" /></button>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" aria-label="New resume or reset" title="Start a new resume or reset this one" onClick={() => setNewOpen(true)}>
              <Icon name="plus" size={16} /><span className="hide-sm">New</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" aria-label="Compare templates" title="Compare templates" onClick={() => openPreview({ tab: 'templates' })}>
              <Icon name="layout" size={16} /><span className="hide-sm">Templates</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" aria-label="Preview resume" title="Preview resume" onClick={() => openPreview({ tab: 'resume' })}>
              <Icon name="eye" size={16} /><span className="hide-sm">Preview</span>
            </button>
            <button type="button" className="btn btn-primary btn-sm" aria-label="Download PDF" disabled={!infoValid}
              title={infoValid ? undefined : 'Finish contact & education first'}
              onClick={() => navigate(`${downloadPath}?print=1`)}>
              <Icon name="download" size={16} /><span className="hide-xs">Download PDF</span>
            </button>
            <MoreMenu onNewResume={(mode) => setNewOpen(mode)} />
          </div>
        </header>

        <div className={`workspace ${previewMode ? 'with-preview' : ''}`}>
          <main id="main" className="main" tabIndex={-1}>
            <Outlet />
          </main>
          {previewMode && (
            <>
              <button type="button" className="btn btn-secondary preview-toggle" aria-expanded={previewOpen} onClick={() => setPreviewOpen((v) => !v)}>
                <Icon name="eye" /> {previewOpen ? 'Hide preview' : 'Live preview'}
              </button>
              <PreviewPanel mode={previewMode} items={items} tips={tips} className={previewOpen ? 'open' : ''} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
