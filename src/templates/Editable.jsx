// In-place editing on the final preview. When a Resume is rendered inside <EditProvider>, text marked with
// <E> becomes a click-to-edit field; everywhere else (thumbnails, the print copy) <E> renders plain text,
// so the PDF is byte-for-byte the same layout as the preview.
import { createContext, useContext, useLayoutEffect, useRef } from 'react';

const EditContext = createContext(null);
export const useEdit = () => useContext(EditContext);

/**
 * value: the current text. onSave(text) applies it; return a string to show as an error toast and revert.
 * onEnter: optional; Enter saves and calls it (used to start a new bullet). Otherwise Enter just saves.
 */
export function E({ value, onSave, label, onEnter, editId, saveEmpty }) {
  const ctx = useEdit();
  if (!ctx || !onSave) return value ?? '';
  return <EditableText value={value ?? ''} onSave={onSave} label={label} onEnter={onEnter} editId={editId} saveEmpty={saveEmpty} ctx={ctx} />;
}

function EditableText({ value, onSave, label, onEnter, editId, saveEmpty, ctx }) {
  const ref = useRef(null);
  const latest = useRef(value);
  latest.current = value;

  // React doesn't own the text inside the editable span; keep it in sync with the data when not typing.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.textContent !== value) el.textContent = value;
  }, [value]);

  const resync = () => requestAnimationFrame(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.textContent !== latest.current) el.textContent = latest.current;
  });

  const commit = () => {
    const el = ref.current;
    if (!el) return;
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    if (text !== value.trim() || (saveEmpty && !text)) { // saveEmpty: an emptied bullet is removed
      const err = onSave(text);
      if (typeof err === 'string' && err) ctx.notify(err);
    }
    resync(); // shows the saved (possibly reformatted) value, or the old one if the edit was rejected
  };

  return (
    <span
      ref={ref}
      className="r-edit"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      tabIndex={0}
      spellCheck
      data-edit-id={editId}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (onEnter) { commit(); onEnter(); } else e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.textContent = value;
          e.currentTarget.blur();
        }
      }}
      onPaste={(e) => {
        e.preventDefault(); // plain text only: no fonts or links pasted in from Word or the web
        const text = e.clipboardData.getData('text/plain').replace(/\s+/g, ' ');
        document.execCommand('insertText', false, text);
      }}
    />
  );
}

/** Wrap an editable Resume. update: the store's update(fn). notify(message): shows a rejected edit. */
export function EditProvider({ update, notify, focusLater, newBulletId, setNewBulletId, children }) {
  return (
    <EditContext.Provider value={{ update, notify, focusLater, newBulletId, setNewBulletId }}>
      {children}
    </EditContext.Provider>
  );
}
