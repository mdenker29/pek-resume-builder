// Shows how much of one page the resume uses; warns when it runs over (SPEC.md §8).
export default function PageFit({ fill }) {
  if (fill == null) return null;
  const pct = Math.round(fill * 100);
  const over = fill > 1.0;
  const extraLines = over ? Math.max(1, Math.round(((fill - 1) * 1056) / 16)) : 0;
  return (
    <div className={`pagefit ${over ? 'over' : ''}`} role="status" aria-live="polite">
      <div className="pagefit-top">
        <span>Page fit</span>
        <strong>{over ? `Over by ~${extraLines} line${extraLines === 1 ? '' : 's'}` : `${pct}% of one page`}</strong>
      </div>
      <div className="progress-bar"><span style={{ width: `${Math.min(pct, 100)}%` }} /></div>
      {over && <p className="pagefit-note">Your resume runs past one page. Try trimming a bullet or two.</p>}
    </div>
  );
}
