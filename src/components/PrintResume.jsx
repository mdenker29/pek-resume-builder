// Puts a full-size copy of the resume in a separate root that only shows when printing (SPEC.md §8).
import { createPortal } from 'react-dom';

export default function PrintResume({ children }) {
  return createPortal(<div id="print-root">{children}</div>, document.body);
}

/** Opens the print dialog with "First_Last_Resume" as the suggested PDF file name. */
export function printResume(fullName) {
  const prev = document.title;
  const safe = (fullName || 'My').trim().replace(/[^A-Za-z0-9 \-']/g, '').split(/\s+/).filter(Boolean).join('_');
  document.title = `${safe}_Resume`;
  const restore = () => { document.title = prev; window.removeEventListener('afterprint', restore); };
  window.addEventListener('afterprint', restore);
  window.print();
}
