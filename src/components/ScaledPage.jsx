// Shows a full-size Letter page scaled down to fit its container, so the preview is the real layout.
// onMeasure(fill) reports how much of one page the content uses (1.0 = exactly full).
import { useLayoutEffect, useRef, useState } from 'react';

const PAGE_W = 816; // 8.5in at 96 CSS px per inch
const PAGE_H = 1056; // 11in

export default function ScaledPage({ children, maxWidth = PAGE_W, label, onMeasure, interactive = false, minScale = 0.1 }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const lastFill = useRef(null);
  const [scale, setScale] = useState(0.1);

  useLayoutEffect(() => {
    const el = outer.current;
    if (!el) return undefined;
    const measure = () => {
      const cs = getComputedStyle(el);
      const inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      setScale(Math.max(minScale, Math.min(inner, maxWidth) / PAGE_W));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [maxWidth, minScale]);

  useLayoutEffect(() => {
    if (!onMeasure || !inner.current) return;
    const page = inner.current.querySelector('.resume');
    const last = page?.lastElementChild;
    if (!page || !last) return;
    const padBottom = parseFloat(getComputedStyle(page).paddingBottom) || 0;
    const fill = Math.round(((last.offsetTop + last.offsetHeight + padBottom) / PAGE_H) * 1000) / 1000;
    if (fill !== lastFill.current) { lastFill.current = fill; onMeasure(fill); } // report changes only
  });

  return (
    <div ref={outer} className="scaled-outer" role={label ? (interactive ? 'region' : 'img') : undefined} aria-label={label}>
      <div className="scaled-frame" style={{ width: PAGE_W * scale, height: PAGE_H * scale }}>
        <div ref={inner} className="scaled-inner" inert={!interactive || undefined} style={{ transform: `scale(${scale})` }}>{children}</div>
      </div>
    </div>
  );
}
