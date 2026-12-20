// "New resume" in the top bar: start a fresh resume (the current one is kept as a version) or reset the open one.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { emptyResume } from '../state/defaults.js';
import { MAX_VERSIONS } from '../state/versions.js';
import { useToast } from './Toast.jsx';

/** A blank resume, optionally keeping the member's contact info, education and template. */
export function blankResume(from, keepInfo) {
  const r = emptyResume();
  if (keepInfo && from) {
    r.contact = structuredClone(from.contact);
    r.education = structuredClone(from.education);
    r.templateId = from.templateId;
  }
  return r;
}

export default function NewResumeDialog({ initial = 'new', onClose }) {
  const { resume, replace, undo, versions, activeVersion, createVersion } = useResume();
  const navigate = useNavigate();
  const toast = useToast();
  const ref = useRef(null);
  const full = versions.length >= MAX_VERSIONS;
  const [mode, setMode] = useState(full ? 'reset' : initial);
  const [name, setName] = useState('');
  const [keepInfo, setKeepInfo] = useState(true);
  const hasInfo = !!(resume.contact.fullName.trim() || resume.education[0]?.school?.trim());
  useEffect(() => { const d = ref.current; d?.showModal?.(); return () => d?.close?.(); }, []);

  const go = () => {
    const next = blankResume(resume, keepInfo && hasInfo);
    if (mode === 'new') {
      if (!createVersion(name.trim() || 'New resume', next)) { toast('You have the most versions this browser can keep. Delete one on the Versions page first.', 'warn'); return; }
      toast(`Started a new resume. “${activeVersion.name}” is saved under Versions.`, 'ok');
    } else {
      replace(next);
      toast(`Reset “${activeVersion.name}”`, 'ok', { label: 'Undo', onClick: undo });
    }
    onClose();
    navigate(next.templateId ? '/info' : '/template');
  };

  return (
    <dialog ref={ref} className="dialog new-resume" aria-labelledby="nr-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2 id="nr-title">New resume</h2>
      <div className="dialog-body">
        <fieldset className="nr-modes">
          <legend className="visually-hidden">What do you want to do?</legend>
          <label className={`radio-row nr-option ${mode === 'new' ? 'on' : ''} ${full ? 'disabled' : ''}`}>
            <input type="radio" name="nr-mode" checked={mode === 'new'} disabled={full} onChange={() => setMode('new')} />
            <span><strong>Start a new resume</strong>
              <small>{full ? `You have ${MAX_VERSIONS} versions, the most this browser keeps. Delete one on the Versions page first.` : `“${activeVersion.name}” is kept. Switch back to it any time from the Version menu.`}</small></span>
          </label>
          <label className={`radio-row nr-option danger ${mode === 'reset' ? 'on' : ''}`}>
            <input type="radio" name="nr-mode" checked={mode === 'reset'} onChange={() => setMode('reset')} />
            <span><strong>Reset “{activeVersion.name}”</strong><small>Erase it and start it over. You can press Undo right after.</small></span>
          </label>
        </fieldset>
        {mode === 'new' && (
          <div className="field">
            <label htmlFor="nr-name">Name <span className="opt">(optional)</span></label>
            <input id="nr-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Research labs" />
          </div>
        )}
        {hasInfo && (
          <label className="check-row">
            <input type="checkbox" checked={keepInfo} onChange={(e) => setKeepInfo(e.target.checked)} />
            <span>Keep my contact info, education and template</span>
          </label>
        )}
      </div>
      <div className="actions">
        <button type="button" className="btn btn-secondary" onClick={onClose} autoFocus>Cancel</button>
        <button type="button" className={`btn ${mode === 'reset' ? 'btn-danger' : 'btn-primary'}`} onClick={go}>
          {mode === 'reset' ? 'Erase and start over' : 'Start new resume'}
        </button>
      </div>
    </dialog>
  );
}
