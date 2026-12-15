// Circular 0–100 score, like a gauge. Color moves red → amber → green.
export default function ScoreRing({ value, size = 64, label }) {
  const r = 26, c = 2 * Math.PI * r;
  const tone = value >= 85 ? 'good' : value >= 60 ? 'mid' : 'low';
  return (
    <svg className={`score-ring ${tone}`} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={label ?? `Resume score ${value} out of 100`}>
      <circle cx="32" cy="32" r={r} className="ring-track" />
      <circle cx="32" cy="32" r={r} className="ring-fill" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} transform="rotate(-90 32 32)" />
      <text x="32" y="37" textAnchor="middle" className="ring-num">{value}</text>
    </svg>
  );
}
