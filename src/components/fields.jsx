// Accessible form fields: every input has a <label>, and errors are tied to it with aria-describedby.
import { useId } from 'react';
import { MONTHS_LONG } from '../lib/dates.js';

export function TextField({ label, value, onChange, onBlur, error, required, hint, type = 'text', autoComplete, inputMode, placeholder, id: forcedId, maxLength }) {
  const auto = useId();
  const id = forcedId ?? auto;
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>
        {label}
        {required ? <span className="req" aria-hidden="true"> *</span> : <span className="opt"> (optional)</span>}
      </label>
      {hint && <p id={`${id}-hint`} className="hint">{hint}</p>}
      <input
        id={id} type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} onBlur={onBlur}
        required={required} aria-required={required || undefined} aria-invalid={!!error} aria-describedby={describedBy}
        autoComplete={autoComplete} inputMode={inputMode} placeholder={placeholder} maxLength={maxLength}
      />
      {error && <p id={`${id}-err`} className="error" role="alert">{error}</p>}
    </div>
  );
}

export function MonthYearField({ label, month, year, onChange, onBlur, error, required, hint, years, id: forcedId }) {
  const auto = useId();
  const id = forcedId ?? auto;
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  return (
    <fieldset className={`field monthyear ${error ? 'has-error' : ''}`} aria-describedby={describedBy}>
      <legend>
        {label}
        {required ? <span className="req" aria-hidden="true"> *</span> : <span className="opt"> (optional)</span>}
      </legend>
      {hint && <p id={`${id}-hint`} className="hint">{hint}</p>}
      <div className="row">
        <label className="visually-hidden" htmlFor={`${id}-m`}>{label} month</label>
        <select id={`${id}-m`} value={month ?? ''} onBlur={onBlur} aria-invalid={!!error}
          onChange={(e) => onChange({ month: e.target.value ? Number(e.target.value) : null, year })}>
          <option value="">Month</option>
          {MONTHS_LONG.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <label className="visually-hidden" htmlFor={`${id}-y`}>{label} year</label>
        <select id={`${id}-y`} value={year ?? ''} onBlur={onBlur} aria-invalid={!!error}
          onChange={(e) => onChange({ month, year: e.target.value ? Number(e.target.value) : null })}>
          <option value="">Year</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
      {error && <p id={`${id}-err`} className="error" role="alert">{error}</p>}
    </fieldset>
  );
}

export const yearRange = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => to - i);
