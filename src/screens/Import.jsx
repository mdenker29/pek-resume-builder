// Import an existing resume (PDF, Word or pasted text). It's read in the browser; nothing is uploaded or sent to AI.
// Members choose which positions to keep, then replace their resume or add the positions to it.
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { emptyResume } from '../state/defaults.js';
import { linesFromFile, linesFromText } from '../lib/importText.js';
import { parseResume } from '../lib/parseResume.js';
import { validateInfo } from '../lib/validate.js';
import { formatDateRange } from '../lib/dates.js';
import { TEMPLATES, TEMPLATE_IDS } from '../templates/configs.js';
import TemplateSwitcher from '../components/TemplateSwitcher.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Icon from '../components/Icon.jsx';
import { useToast } from '../components/Toast.jsx';

export default function Import() {
  const { resume: current, replace, undo } = useResume();
  const navigate = useNavigate();
  const toast = useToast();
  const fileInput = useRef(null);
  const [status, setStatus] = useState('idle'); // idle | reading | done | error
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState(null); // { resume, warnings }
  const [keep, setKeep] = useState(new Set());
  const [dragging, setDragging] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState('');
  const hasCurrent = !!(current.contact.fullName.trim() || current.entries.length);
  const [mode, setMode] = useState('replace');
  const [tpl, setTpl] = useState(current.templateId ?? 'A');

  const finish = (lines, name) => {
    const r = parseResume(lines);
    setResult(r);
    setKeep(new Set(r.resume.entries.map((e) => e.id)));
    setFileName(name);
    setStatus('done');
  };

  const readFile = async (file) => {
    if (!file) return;
    setStatus('reading'); setError('');
    try {
      finish(await linesFromFile(file), file.name);
    } catch (e) {
      setError(e?.message?.startsWith('Use a') || e?.message?.includes('file') ? e.message : "Couldn't read that file. Try exporting it as a PDF again, or paste the text instead.");
      setStatus('error');
    }
  };

  const apply = (where) => {
    const parsed = result.resume;
    const chosen = parsed.entries.filter((e) => keep.has(e.id));
    if (mode === 'add') {
      replace({ ...current, entries: [...current.entries, ...chosen], templateId: current.templateId ?? tpl });
      toast(`Added ${chosen.length} position${chosen.length === 1 ? '' : 's'}`, 'ok', { label: 'Undo', onClick: undo });
      navigate('/build');
      return;
    }
    const base = emptyResume();
    replace({
      ...base, ...parsed, entries: chosen, drafts: {}, templateId: tpl, path: 'build',
      options: { ...base.options, showInterests: !!parsed.skills.interests || base.options.showInterests },
      aiUsage: current.aiUsage, lastRoute: where,
    });
    // Anything required that wasn't found (email, graduation date…) has to be filled in before the final page
    const missing = Object.values(validateInfo(parsed.contact, parsed.education[0])).filter(Boolean).length;
    if (missing) {
      toast(`Imported. ${missing} detail${missing === 1 ? '' : 's'} to fill in first.`, 'warn', hasCurrent ? { label: 'Undo', onClick: undo } : null);
      navigate('/info');
      return;
    }
    toast(hasCurrent ? 'Imported. Your old resume is one Undo away.' : 'Imported your resume', 'ok', hasCurrent ? { label: 'Undo', onClick: undo } : null);
    navigate(where);
  };

  const r = result?.resume;
  const toggle = (id) => setKeep((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <div className="screen">
      <PageHeader step="Import" title="Start from your current resume">
        Drop in a PDF or Word file. We pull out your info, positions and bullets so you can edit bullets, change anything, or swap one position for another.
      </PageHeader>

      <p className="privacy-note"><Icon name="check" size={16} /> Your file is read right here in your browser. It's never uploaded, stored on a server, or sent to the AI.</p>

      {status !== 'done' && (
        <>
          <div className={`dropzone ${dragging ? 'over' : ''} ${status === 'reading' ? 'busy' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); readFile(e.dataTransfer.files?.[0]); }}>
            <span className="dz-icon" aria-hidden="true"><Icon name="upload" size={26} /></span>
            {status === 'reading' ? (
              <p className="dz-title"><span className="spinner dark" aria-hidden="true" /> Reading your resume…</p>
            ) : (
              <>
                <p className="dz-title">Drag your resume here</p>
                <p className="muted small">PDF or Word (.docx), up to 5 MB</p>
                <button type="button" className="btn btn-primary" onClick={() => fileInput.current?.click()}><Icon name="file" size={16} /> Choose a file</button>
              </>
            )}
            <input ref={fileInput} type="file" hidden accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              aria-label="Resume file" onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          {status === 'error' && <div className="banner banner-error" role="alert">{error}</div>}
          <div className="paste-block">
            <button type="button" className="btn btn-ghost btn-sm" aria-expanded={pasteOpen} onClick={() => setPasteOpen((v) => !v)}>
              <Icon name={pasteOpen ? 'up' : 'down'} size={16} /> Or paste the text of your resume
            </button>
            {pasteOpen && (
              <div className="field">
                <label htmlFor="paste">Resume text</label>
                <textarea id="paste" rows={10} value={pasted} onChange={(e) => setPasted(e.target.value)}
                  placeholder={'Your Name\nemail@school.edu | (555) 555-5555\n\nEDUCATION\n…'} />
                <button type="button" className="btn btn-secondary btn-sm" disabled={!pasted.trim()} onClick={() => finish(linesFromText(pasted), 'pasted text')}>Read this text</button>
              </div>
            )}
          </div>
        </>
      )}

      {status === 'done' && r && (
        <div className="import-result">
          <div className="panel import-summary">
            <div>
              <p className="eyebrow">Found in {fileName}</p>
              <h2>{r.contact.fullName || 'Your resume'}</h2>
              <p className="muted small">
                {[r.contact.email, r.contact.phone, r.contact.cityState].filter(Boolean).join(' · ') || 'No contact info found'}
                <br />{[r.education[0].school, [r.education[0].degree, r.education[0].major].filter(Boolean).join(' ')].filter(Boolean).join(' · ') || 'No education found'}
              </p>
            </div>
            <div className="import-counts">
              <span><strong>{r.entries.length}</strong> positions</span>
              <span><strong>{r.entries.reduce((n, e) => n + e.bullets.length, 0)}</strong> bullets</span>
              <span><strong>{Object.values(r.skills).filter((v) => v.trim()).length}</strong> skills lines</span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setStatus('idle'); setResult(null); }}><Icon name="refresh" size={16} /> Try another file</button>
          </div>

          {result.warnings.length > 0 && (
            <div className="banner banner-warn" role="status">
              <strong>Check these after importing:</strong>
              <ul>{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
            </div>
          )}

          <div className="panel">
            <div className="panel-head">
              <h2>Positions to bring in</h2>
              <span className="muted small">{keep.size} of {r.entries.length} selected</span>
            </div>
            {r.entries.length === 0 && <p className="muted">No positions found. You can add them on the Experience step.</p>}
            <ul className="import-list">
              {r.entries.map((e) => (
                <li key={e.id} className={keep.has(e.id) ? '' : 'off'}>
                  <label>
                    <input type="checkbox" checked={keep.has(e.id)} onChange={() => toggle(e.id)} />
                    <span className="il-main">
                      <span className="il-top"><span className="entry-section-tag">{e.customSection || e.section}</span><strong>{e.organization || 'Untitled position'}</strong></span>
                      <span className="muted small">{[e.role, e.start.year ? formatDateRange(e.start, e.end, 'full') : 'no dates found', `${e.bullets.length} bullet${e.bullets.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>

          <div className="import-options">
            {hasCurrent && (
              <fieldset className="panel">
                <legend className="visually-hidden">What to do with your current resume</legend>
                <h2>Your current resume</h2>
                <label className="radio-row"><input type="radio" name="mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
                  <span><strong>Replace it</strong><small>Use the imported resume instead. You can Undo right after.</small></span></label>
                <label className="radio-row"><input type="radio" name="mode" checked={mode === 'add'} onChange={() => setMode('add')} />
                  <span><strong>Keep it and add these positions</strong><small>Only the selected positions are added; your info stays.</small></span></label>
              </fieldset>
            )}
            {mode === 'replace' && (
              <div className="panel">
                <h2>Template</h2>
                <TemplateSwitcher value={tpl} onChange={setTpl} ids={TEMPLATE_IDS} names={TEMPLATES} />
                <p className="muted small">{TEMPLATES[tpl].blurb} You can switch any time.</p>
              </div>
            )}
          </div>

          <div className="actions step-actions">
            <button type="button" className="btn btn-secondary" onClick={() => apply(mode === 'add' ? '/build' : '/info')} disabled={mode === 'add' && keep.size === 0}>
              {mode === 'add' ? <>Add {keep.size} position{keep.size === 1 ? '' : 's'}</> : <>Check details step by step</>}
            </button>
            {mode === 'replace' && (
              <button type="button" className="btn btn-primary" onClick={() => apply('/download')}>
                <Icon name="edit" size={16} /> Open and edit on the page <Icon name="arrowRight" size={16} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
