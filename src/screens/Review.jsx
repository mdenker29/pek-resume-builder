import { useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { pendingStats, hasPending, aiCallsToday, CLIENT_DAILY_CAP, approveAllUnflagged, unflaggedCount } from '../state/drafts.js';
import { useDrafting } from '../lib/useDrafting.js';
import DraftCard from '../components/DraftCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import AiNotice from '../components/AiNotice.jsx';
import Icon from '../components/Icon.jsx';
import { useToast } from '../components/Toast.jsx';

export default function Review() {
  const { resume, update, undo } = useResume();
  const unflagged = unflaggedCount(resume);
  const navigate = useNavigate();
  const toast = useToast();
  const { redraftEntry, busy, error, clearError } = useDrafting();
  const stats = pendingStats(resume);
  const withDrafts = resume.entries.filter((e) => hasPending(resume, e.id) || busy === e.id);
  const touched = resume.entries.filter((e) => e.bullets.some((b) => b.source !== 'manual') && !withDrafts.includes(e));

  const redo = async (entry) => {
    const ok = await redraftEntry(entry);
    if (ok) toast(`New suggestions for ${entry.organization || 'this entry'}`);
  };

  return (
    <div className="screen">
      <PageHeader step="Step 5 of 7" title="Review AI suggestions"
        actions={unflagged > 1 && (
          <button type="button" className="btn btn-secondary" onClick={() => {
            update((r) => { approveAllUnflagged(r); });
            toast(`Approved ${unflagged} suggestions`, 'ok', { label: 'Undo', onClick: undo });
          }}><Icon name="check" size={16} /> Approve all unflagged ({unflagged})</button>
        )}>
        Approve, edit or reject each suggestion. Nothing goes on your resume until you approve it. Highlighted bullets go
        beyond what you wrote; read the note before approving.
      </PageHeader>

      <div className="stat-row">
        <div className="stat stat-blue"><span className="stat-num">{stats.pending}</span><span className="stat-label">To review</span></div>
        <div className="stat stat-amber"><span className="stat-num">{stats.flagged}</span><span className="stat-label">Flagged</span></div>
        <div className="stat stat-slate"><span className="stat-num">{stats.questions}</span><span className="stat-label">Questions</span></div>
        <div className="stat stat-green"><span className="stat-num">{stats.approved}</span><span className="stat-label">Approved</span></div>
      </div>

      <AiNotice used={aiCallsToday(resume)} cap={CLIENT_DAILY_CAP} />
      {error && (
        <div className={`banner ${error.code === 'daily' || error.code === 'busy' ? 'banner-warn' : 'banner-error'}`} role="alert">
          {error.message} <button type="button" className="link-btn" onClick={clearError}>Dismiss</button>
        </div>
      )}

      {withDrafts.length === 0 ? (
        <div className="panel empty-state">
          <span className="choice-icon" style={{ margin: '0 auto 0.5rem' }}><Icon name="check" size={22} /></span>
          <h2>Nothing waiting for review</h2>
          <p className="muted">Draft bullets from the Experience step, or keep writing them yourself.</p>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/build')}>Back to experience</button>
        </div>
      ) : (
        <div className="draft-cards">
          <h2 className="visually-hidden">Waiting for review</h2>
          {withDrafts.map((e) => <DraftCard key={e.id} entry={e} draft={resume.drafts?.[e.id]} onRedo={redo} busy={busy === e.id} />)}
        </div>
      )}
      {touched.length > 0 && (
        <details className="panel reviewed">
          <summary>Reviewed entries ({touched.length})</summary>
          <div className="draft-cards">{touched.map((e) => <DraftCard key={e.id} entry={e} draft={null} onRedo={redo} busy={busy === e.id} />)}</div>
        </details>
      )}

      <div className="actions step-actions">
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/build')}><Icon name="arrowLeft" size={16} /> Experience</button>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/skills')}>Continue to skills <Icon name="arrowRight" size={16} /></button>
      </div>
    </div>
  );
}
