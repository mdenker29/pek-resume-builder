export default function PageHeader({ step, title, children, actions }) {
  return (
    <div className="page-header">
      <div>
        {step && <p className="page-step">{step}</p>}
        <h1>{title}</h1>
        {children && <p className="page-desc">{children}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}
