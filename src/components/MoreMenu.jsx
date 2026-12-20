// "More" menu in the top bar: save a backup file, load one, or start over.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { emptyResume } from '../state/defaults.js';
import { toBackupFile, fromBackupFile } from '../state/storage.js';
import { useToast } from './Toast.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import Icon from './Icon.jsx';

export function backupFileName(fullName) {
  const safe = (fullName || 'My').trim().replace(/[^A-Za-z0-9 \-']/g, '').split(/\s+/).filter(Boolean).join('_');
  return `${safe || 'My'}_Resume_backup.json`;
}

export default function MoreMenu({ onNewResume }) {
  const { resume, replace, versions, activeVersion } = useResume();
  const several = versions.length > 1;
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(null); // null | { kind: 'reset' } | { kind: 'load', data }
  const wrap = useRef(null);
  const file = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); wrap.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const saveBackup = () => {
    const blob = new Blob([toBackupFile(resume)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = backupFileName(resume.contact.fullName);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setOpen(false);
    toast('Backup file saved');
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const data = fromBackupFile(await f.text());
      setConfirm({ kind: 'load', data });
    } catch (err) {
      toast(err.message, 'warn');
    }
  };

  return (
    <div className="more" ref={wrap}>
      <button type="button" className="icon-btn" aria-label="More options" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)}>
        <Icon name="more" />
      </button>
      {open && (
        <div className="more-menu">
          <button type="button" onClick={() => { setOpen(false); navigate('/import'); }}>
            <Icon name="file" size={16} /><span><strong>Import a resume</strong><small>Start from a PDF or Word file you already have.</small></span>
          </button>
          <button type="button" onClick={saveBackup}>
            <Icon name="save" size={16} /><span><strong>Save a backup file</strong><small>{several ? 'A copy of the open version, to keep or move to another computer.' : 'Keep a copy, or move your resume to another computer.'}</small></span>
          </button>
          <button type="button" onClick={() => { setOpen(false); file.current?.click(); }}>
            <Icon name="upload" size={16} /><span><strong>Load a backup file</strong><small>Pick up where you left off on this browser.</small></span>
          </button>
          <hr />
          <button type="button" onClick={() => { setOpen(false); onNewResume?.('new'); }}>
            <Icon name="plus" size={16} /><span><strong>New resume</strong><small>Start fresh. The current one is kept as a version.</small></span>
          </button>
          <button type="button" className="danger" onClick={() => { setOpen(false); onNewResume ? onNewResume('reset') : setConfirm({ kind: 'reset' }); }}>
            <Icon name="trash" size={16} /><span><strong>Start over</strong><small>{several ? `Erase the open version, “${activeVersion.name}”.` : 'Erase everything saved in this browser.'}</small></span>
          </button>
        </div>
      )}
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={onFile} aria-label="Backup file" />
      {confirm?.kind === 'reset' && (
        <ConfirmDialog title="Start over?" confirmLabel="Erase and start over" danger onCancel={() => setConfirm(null)}
          onConfirm={() => { setConfirm(null); replace(emptyResume()); navigate('/template'); toast('Started over'); }}>
          <p>{several ? <>This erases <strong>{activeVersion.name}</strong> and starts it fresh. Your other versions stay.</> : 'This erases your resume from this browser.'} Save a backup file first if you might want it back. (You can also press Undo right after.)</p>
        </ConfirmDialog>
      )}
      {confirm?.kind === 'load' && (
        <ConfirmDialog title="Replace your current resume?" confirmLabel="Load backup" onCancel={() => setConfirm(null)}
          onConfirm={() => { replace(confirm.data); setConfirm(null); toast('Backup loaded'); navigate(confirm.data.templateId ? '/info' : '/template'); }}>
          <p>Loading <strong>{confirm.data.contact.fullName || 'this backup'}</strong> replaces what's in this browser now. You can press Undo to go back.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
