import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { addEntry, validateEntry } from '../state/entries.js';
import { emptyEntry } from '../state/defaults.js';
import EntryCard from '../components/EntryCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Icon from '../components/Icon.jsx';
import AiNotice from '../components/AiNotice.jsx';
import { useToast } from '../components/Toast.jsx';
import { useDrafting } from '../lib/useDrafting.js';
import { entriesToDraft, pendingStats, aiCallsToday, CLIENT_DAILY_CAP } from '../state/drafts.js';

const QUICK_ADD = [['Experience', 'Job or internship'], ['Leadership', 'Leadership role'], ['Research', 'Research'], ['Activities', 'Activity'], ['Volunteering', 'Volunteering']];

export default function Build() {
  const { resume, update } = useResume();
  const navigate = useNavigate();
  const entries = resume.entries;
  const [openIds, setOpenIds] = useState(() => new Set(entries.length ? [entries[0].id] : []));
  const [showErrors, setShowErrors] = useState(false);
  const { draftAll, busy, error, clearError } = useDrafting();
  const toast = useToast();
  const ready = entriesToDraft(resume);
  const stats = pendingStats(resume);
  const onDraft = async () => {
    const ok = await draftAll();
    if (ok) { toast(`Drafted bullets for ${ready.length} entr${ready.length === 1 ? 'y' : 'ies'}`); navigate('/review'); }
  };
  const toggle = (id) => setOpenIds((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const add = (section) => {
    const entry = emptyEntry(section);
    const { id } = entry;
    update((r) => { addEntry(r, section, structuredClone(entry)); });
    setOpenIds((s) => new Set(s).add(id));
    setTimeout(() => document.getElementById(`entry-${id}-organization`)?.focus(), 50);
  };

  const onContinue = () => {
    const bad = entries.find((e) => Object.keys(validateEntry(e)).length);
    if (bad) {
      setShowErrors(true);
      setOpenIds((s) => new Set(s).add(bad.id));
      setTimeout(() => document.querySelector(`#entry-body-${bad.id} [aria-invalid="true"]`)?.focus(), 50);
      return;
    }
    navigate('/skills');
  };

  return (
    <div className="screen">
      <PageHeader step="Step 4 of 7" title="Experience"
        actions={<button type="button" className="btn btn-primary" onClick={() => add('Experience')}><Icon name="plus" /> Add entry</button>}>
        Add jobs, leadership, research and activities. Describe what you did in your own words, then write bullets yourself or let AI draft them for your approval.
      </PageHeader>

      <section className="ai-panel" aria-labelledby="ai-title">
        <div className="ai-panel-main">
          <h2 id="ai-title">Draft my bullets</h2>
          <p>
            One click drafts 2–4 bullets for every entry with a "What did you do?" description, following the STAR method.
            You approve, edit or reject each one; nothing is added until you do.
          </p>
          <AiNotice used={aiCallsToday(resume)} cap={CLIENT_DAILY_CAP} />
        </div>
        <div className="ai-panel-side">
          <button type="button" className="btn btn-primary btn-lg" onClick={onDraft} disabled={!ready.length || busy === 'all'}>
            {busy === 'all' ? <><span className="spinner" aria-hidden="true" /> Drafting…</> : <><Icon name="edit" /> Draft my bullets</>}
          </button>
          <p className="small">
            {ready.length ? `${ready.length} entr${ready.length === 1 ? 'y' : 'ies'} ready` : 'Add a description to an entry to enable drafting'}
          </p>
          {stats.pending + stats.questions > 0 && (
            <button type="button" className="link-btn small" onClick={() => navigate('/review')}>
              {stats.pending} suggestion{stats.pending === 1 ? '' : 's'} waiting for review →
            </button>
          )}
        </div>
      </section>
      {error && (
        <div className={`banner ${error.code === 'daily' || error.code === 'busy' ? 'banner-warn' : 'banner-error'}`} role="alert">
          {error.message} <button type="button" className="link-btn" onClick={clearError}>Dismiss</button>
        </div>
      )}

      {showErrors && entries.some((e) => Object.keys(validateEntry(e)).length) && (
        <div className="banner banner-error" role="alert">Some entries are missing required details. They're marked below.</div>
      )}

      {entries.length === 0 ? (
        <div className="panel empty-state">
          <span className="choice-icon" style={{ margin: '0 auto 0.5rem' }}><Icon name="briefcase" size={22} /></span>
          <h2>Add your first experience</h2>
          <p className="muted">Anything counts: jobs, internships, chapter roles, research, clubs, volunteering, teams.</p>
        </div>
      ) : (
        <>
        <div className="list-toolbar">
          <span className="muted small">{entries.length} entr{entries.length === 1 ? 'y' : 'ies'} · {entries.reduce((n, e) => n + e.bullets.filter((b) => b.text.trim()).length, 0)} bullets</span>
          <div className="list-toolbar-btns">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpenIds(new Set(entries.map((e) => e.id)))}><Icon name="expand" size={16} /> Expand all</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpenIds(new Set())}><Icon name="collapse" size={16} /> Collapse all</button>
          </div>
        </div>
        <ol className="entry-list">
          {entries.map((e, i) => (
            <EntryCard key={e.id} entry={e} index={i} count={entries.length} open={openIds.has(e.id)}
              onToggle={() => toggle(e.id)} showErrors={showErrors} onDuplicated={(id) => setOpenIds((s) => new Set(s).add(id))}
              onReplaced={(id) => { setOpenIds((s) => new Set(s).add(id)); setTimeout(() => document.getElementById(`entry-${id}-organization`)?.focus(), 60); }} />
          ))}
        </ol>
        </>
      )}

      <div className="quick-add" aria-label="Add an entry">
        <span className="muted small">Add:</span>
        {QUICK_ADD.map(([section, label]) => (
          <button key={section} type="button" className="chip" onClick={() => add(section)}><Icon name="plus" size={14} /> {label}</button>
        ))}
      </div>

      <div className="actions step-actions">
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/choice')}><Icon name="arrowLeft" size={16} /> Back</button>
        {stats.pending + stats.questions > 0
          ? <button type="button" className="btn btn-primary" onClick={() => navigate('/review')}>Review AI suggestions <Icon name="arrowRight" size={16} /></button>
          : <button type="button" className="btn btn-primary" onClick={onContinue}>Continue to skills <Icon name="arrowRight" size={16} /></button>}
      </div>
    </div>
  );
}
