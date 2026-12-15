// Match a job posting: which of the posting's key terms the resume shows, which are only in the member's notes,
// and what's missing. Then tailor a position's bullets for the job (AI, through the usual review), add a
// missing skill they really have, or save a tailored version. The posting itself never leaves the browser.
import { useDeferredValue, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { keywordsFrom, matchResume, jobLabel } from '../lib/jobMatch.js';
import { useDrafting } from '../lib/useDrafting.js';
import { hasPending } from '../state/drafts.js';
import { SKILL_JOINERS } from '../templates/configs.js';
import { TextField } from '../components/fields.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ScoreRing from '../components/ScoreRing.jsx';
import Icon from '../components/Icon.jsx';
import { useToast } from '../components/Toast.jsx';

export const SAMPLE_POSTING = `Physical Therapy Aide (Summer Internship)
Northside Sports Rehab is looking for a motivated student to join our outpatient clinic.

Responsibilities:
- Prepare treatment areas and assist physical therapists with patient care
- Guide patients through home exercise programs and track progress in our EMR
- Schedule appointments and greet patients at the front desk
- Support injury prevention workshops for local high school athletes

Qualifications:
- Pursuing a degree in kinesiology, exercise science, or a related field
- CPR/AED certification
- Strong communication and customer service skills
- Comfortable with Microsoft Excel
- Spanish a plus`;

const MAX_POSTING = 15000;
const sendable = (term) => /^[\w &/+#.'’-]{1,40}$/.test(term);

function Chips({ items, tone, onAdd }) {
  if (!items.length) return <p className="muted small">None</p>;
  return (
    <ul className="kw-list">
      {items.map((k) => (
        <li key={k.term}>
          {onAdd && k.skillLike ? (
            <button type="button" className={`kw ${tone} kw-add`} onClick={() => onAdd(k)} aria-label={`Add ${k.term} to Skills`} title="Only add it if you really have it">
              <Icon name="plus" size={13} />{k.term}
            </button>
          ) : (
            <span className={`kw ${tone}`}>{tone === 'on' && <Icon name="check" size={13} />}{k.term}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function Match() {
  const { resume, update, activeVersion, versions, createVersion } = useResume();
  const navigate = useNavigate();
  const toast = useToast();
  const { tailorEntry, busy, error } = useDrafting();
  const target = resume.target ?? { title: '', company: '', posting: '' };
  const posting = useDeferredValue(target.posting);

  const keywords = useMemo(() => keywordsFrom(posting), [posting]);
  const match = useMemo(() => (keywords.length ? matchResume(resume, keywords) : null), [resume, keywords]);
  const byId = new Map(resume.entries.map((e) => [e.id, e]));
  const label = jobLabel(target) || 'this job';
  const setTarget = (field) => (v) => update((r) => { r.target = { ...(r.target ?? {}), [field]: field === 'posting' ? v.slice(0, MAX_POSTING) : v }; });

  const addSkill = (k) => {
    update((r) => { r.skills.skills = r.skills.skills.trim() ? `${r.skills.skills.trim()}${SKILL_JOINERS.skills}${k.term}` : k.term; });
    toast(`Added ${k.term} to Skills`, 'ok');
  };

  const tailor = async (entry) => {
    const kws = keywords.map((k) => k.term).filter(sendable).slice(0, 12);
    const ok = await tailorEntry(entry, { label, keywords: kws });
    if (ok) toast(`Tailored bullets for ${entry.organization || 'this position'} are waiting in Review`, 'ok', { label: 'Review', onClick: () => navigate('/review') });
  };

  const moveToTop = (id) => {
    update((r) => {
      const i = r.entries.findIndex((e) => e.id === id);
      const [e] = r.entries.splice(i, 1);
      r.entries.unshift(e); // sections keep their own order; this puts it first within its section
    });
    toast('Moved to the top of its section');
  };

  const saveVersion = () => {
    const id = createVersion(label === 'this job' ? 'Tailored version' : label);
    if (id) toast(`Opened a new version for ${label}. "${activeVersion?.name}" is unchanged.`, 'ok');
    else toast('You have the most versions this browser can keep. Delete one on the Versions page first.', 'warn');
  };
  const isTailoredVersion = versions.length > 1 && activeVersion && !/^main resume$/i.test(activeVersion.name);

  return (
    <div className="screen">
      <PageHeader step="Tools" title="Match a job posting">
        Paste a posting to see which of its key words your resume already shows, which are only in your notes, and what's missing. Then tailor your bullets for it.
      </PageHeader>
      <p className="privacy-note"><Icon name="check" size={16} /> The posting stays in this browser. Tailoring sends the AI only the job's key words and that position's description, never the posting or your contact info.</p>

      <div className="panel match-form">
        <div className="grid-2">
          <TextField label="Job title" value={target.title} onChange={setTarget('title')} maxLength={80} placeholder="Physical Therapy Aide" />
          <TextField label="Company" value={target.company} onChange={setTarget('company')} maxLength={80} placeholder="Northside Sports Rehab" />
        </div>
        <div className="field">
          <label htmlFor="posting">Job posting</label>
          <p className="hint" id="posting-hint">Paste the whole thing: responsibilities and qualifications matter most.</p>
          <textarea id="posting" rows={9} value={target.posting} maxLength={MAX_POSTING} aria-describedby="posting-hint"
            onChange={(e) => setTarget('posting')(e.target.value)} placeholder="Paste the job description here" />
        </div>
        <div className="match-form-actions">
          {!target.posting.trim() && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => update((r) => { r.target = { title: 'Physical Therapy Aide', company: 'Northside Sports Rehab', posting: SAMPLE_POSTING }; })}>
              <Icon name="file" size={16} /> Try a sample posting
            </button>
          )}
          {target.posting.trim() && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => update((r) => { r.target = { title: '', company: '', posting: '' }; })}>
              <Icon name="x" size={16} /> Clear
            </button>
          )}
        </div>
      </div>

      {target.posting.trim() && !keywords.length && (
        <p className="banner banner-warn" role="status">Couldn't find key terms in that text yet. Paste the full posting, including the qualifications.</p>
      )}

      {match && (
        <div className="match-results" aria-live="polite">
          <section className="panel match-summary">
            <ScoreRing value={match.score} size={84} label={`Job match ${match.score} out of 100`} />
            <div className="ms-text">
              <h2>{match.score >= 70 ? 'Strong match' : match.score >= 40 ? 'Getting there' : 'Needs tailoring'}{label !== 'this job' && <span className="muted"> for {label}</span>}</h2>
              <p className="muted">{match.onResume.length} of {keywords.length} key terms from the posting are on your resume
                {match.inNotes.length > 0 && <>, and {match.inNotes.length} more {match.inNotes.length === 1 ? 'is' : 'are'} in your notes waiting to be used</>}.</p>
            </div>
            <div className="ms-actions">
              {isTailoredVersion ? (
                <span className="version-pill"><Icon name="layers" size={14} /> Editing version: {activeVersion.name}</span>
              ) : (
                <button type="button" className="btn btn-primary" onClick={saveVersion}>
                  <Icon name="layers" size={16} /> Make a version for this job
                </button>
              )}
              <Link to="/versions" className="btn btn-ghost btn-sm">All versions</Link>
            </div>
          </section>

          <section className="panel">
            <h2>Key terms from the posting</h2>
            <div className="kw-groups">
              <div><h3 className="kw-title on">On your resume ({match.onResume.length})</h3><Chips items={match.onResume} tone="on" /></div>
              <div><h3 className="kw-title notes">In your notes, not on the page ({match.inNotes.length})</h3><Chips items={match.inNotes} tone="notes" />
                {match.inNotes.length > 0 && <p className="muted small">You already described these. Tailor that position's bullets to put them on the page.</p>}</div>
              <div><h3 className="kw-title miss">Missing ({match.missing.length})</h3><Chips items={match.missing} tone="miss" onAdd={addSkill} />
                {match.missing.some((k) => k.skillLike) && <p className="muted small">Tools and certifications have a <Icon name="plus" size={12} /> button that adds them to Skills. Only add what you really have.</p>}</div>
            </div>
          </section>

          {match.tips.length > 0 && (
            <section className="panel">
              <h2>What to do next</h2>
              <ol className="match-tips">{match.tips.map((t) => <li key={t}>{t}</li>)}</ol>
            </section>
          )}

          <section className="match-entries" aria-labelledby="me-title">
            <h2 id="me-title">Your positions, most relevant first</h2>
            {resume.entries.length === 0 && <p className="muted">No positions yet. <Link to="/build">Add them on the Experience step.</Link></p>}
            {error && <p className="banner banner-warn" role="alert">{error.message}</p>}
            {match.entries.map((x, i) => {
              const e = byId.get(x.id);
              const pct = keywords.length ? Math.round(((x.hits.length + x.notesOnly.length) / keywords.length) * 100) : 0;
              const pending = hasPending(resume, e.id);
              return (
                <article key={x.id} className="panel me-card" aria-busy={busy === e.id}>
                  <header className="me-head">
                    <div>
                      <h3>{e.organization || 'Untitled position'}</h3>
                      <p className="muted small">{[e.role, e.customSection || e.section].filter(Boolean).join(' · ')}</p>
                    </div>
                    <div className="me-meter" title={`${x.hits.length} on the page, ${x.notesOnly.length} in notes`}>
                      <span className="me-bar" aria-hidden="true"><span style={{ width: `${Math.max(pct, 3)}%` }} /></span>
                      <span className="small">{x.hits.length + x.notesOnly.length} term{x.hits.length + x.notesOnly.length === 1 ? '' : 's'}</span>
                    </div>
                  </header>
                  {(x.hits.length > 0 || x.notesOnly.length > 0) ? (
                    <div className="me-terms">
                      <Chips items={x.hits} tone="on" />
                      {x.notesOnly.length > 0 && <Chips items={x.notesOnly} tone="notes" />}
                    </div>
                  ) : <p className="muted small">Doesn't connect to this posting's key terms yet.</p>}
                  {x.weakBullets.length > 0 && x.weakBullets.length < e.bullets.length && (
                    <details className="me-weak">
                      <summary>{x.weakBullets.length} bullet{x.weakBullets.length === 1 ? " doesn't" : "s don't"} mention the job's key terms</summary>
                      <ul>{x.weakBullets.map((b) => <li key={b.id}>{b.text}</li>)}</ul>
                    </details>
                  )}
                  <div className="me-actions">
                    {e.description.trim() ? (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => tailor(e)} disabled={!!busy}>
                        <Icon name="target" size={16} /> {busy === e.id ? 'Tailoring…' : pending ? 'Tailor again for this job' : 'Tailor bullets for this job'}
                      </button>
                    ) : (
                      <Link className="btn btn-ghost btn-sm" to="/build">Add notes to tailor with AI</Link>
                    )}
                    {pending && <Link className="btn btn-ghost btn-sm" to="/review"><Icon name="message" size={16} /> Review suggestions</Link>}
                    {i < 3 && x.relevance > 0 && resume.entries.filter((y) => y.section === e.section)[0]?.id !== e.id && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveToTop(e.id)}><Icon name="arrowUp" size={16} /> Move to top of {e.customSection || e.section}</button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
}
