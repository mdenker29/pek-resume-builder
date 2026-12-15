// One entry's AI drafts: Approve / Edit / Reject per bullet, flags with notes, inline follow-up questions.
import { useState } from 'react';
import { useResume } from '../state/store.jsx';
import { approveDraft, rejectDraft, swapDraft, answerQuestion, dismissQuestion } from '../state/drafts.js';
import { useToast } from './Toast.jsx';
import Icon from './Icon.jsx';

function DraftBullet({ entryId, draft, index, existing }) {
  const { update } = useResume();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const [text, setText] = useState(draft.text);
  const id = `draft-${draft.id}`;
  const save = () => { update((r) => approveDraft(r, entryId, draft.id, text)); toast('Edited bullet added to your resume'); };

  return (
    <li className={`draft ${draft.flagged ? 'flagged' : ''}`}>
      <div className="draft-main">
        {editing ? (
          <>
            <label className="visually-hidden" htmlFor={id}>Edit suggested bullet {index + 1}</label>
            <textarea id={id} rows={2} value={text} onChange={(e) => setText(e.target.value.replace(/\n/g, ' '))} autoFocus
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') setEditing(false); }} />
          </>
        ) : (
          <p className="draft-text">{draft.text}</p>
        )}
        {draft.flagged && (
          <p className="draft-flag"><Icon name="flag" size={14} /><span><strong>Check this:</strong> {draft.flagNote}</span></p>
        )}
        {draft.styleNotes?.length > 0 && (
          <p className="draft-style"><Icon name="alert" size={14} /><span>{draft.styleNotes.join(' · ')}</span></p>
        )}
        {swapping && (
          <div className="swap-pick">
            <p className="small"><strong>Replace which bullet?</strong> The new one takes its place.</p>
            <ul>
              {existing.map((b) => (
                <li key={b.id}>
                  <button type="button" className="swap-option" onClick={() => { update((r) => swapDraft(r, entryId, draft.id, b.id)); toast('Bullet swapped in', 'ok'); }}>
                    <Icon name="swap" size={14} /><span>{b.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="draft-actions">
        {editing ? (
          <>
            <button type="button" className="btn btn-approve btn-sm" onClick={save}><Icon name="check" size={16} /> Save & add</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditing(false); setText(draft.text); }}>Cancel</button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-approve btn-sm" aria-label={`Approve bullet ${index + 1}`}
              onClick={() => { update((r) => approveDraft(r, entryId, draft.id)); toast('Bullet added to your resume'); }}>
              <Icon name="check" size={16} /> Approve
            </button>
            <button type="button" className="btn btn-secondary btn-sm" aria-label={`Edit bullet ${index + 1}`} onClick={() => setEditing(true)}>
              <Icon name="edit" size={16} /> Edit
            </button>
            {existing.length > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" aria-label={`Swap bullet ${index + 1} in for one already on your resume`} aria-expanded={swapping}
                onClick={() => setSwapping((v) => !v)}>
                <Icon name="swap" size={16} /> Swap
              </button>
            )}
            <button type="button" className="btn btn-reject btn-sm" aria-label={`Reject bullet ${index + 1}`}
              onClick={() => { update((r) => rejectDraft(r, entryId, draft.id)); toast('Suggestion removed', 'neutral'); }}>
              <Icon name="x" size={16} /> Reject
            </button>
          </>
        )}
      </div>
    </li>
  );
}

function Question({ entry, q, onAnswered, busy }) {
  const entryId = entry.id;
  const { update } = useResume();
  const [answer, setAnswer] = useState('');
  const id = `q-${q.id}`;
  const submit = async (e) => {
    e.preventDefault();
    if (!answer.trim()) return;
    update((r) => answerQuestion(r, entryId, q.id, answer));
    // Redraft with the answer included (state updates land after this handler, so pass the updated entry).
    onAnswered({ ...entry, followUps: [...(entry.followUps ?? []), { question: q.q, answer: answer.trim() }] });
  };
  return (
    <form className="question" onSubmit={submit}>
      <label htmlFor={id}><Icon name="message" size={14} /> {q.q}</label>
      <div className="question-row">
        <input id={id} value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={300} placeholder="Your answer (a rough number is fine)" />
        <button type="submit" className="btn btn-primary btn-sm" disabled={!answer.trim() || busy}>Answer & redraft</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => update((r) => dismissQuestion(r, entryId, q.id))}>Skip</button>
      </div>
    </form>
  );
}

export default function DraftCard({ entry, draft, onRedo, busy }) {
  const approved = entry.bullets.filter((b) => b.text.trim());
  return (
    <section className={`draft-card sec-${entry.section}`} aria-labelledby={`dc-${entry.id}`} aria-busy={busy}>
      <header className="draft-card-head">
        <span className="entry-section-tag">{entry.section === 'custom' ? entry.customSection || 'Custom' : entry.section}</span>
        <div className="dch-text">
          <h3 id={`dc-${entry.id}`}>{entry.organization || 'Untitled entry'}</h3>
          <p className="muted small">{entry.role}</p>
          {draft?.target?.label && <p className="tailored-tag"><Icon name="target" size={13} /> Tailored for {draft.target.label}</p>}
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onRedo(entry)} disabled={busy}>
          <Icon name="refresh" size={16} /> {busy ? 'Redrafting…' : 'Redo this entry'}
        </button>
      </header>

      {busy && <div className="shimmer" aria-hidden="true"><span /><span /><span /></div>}

      {!busy && draft?.bullets.length > 0 && (
        <ol className="draft-list">
          {draft.bullets.map((d, i) => <DraftBullet key={d.id} entryId={entry.id} draft={d} index={i} existing={approved} />)}
        </ol>
      )}
      {!busy && draft?.questions.length > 0 && (
        <div className="questions">
          <p className="q-title">A detail would make these stronger:</p>
          {draft.questions.map((q) => <Question key={q.id} entry={entry} q={q} busy={busy} onAnswered={(updated) => onRedo(updated)} />)}
        </div>
      )}
      {!busy && !draft && <p className="muted small all-done"><Icon name="check" size={14} /> All suggestions reviewed for this entry.</p>}

      {approved.length > 0 && (
        <div className="approved">
          <p className="approved-title">On your resume ({approved.length})</p>
          <ul>{approved.map((b) => <li key={b.id}>{b.text}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
