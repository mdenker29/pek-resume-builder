import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import { addEntry, validateEntry } from '../state/entries.js';
import { emptyEntry } from '../state/defaults.js';
import EntryCard from '../components/EntryCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Icon from '../components/Icon.jsx';

const QUICK_ADD = [['Experience', 'Job or internship'], ['Leadership', 'Leadership role'], ['Research', 'Research'], ['Activities', 'Activity'], ['Volunteering', 'Volunteering']];

export default function Build() {
  const { resume, update } = useResume();
  const navigate = useNavigate();
  const entries = resume.entries;
  const [openIds, setOpenIds] = useState(() => new Set(entries.length ? [entries[0].id] : []));
  const [showErrors, setShowErrors] = useState(false);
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
      <PageHeader step="Step 4 of 6" title="Experience"
        actions={<button type="button" className="btn btn-primary" onClick={() => add('Experience')}><Icon name="plus" /> Add entry</button>}>
        Add jobs, leadership, research and activities. Write bullets yourself; AI drafting (with your approval on every bullet) is coming next.
      </PageHeader>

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
        <ol className="entry-list">
          {entries.map((e, i) => (
            <EntryCard key={e.id} entry={e} index={i} count={entries.length} open={openIds.has(e.id)}
              onToggle={() => toggle(e.id)} showErrors={showErrors} />
          ))}
        </ol>
      )}

      <div className="quick-add" aria-label="Add an entry">
        <span className="muted small">Add:</span>
        {QUICK_ADD.map(([section, label]) => (
          <button key={section} type="button" className="chip" onClick={() => add(section)}><Icon name="plus" size={14} /> {label}</button>
        ))}
      </div>

      <div className="actions">
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/choice')}>Back</button>
        <button type="button" className="btn btn-primary" onClick={onContinue}>Continue to skills</button>
      </div>
    </div>
  );
}
