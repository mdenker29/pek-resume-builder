// One experience entry: details, "what did you do", and its bullets. Collapsible; reorderable.
import { useState } from 'react';
import { useResume } from '../state/store.jsx';
import { SECTION_TYPES } from '../state/defaults.js';
import { moveEntry, removeEntry, validateEntry, MAX_DESCRIPTION } from '../state/entries.js';
import { useToast } from './Toast.jsx';
import { newId } from '../state/defaults.js';
import { formatDateRange } from '../lib/dates.js';
import { TextField, MonthYearField, TextArea, SelectField, yearRange } from './fields.jsx';
import BulletEditor from './BulletEditor.jsx';
import Icon from './Icon.jsx';
import { hasPending } from '../state/drafts.js';
import { Link } from 'react-router-dom';

const THIS_YEAR = new Date().getFullYear();
const SECTION_LABELS = { Experience: 'Experience (jobs, internships)', Leadership: 'Leadership', Activities: 'Activities', Research: 'Research', Volunteering: 'Volunteering', custom: 'Custom section…' };

export default function EntryCard({ entry, index, count, open, onToggle, onDuplicated, onReplaced, showErrors }) {
  const { resume, update, undo } = useResume();
  const toast = useToast();
  const pending = resume.drafts?.[entry.id]?.bullets.length ?? 0;
  const [touched, setTouched] = useState({});
  const errs = validateEntry(entry);
  const err = (k) => ((touched[k] || showErrors) ? errs[k] : undefined);
  const touch = (k) => () => setTouched((t) => ({ ...t, [k]: true }));
  const set = (k) => (v) => update((r) => { r.entries.find((e) => e.id === entry.id)[k] = v; });
  const fid = (k) => `entry-${entry.id}-${k}`;
  const present = entry.end === 'present';
  const title = entry.organization || 'New entry';
  const sub = [entry.role, formatDateRange(entry.start, entry.end, 'full')].filter(Boolean).join(' · ');
  const problems = Object.keys(errs).length;

  return (
    <li className={`entry-card sec-${entry.section} ${open ? 'open' : ''}`}>
      <div className="entry-head">
        <button type="button" className="entry-toggle" aria-expanded={open} aria-controls={`entry-body-${entry.id}`} onClick={onToggle}>
          <span className="entry-section-tag">{entry.section === 'custom' ? (entry.customSection || 'Custom') : entry.section}</span>
          <span className="entry-title">{title}</span>
          {sub && <span className="entry-sub">{sub}</span>}
          <span className="entry-meta">
            {problems > 0 && showErrors ? <span className="pill pill-warn">{problems} to fix</span> : <span className="pill">{entry.bullets.filter((b) => b.text.trim()).length} bullets</span>}
            {pending > 0 && <span className="pill pill-ai">{pending} to review</span>}
            <Icon name={open ? 'up' : 'down'} size={16} />
          </span>
        </button>
        <div className="row-tools">
          <button type="button" className="icon-btn" aria-label={`Move ${title} up`} disabled={index === 0}
            onClick={() => update((r) => moveEntry(r, entry.id, -1))}><Icon name="arrowUp" size={16} /></button>
          <button type="button" className="icon-btn" aria-label={`Move ${title} down`} disabled={index === count - 1}
            onClick={() => update((r) => moveEntry(r, entry.id, 1))}><Icon name="arrowDown" size={16} /></button>
          <button type="button" className="icon-btn" aria-label={`Duplicate ${title}`} title="Duplicate"
            onClick={() => {
              const copy = { ...structuredClone(entry), id: newId('e'), bullets: entry.bullets.map((b) => ({ ...b, id: newId('b') })) };
              update((r) => { r.entries.splice(r.entries.findIndex((e) => e.id === entry.id) + 1, 0, copy); });
              onDuplicated?.(copy.id);
              toast(`Duplicated ${title}`);
            }}><Icon name="copy" size={16} /></button>
          <button type="button" className="icon-btn" aria-label={`Replace ${title} with a different position`} title="Replace with a different position"
            onClick={() => {
              update((r) => {
                const e = r.entries.find((x) => x.id === entry.id);
                Object.assign(e, { organization: '', role: '', location: '', start: { month: null, year: null }, end: { month: null, year: null }, description: '', followUps: [], bullets: [] });
                if (r.drafts) delete r.drafts[entry.id];
              });
              onReplaced?.(entry.id);
              toast(`Cleared ${title}. Fill in the new position in the same spot.`, 'ok', { label: 'Undo', onClick: undo });
            }}><Icon name="refresh" size={16} /></button>
          <button type="button" className="icon-btn danger" aria-label={`Delete ${title}`} title="Delete"
            onClick={() => { update((r) => removeEntry(r, entry.id)); toast(`Deleted ${title}`, 'ok', { label: 'Undo', onClick: undo }); }}>
            <Icon name="trash" size={16} />
          </button>
        </div>
      </div>

      {open && (
        <div className="entry-body" id={`entry-body-${entry.id}`}>
          <div className="grid-2">
            <SelectField id={fid('section')} label="Section" value={entry.section} onChange={set('section')}
              options={SECTION_TYPES.map((s) => ({ value: s, label: SECTION_LABELS[s] }))} />
            {entry.section === 'custom' && (
              <TextField id={fid('customSection')} label="Section name" required value={entry.customSection} onChange={set('customSection')}
                onBlur={touch('customSection')} error={err('customSection')} placeholder="e.g. Athletics" />
            )}
          </div>
          <div className="grid-2">
            <TextField id={fid('organization')} label="Organization" required value={entry.organization} onChange={set('organization')}
              onBlur={touch('organization')} error={err('organization')} placeholder="e.g. Harlem Hospital Center" />
            <TextField id={fid('role')} label="Role / title" required value={entry.role} onChange={set('role')}
              onBlur={touch('role')} error={err('role')} placeholder="e.g. Orthopedic Surgery Intern" />
          </div>
          <TextField id={fid('location')} label="Location" value={entry.location} onChange={set('location')} placeholder="City, ST" />
          <div className="grid-2">
            <MonthYearField id={fid('start')} label="Start date" required month={entry.start.month} year={entry.start.year}
              years={yearRange(THIS_YEAR - 10, THIS_YEAR + 2)} error={err('start')} onBlur={touch('start')}
              onChange={(d) => set('start')(d)} />
            <div>
              {!present && (
                <MonthYearField id={fid('end')} label="End date" required month={entry.end.month} year={entry.end.year}
                  years={yearRange(THIS_YEAR - 10, THIS_YEAR + 4)} error={err('end')} onBlur={touch('end')}
                  onChange={(d) => set('end')(d)} />
              )}
              <label className="toggle">
                <input type="checkbox" checked={present}
                  onChange={(e) => set('end')(e.target.checked ? 'present' : { month: null, year: null })} />
                <span>I still do this (ends "Present")</span>
              </label>
            </div>
          </div>
          <TextArea id={fid('description')} label="What did you do?" value={entry.description} onChange={set('description')}
            onBlur={touch('description')} error={err('description')} maxLength={MAX_DESCRIPTION} rows={4}
            hint="In your own words: what you did, for whom, how often, and any numbers or results. This is what AI drafting will use; it's never printed."
            placeholder="e.g. I set up weekly study sessions for our chapter before midterms, usually 15–20 people came…" />
          {hasPending(resume, entry.id) && (
            <p className="pending-note"><Icon name="message" size={14} /> AI suggestions are waiting. <Link to="/review">Review them</Link> to add any to your resume.</p>
          )}
          <BulletEditor entry={entry} />
        </div>
      )}
    </li>
  );
}
