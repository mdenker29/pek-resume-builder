export default function TemplateSwitcher({ value, onChange, ids, names }) {
  return (
    <div className="switcher" role="radiogroup" aria-label="Template">
      {ids.map((id) => (
        <button key={id} type="button" role="radio" aria-checked={value === id}
          className={`switch-btn ${value === id ? 'on' : ''}`} onClick={() => onChange(id)}>
          <span className={`tpl-swatch sw-${id.toLowerCase()}`} aria-hidden="true" />{names[id].name}
        </button>
      ))}
    </div>
  );
}
