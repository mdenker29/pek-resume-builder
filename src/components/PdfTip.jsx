// Short instructions shown before the print dialog, since "Save as PDF" lives inside it.
import { useEffect, useRef } from 'react';

export default function PdfTip({ onContinue, onCancel }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal?.();
    return () => d?.close?.();
  }, []);
  const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent);
  return (
    <dialog ref={ref} className="dialog" aria-labelledby="pdftip-title" onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <h2 id="pdftip-title">Saving your PDF</h2>
      {isApple ? (
        <ol>
          <li>Tap <strong>Open print dialog</strong> below.</li>
          <li>Tap the <strong>Share</strong> icon, then <strong>Save to Files</strong>.</li>
        </ol>
      ) : (
        <ol>
          <li>Click <strong>Open print dialog</strong> below.</li>
          <li>Set <strong>Destination</strong> (or <strong>Printer</strong>) to <strong>Save as PDF</strong>.</li>
          <li>Leave margins on <strong>Default</strong> or <strong>None</strong>, turn <strong>Headers and footers</strong> off, then click <strong>Save</strong>.</li>
        </ol>
      )}
      <div className="actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn-primary" onClick={onContinue} autoFocus>Open print dialog</button>
      </div>
    </dialog>
  );
}
