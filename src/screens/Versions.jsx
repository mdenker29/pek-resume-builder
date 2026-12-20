// Tailored versions: separate copies of the resume for different kinds of jobs, all kept in this browser.
// Open, rename, duplicate or delete a version, and copy positions from one version into the open one.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { MAX_VERSIONS, copyEntries } from '../state/versions.js';
import { resumeScore } from '../lib/progress.js';
import { jobLabel } from '../lib/jobMatch.js';
import { TEMPLATES } from '../templates/configs.js';
import PageHeader from '../components/PageHeader.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ScoreRing from '../components/ScoreRing.jsx';
import Icon from '../components/Icon.jsx';
import { blankResume } from '../components/NewResumeDialog.jsx';
import { useToast } from '../components/Toast.jsx';

const when = (iso) => {
  if (!iso) return 'just now';
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days <= 0) return `today, ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  if (days === 1) return 'yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
};

function RenameForm({ version, onDone }) {
  const { renameVersion } = useResume();
  const [name, setName] = useState(version.name);
  const ref = useRef(null);
  useEffect(() => { ref.current?.select(); }, []);
  const save = (e) => { e.preventDefault(); if (name.trim()) renameVersion(version.id, name); onDone(); };
  return (
    <form className="rename-form" onSubmit={save}>
      <label className="visually-hidden" htmlFor={`rn-${version.id}`}>New name for {version.name}</label>
      <input id={`rn-${version.id}`} ref={ref} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && onDone()} />
      <button type="submit" className="btn btn-primary btn-sm" disabled={!name.trim()}>Save</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>Cancel</button>
    </form>
  );
}

function CopyDialog({ from, onClose }) {
  const { update, activeVersion } = useResume();
  const toast = useToast();
  const entries = from.resume?.entries ?? [];
  const [pick, setPick] = useState(new Set());
  const toggle = (id) => setPick((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  return (
    <ConfirmDialog title={`Copy positions from “${from.name}”`} confirmLabel={`Copy ${pick.size || ''} into “${activeVersion.name}”`.replace('  ', ' ')}
      onCancel={onClose}
      onConfirm={() => {
        if (!pick.size) return;
        update((r) => { r.entries.push(...copyEntries(entries.filter((e) => pick.has(e.id)))); });
        toast(`Copied ${pick.size} position${pick.size === 1 ? '' : 's'} into ${activeVersion.name}`, 'ok');
        onClose();
      }}>
      {entries.length === 0 ? <p>That version has no positions yet.</p> : (
        <>
          <p className="muted small">Copies are separate: editing one later doesn't change the other.</p>
          <ul className="import-list compact">
            {entries.map((e) => (
              <li key={e.id} className={pick.has(e.id) ? '' : 'off'}>
                <label>
                  <input type="checkbox" checked={pick.has(e.id)} onChange={() => toggle(e.id)} />
                  <span className="il-main"><strong>{e.organization || 'Untitled position'}</strong><span className="muted small">{[e.role, `${e.bullets.length} bullet${e.bullets.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</span></span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </ConfirmDialog>
  );
}

export default function Versions() {
  const { versions, activeVersion, switchVersion, createVersion, deleteVersion } = useResume();
  const navigate = useNavigate();
  const toast = useToast();
  const [renaming, setRenaming] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [copyFrom, setCopyFrom] = useState(null);
  const [newName, setNewName] = useState('');
  const [source, setSource] = useState(activeVersion.id);
  const full = versions.length >= MAX_VERSIONS;

  const open = (v) => { if (switchVersion(v.id)) toast(`Opened “${v.name}”`, 'ok'); };
  const create = (e) => {
    e.preventDefault();
    const blank = source === 'blank';
    const src = versions.find((v) => v.id === source) ?? activeVersion;
    // A blank resume keeps the open version's contact info and education, so members don't retype them
    const id = blank ? createVersion(newName || 'New resume', blankResume(activeVersion.resume, true)) : createVersion(newName || `${src.name} copy`, src.id);
    if (!id) { toast('You have the most versions this browser can keep. Delete one first.', 'warn'); return; }
    setNewName('');
    setSource(id);
    toast('New version created and opened', 'ok');
    if (blank) navigate('/info');
  };

  return (
    <div className="screen">
      <PageHeader step="Tools" title="Tailored versions">
        Keep a version of your resume for each kind of job: one for PT clinics, one for research labs, one for coaching. Each version has its own positions, bullets, skills and template, and changing one never changes the others.
      </PageHeader>

      <form className="panel new-version" onSubmit={create}>
        <h2>New version</h2>
        <div className="nv-row">
          <div className="field">
            <label htmlFor="nv-name">Name</label>
            <input id="nv-name" value={newName} maxLength={60} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Research labs" />
          </div>
          <div className="field">
            <label htmlFor="nv-src">Start from</label>
            <select id="nv-src" value={source} onChange={(e) => setSource(e.target.value)}>
              {versions.map((v) => <option key={v.id} value={v.id}>{v.name}{v.active ? ' (open now)' : ''}</option>)}
              <option value="blank">A blank resume (keeps your contact info)</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={full}><Icon name="plus" size={16} /> Create and open</button>
        </div>
        <p className="muted small">{full ? `That's the most this browser keeps (${MAX_VERSIONS}). Delete one to make room.` : 'Tip: open a posting on Match a job and use "Make a version for this job" to name it automatically.'}</p>
      </form>

      <ul className="version-list">
        {versions.map((v) => {
          const r = v.resume;
          const { score } = r ? resumeScore(r) : { score: 0 };
          const job = r ? jobLabel(r.target) : '';
          return (
            <li key={v.id} className={`panel version-card ${v.active ? 'active' : ''}`}>
              <ScoreRing value={score} size={56} label={`${v.name}: resume score ${score} out of 100`} />
              <div className="vc-main">
                {renaming === v.id ? <RenameForm version={v} onDone={() => setRenaming(null)} /> : (
                  <h2 className="vc-name">{v.name}{v.active && <span className="vc-open">Open now</span>}</h2>
                )}
                <p className="muted small">
                  {[r?.templateId && TEMPLATES[r.templateId]?.name, `${r?.entries.length ?? 0} position${r?.entries.length === 1 ? '' : 's'}`, job && `for ${job}`, v.active ? 'editing now' : `edited ${when(v.updatedAt)}`].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="vc-actions">
                {v.active ? (
                  <Link to={r?.templateId ? '/build' : '/template'} className="btn btn-secondary btn-sm"><Icon name="edit" size={16} /> Edit</Link>
                ) : (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => open(v)}><Icon name="arrowRight" size={16} /> Open</button>
                )}
                <button type="button" className="btn btn-ghost btn-sm" aria-label={`Rename ${v.name}`} onClick={() => setRenaming(v.id)}><Icon name="edit" size={16} /><span className="hide-sm">Rename</span></button>
                <button type="button" className="btn btn-ghost btn-sm" aria-label={`Duplicate ${v.name}`} disabled={full}
                  onClick={() => { if (createVersion(`${v.name} copy`, v.id)) toast(`Copied “${v.name}” and opened the copy`, 'ok'); }}>
                  <Icon name="copy" size={16} /><span className="hide-sm">Duplicate</span>
                </button>
                {!v.active && (
                  <button type="button" className="btn btn-ghost btn-sm" aria-label={`Copy positions from ${v.name} into ${activeVersion.name}`} onClick={() => setCopyFrom(v)}>
                    <Icon name="swap" size={16} /><span className="hide-sm">Copy positions</span>
                  </button>
                )}
                {!v.active && (
                  <button type="button" className="btn btn-ghost btn-sm danger" aria-label={`Delete ${v.name}`} onClick={() => setConfirmDelete(v)}>
                    <Icon name="trash" size={16} />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {versions.length === 1 && <p className="muted small">You have one version so far. Create another above to tailor it for a different kind of job.</p>}

      <div className="actions step-actions">
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/match')}><Icon name="target" size={16} /> Match a job posting</button>
        <button type="button" className="btn btn-primary" onClick={() => navigate(activeVersion.resume?.templateId ? '/build' : '/template')}><span className="ellipsis">Keep editing <span className="hide-sm">“{activeVersion.name}”</span><span className="show-sm">this version</span></span> <Icon name="arrowRight" size={16} /></button>
      </div>

      {confirmDelete && (
        <ConfirmDialog title={`Delete “${confirmDelete.name}”?`} confirmLabel="Delete version" danger onCancel={() => setConfirmDelete(null)}
          onConfirm={() => { deleteVersion(confirmDelete.id); toast(`Deleted “${confirmDelete.name}”`, 'neutral'); setConfirmDelete(null); }}>
          <p>This version is erased from this browser and can't be undone. Your other versions stay as they are.</p>
        </ConfirmDialog>
      )}
      {copyFrom && <CopyDialog from={copyFrom} onClose={() => setCopyFrom(null)} />}
    </div>
  );
}
