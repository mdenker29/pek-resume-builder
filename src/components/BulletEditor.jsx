// Manual bullet editing for one entry: type, reorder, delete. These are the bullets that print.
import { useRef, useEffect, useLayoutEffect } from 'react';
import { useResume } from '../state/store.jsx';
import { addBullet, updateBullet, removeBullet, moveBullet, LONG_BULLET } from '../state/entries.js';
import { newId } from '../state/defaults.js';
import Icon from './Icon.jsx';

// A textarea that grows to fit its text, so long bullets are never cut off.
function AutoTextarea(props) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [props.value]);
  return <textarea ref={ref} rows={1} {...props} />;
}

export default function BulletEditor({ entry }) {
  const { update } = useResume();
  const focusId = useRef(null);
  useEffect(() => {
    if (focusId.current) {
      document.getElementById(`bullet-${focusId.current}`)?.focus();
      focusId.current = null;
    }
  });
  const add = () => {
    const id = newId('b');
    focusId.current = id;
    update((r) => { addBullet(r, entry.id, '', id); });
  };

  return (
    <div className="bullets-editor">
      <div className="bullets-head">
        <h3 id={`bl-${entry.id}`} className="bl-title">Bullets on your resume</h3>
        <span className="muted small">{entry.bullets.length} of 2–4 suggested</span>
      </div>
      {entry.bullets.length === 0 && <p className="muted small">No bullets yet. Write your own, or use “Draft my bullets” above.</p>}
      <ol className="bullet-list" aria-labelledby={`bl-${entry.id}`}>
        {entry.bullets.map((b, i) => (
          <li key={b.id} className="bullet-row">
            <span className="bullet-dot" aria-hidden="true">•</span>
            <div className="bullet-input">
              <label className="visually-hidden" htmlFor={`bullet-${b.id}`}>Bullet {i + 1}</label>
              <AutoTextarea id={`bullet-${b.id}`} value={b.text}
                placeholder="Start with an action verb: Organized, Built, Analyzed…"
                onChange={(e) => update((r) => updateBullet(r, entry.id, b.id, e.target.value.replace(/\n/g, ' ')))}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
              {b.text.length > LONG_BULLET && <p className="warn small">Long bullet ({b.text.length} characters): it may run to 3 lines.</p>}
            </div>
            <div className="row-tools">
              <button type="button" className="icon-btn" aria-label={`Move bullet ${i + 1} up`} disabled={i === 0}
                onClick={() => update((r) => moveBullet(r, entry.id, b.id, -1))}><Icon name="arrowUp" size={16} /></button>
              <button type="button" className="icon-btn" aria-label={`Move bullet ${i + 1} down`} disabled={i === entry.bullets.length - 1}
                onClick={() => update((r) => moveBullet(r, entry.id, b.id, 1))}><Icon name="arrowDown" size={16} /></button>
              <button type="button" className="icon-btn danger" aria-label={`Delete bullet ${i + 1}`}
                onClick={() => update((r) => removeBullet(r, entry.id, b.id))}><Icon name="x" size={16} /></button>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="btn btn-ghost btn-sm" onClick={add}><Icon name="plus" size={16} /> Add a bullet</button>
    </div>
  );
}
